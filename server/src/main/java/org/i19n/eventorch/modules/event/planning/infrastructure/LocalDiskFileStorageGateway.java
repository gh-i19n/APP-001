package org.i19n.eventorch.modules.event.planning.infrastructure;

import org.i19n.eventorch.modules.event.planning.application.port.FileStoragePort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

@Component
@ConditionalOnProperty(
    name = "eventorch.storage.provider",
    havingValue = "local-disk",
    matchIfMissing = true
)
public class LocalDiskFileStorageGateway implements FileStoragePort {

    private final Path baseDir;

    public LocalDiskFileStorageGateway(
        @Value("${eventorch.storage.local.base-dir:./data/uploads}") String baseDir
    ) {
        this.baseDir = Path.of(baseDir).toAbsolutePath().normalize();
    }

    @Override
    public String store(UUID eventId, String filename, String contentType, byte[] content) {
        String sanitizedFilename = sanitize(filename);
        String storageKey = eventId + "/" + UUID.randomUUID() + "-" + sanitizedFilename;
        Path target = resolve(storageKey);
        try {
            Files.createDirectories(target.getParent());
            Files.write(target, content);
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to store file: " + storageKey, e);
        }
        return storageKey;
    }

    @Override
    public byte[] retrieve(String storageKey) {
        try {
            return Files.readAllBytes(resolve(storageKey));
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to retrieve file: " + storageKey, e);
        }
    }

    @Override
    public void delete(String storageKey) {
        try {
            Files.deleteIfExists(resolve(storageKey));
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to delete file: " + storageKey, e);
        }
    }

    private Path resolve(String storageKey) {
        Path resolved = baseDir.resolve(storageKey).normalize();
        if (!resolved.startsWith(baseDir)) {
            throw new IllegalArgumentException("Invalid storage key: " + storageKey);
        }
        return resolved;
    }

    private String sanitize(String filename) {
        String base = filename == null || filename.isBlank() ? "file" : filename;
        return base.replaceAll("[^A-Za-z0-9._-]", "_");
    }
}
