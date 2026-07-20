package org.i19n.eventorch.modules.event.planning.application.port;

import java.util.UUID;

public interface FileStoragePort {
    String store(UUID eventId, String filename, String contentType, byte[] content);

    byte[] retrieve(String storageKey);

    void delete(String storageKey);
}
