package org.i19n.eventorch.modules.event.planning.infrastructure.realtime;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.collaboration.RealtimeSignal;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory registry of live SSE connections, keyed by event and by user.
 * Single-node only: a horizontally-scaled deployment would put a pub/sub hop
 * (e.g. Redis) in front of this — hence the application publishes a
 * tech-agnostic {@link RealtimeSignal} and only this infrastructure component
 * knows about SseEmitter.
 */
@Component
@Slf4j
public class SseEmitterRegistry {

    private static final long STREAM_TIMEOUT_MS = 30 * 60 * 1000L;

    private record Subscriber(UUID userId, SseEmitter emitter) {}

    private final Map<UUID, Set<Subscriber>> byEvent = new ConcurrentHashMap<>();
    private final Map<UUID, Set<SseEmitter>> byUser = new ConcurrentHashMap<>();

    public SseEmitter register(UUID eventId, UUID userId) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);
        Subscriber subscriber = new Subscriber(userId, emitter);
        byEvent.computeIfAbsent(eventId, key -> ConcurrentHashMap.newKeySet()).add(subscriber);

        Runnable cleanup = () -> remove(eventId, subscriber);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(() -> {
            emitter.complete();
            cleanup.run();
        });
        emitter.onError(error -> cleanup.run());

        try {
            // An initial event lets the client confirm the stream is live.
            emitter.send(SseEmitter.event().name("connected").data("{}"));
        } catch (IOException e) {
            cleanup.run();
        }
        return emitter;
    }

    public SseEmitter registerUser(UUID userId) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);
        byUser.computeIfAbsent(userId, key -> ConcurrentHashMap.newKeySet()).add(emitter);

        Runnable cleanup = () -> removeUser(userId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(() -> {
            emitter.complete();
            cleanup.run();
        });
        emitter.onError(error -> cleanup.run());

        try {
            emitter.send(SseEmitter.event().name("connected").data("{}"));
        } catch (IOException e) {
            cleanup.run();
        }
        return emitter;
    }

    /** Fan a signal out to matching event subscribers and recipient inbox subscribers. */
    public void publish(RealtimeSignal signal) {
        String payload = "{\"eventId\":\"" + signal.eventId()
            + "\",\"topic\":\"" + signal.topic() + "\"}";
        publishToEvent(signal, payload);
        if (signal.recipientId() != null) {
            publishToUser(signal.recipientId(), payload);
        }
    }

    private void publishToEvent(RealtimeSignal signal, String payload) {
        Set<Subscriber> subscribers = byEvent.get(signal.eventId());
        if (subscribers == null || subscribers.isEmpty()) return;

        for (Subscriber subscriber : subscribers) {
            if (signal.recipientId() != null
                && !signal.recipientId().equals(subscriber.userId())) {
                continue;
            }
            try {
                subscriber.emitter().send(SseEmitter.event().data(payload));
            } catch (Exception e) {
                subscriber.emitter().complete();
                remove(signal.eventId(), subscriber);
            }
        }
    }

    private void publishToUser(UUID userId, String payload) {
        Set<SseEmitter> emitters = byUser.get(userId);
        if (emitters == null || emitters.isEmpty()) return;

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().data(payload));
            } catch (Exception e) {
                emitter.complete();
                removeUser(userId, emitter);
            }
        }
    }

    /** Keep connections alive through idle-timeout proxies (Railway, etc.). */
    @Scheduled(fixedRate = 25_000L)
    public void heartbeat() {
        byEvent.forEach((eventId, subscribers) -> {
            for (Subscriber subscriber : subscribers) {
                try {
                    subscriber.emitter().send(SseEmitter.event().comment("ping"));
                } catch (Exception e) {
                    subscriber.emitter().complete();
                    remove(eventId, subscriber);
                }
            }
        });
        byUser.forEach((userId, emitters) -> {
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().comment("ping"));
                } catch (Exception e) {
                    emitter.complete();
                    removeUser(userId, emitter);
                }
            }
        });
    }

    private void remove(UUID eventId, Subscriber subscriber) {
        Set<Subscriber> subscribers = byEvent.get(eventId);
        if (subscribers == null) return;
        subscribers.remove(subscriber);
        if (subscribers.isEmpty()) byEvent.remove(eventId);
    }

    private void removeUser(UUID userId, SseEmitter emitter) {
        Set<SseEmitter> emitters = byUser.get(userId);
        if (emitters == null) return;
        emitters.remove(emitter);
        if (emitters.isEmpty()) byUser.remove(userId);
    }
}
