#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"

compile() {
    mkdir -p build/classes
    local sources=()
    while IFS= read -r -d '' source; do
        sources+=("$source")
    done < <(find src -name '*.java' -print0)
    javac --release 17 -encoding UTF-8 --add-modules jdk.httpserver -d build/classes "${sources[@]}"
}

compile_tests() {
    compile
    mkdir -p build/tests
    javac --release 17 -encoding UTF-8 --add-modules jdk.httpserver -cp build/classes -d build/tests tests/*.java
}

case "${1:-}" in
    compile)
        compile
        ;;
    start)
        compile
        exec java --add-modules jdk.httpserver -cp build/classes Main
        ;;
    seed-demo)
        compile
        exec java --add-modules jdk.httpserver -cp build/classes Main --seed-demo
        ;;
    test)
        compile_tests
        java -cp build/classes:build/tests PhaseOneTests
        java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseTwoTests
        java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseThreeTests
        java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseFourTests
        exec java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseFiveTests
        ;;
    test-compile)
        compile_tests
        ;;
    test-api)
        compile_tests
        exec java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseTwoHttpTests
        ;;
    test-matching-api)
        compile_tests
        exec java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseFourHttpTests
        ;;
    test-lifecycle-api)
        compile_tests
        exec java --add-modules jdk.httpserver -cp build/classes:build/tests PhaseFiveHttpTests
        ;;
    test-ai-api)
        compile_tests
        temp_directory=$(mktemp -d)
        trap 'rm -r -- "$temp_directory"' EXIT
        keytool -genkeypair -alias retriever-fixture -keyalg RSA -keysize 2048 -validity 1 \
            -dname CN=localhost -ext 'SAN=dns:localhost,ip:127.0.0.1' -storetype PKCS12 \
            -keystore "$temp_directory/fixture.p12" -storepass local-fixture -keypass local-fixture
        java --add-modules jdk.httpserver -cp build/classes:build/tests service.ai.PhaseThreeProviderTests \
            "$temp_directory/fixture.p12"
        ;;
    *)
        echo "Usage: bash backend/dev.sh {compile|start|seed-demo|test|test-compile|test-api|test-ai-api|test-matching-api|test-lifecycle-api}" >&2
        exit 2
        ;;
esac
