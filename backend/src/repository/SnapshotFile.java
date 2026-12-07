package repository;

import exception.DataPersistenceException;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.channels.FileChannel;
import java.nio.channels.OverlappingFileLockException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;

final class SnapshotFile {
    private final Path file;

    SnapshotFile(Path file) {
        this.file = file.toAbsolutePath().normalize();
        if (this.file.getParent() == null) throw new IllegalArgumentException("Expected a snapshot file path.");
    }

    BufferedReader read() throws IOException {
        return Files.newBufferedReader(file, StandardCharsets.UTF_8);
    }

    FileChannel acquireOwnership() throws DataPersistenceException {
        FileChannel channel = null;
        try {
            Files.createDirectories(file.getParent());
            channel = FileChannel.open(file.resolveSibling(file.getFileName() + ".lock"),
                    StandardOpenOption.CREATE, StandardOpenOption.WRITE);
            if (channel.tryLock() == null) throw new IOException("Snapshot file is in use.");
            return channel;
        } catch (IOException | OverlappingFileLockException exception) {
            if (channel != null) {
                try {
                    channel.close();
                } catch (IOException cleanup) {
                    exception.addSuppressed(cleanup);
                }
            }
            throw new DataPersistenceException("Could not lock the snapshot file. Stop other writers first.", exception);
        }
    }

    void replace(WriteSnapshot update) throws DataPersistenceException {
        Path temporary = null;
        try {
            Files.createDirectories(file.getParent());
            temporary = Files.createTempFile(file.getParent(), "retriever-snapshot-", ".tmp");
            try (BufferedWriter writer = Files.newBufferedWriter(temporary, StandardCharsets.UTF_8)) {
                update.write(writer);
            }
            Files.move(temporary, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException failure) {
            if (temporary != null) {
                try {
                    Files.deleteIfExists(temporary);
                } catch (IOException cleanup) {
                    failure.addSuppressed(cleanup);
                }
            }
            throw new DataPersistenceException("Could not save the snapshot file.", failure);
        }
    }

    @FunctionalInterface
    interface WriteSnapshot { void write(BufferedWriter writer) throws IOException; }
}
