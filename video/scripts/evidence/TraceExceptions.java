import java.lang.reflect.InvocationTargetException;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.TreeSet;
import jdk.jfr.Recording;
import jdk.jfr.consumer.RecordingFile;

/** Runs an existing test main and reports actual JVM exception construction events. */
public final class TraceExceptions {
    public static void main(String[] args) throws Throwable {
        Path recordingPath = Path.of(args[0]);
        try (Recording recording = new Recording()) {
            recording.enable("jdk.JavaExceptionThrow").withStackTrace();
            recording.start();
            try {
                Class.forName(args[1]).getMethod("main", String[].class)
                        .invoke(null, (Object) Arrays.copyOfRange(args, 2, args.length));
            } catch (InvocationTargetException failure) {
                throw failure.getCause();
            }
            recording.stop();
            recording.dump(recordingPath);
        }
        TreeSet<String> locations = new TreeSet<>();
        try (RecordingFile data = new RecordingFile(recordingPath)) {
            while (data.hasMoreEvents()) {
                var event = data.readEvent();
                String type = event.getClass("thrownClass").getName();
                if (!(type.startsWith("exception.") || type.endsWith("$RequestBodyException")
                        || type.endsWith("$ResponseTooLargeException"))) continue;
                var trace = event.getStackTrace();
                if (trace == null) continue;
                trace.getFrames().stream()
                        .filter(frame -> !frame.getMethod().getName().equals("<init>")
                                && !frame.getMethod().getType().getName().startsWith("jdk."))
                        .findFirst().ifPresent(frame -> {
                            String site = frame.getMethod().getType().getName() + "." + frame.getMethod().getName()
                                    + ":" + frame.getLineNumber();
                            locations.add(type + "\t" + site);
                        });
            }
        }
        locations.forEach(line -> System.out.println("JFR\t" + line));
    }
}
