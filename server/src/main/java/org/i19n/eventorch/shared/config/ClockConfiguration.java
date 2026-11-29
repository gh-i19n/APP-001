package org.i19n.eventorch.shared.config;

import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.data.auditing.DateTimeProvider;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.util.Optional;

/**
 * Exposes a {@link Clock} bean so application services can inject time
 * instead of calling {@code Instant.now()} directly — makes unit tests deterministic.
 */
@Configuration
@EnableJpaAuditing(dateTimeProviderRef = "applicationDateTimeProvider")
public class ClockConfiguration {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    public DateTimeProvider applicationDateTimeProvider(ApplicationTime applicationTime) {
        return () -> Optional.of(applicationTime.now());
    }
}
