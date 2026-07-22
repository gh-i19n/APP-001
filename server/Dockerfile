# syntax=docker/dockerfile:1
#
# Multi-stage build for the Eventorch Spring Boot backend.
#
# WHY MULTI-STAGE: the "build" stage needs the full JDK, Gradle, and every
# dependency jar Gradle downloads to compile the app. None of that is needed
# to *run* the compiled result — shipping it anyway would mean a much larger
# image and a bigger attack surface in production. So we build in one stage,
# then copy only the final executable jar into a second, much smaller stage
# that only has a JRE. The build stage is discarded; only the final stage
# becomes the image you actually deploy.

# ---------------------------------------------------------------------------
# Stage 1: build
# ---------------------------------------------------------------------------
# eclipse-temurin is the same JDK distribution family Spring's own docs use.
# Version must match the toolchain pinned in build.gradle.kts
# (JavaLanguageVersion.of(21)) — mismatching these can cause subtle
# bytecode-version build failures.
FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /app

# Copy only the files Gradle needs to resolve dependencies FIRST, before
# copying the rest of the source. Docker caches each instruction as a
# "layer" and only re-runs a layer (and everything after it) if the files
# it depends on changed. Dependency resolution is the slowest part of a
# Gradle build, so isolating it behind its own COPY means Docker can reuse
# that cached layer on every rebuild where only application code changed —
# saving minutes per build once dependencies are already downloaded once.
COPY gradlew ./
COPY gradle ./gradle
COPY build.gradle.kts settings.gradle.kts ./

# --no-daemon: a Gradle daemon is a long-lived background process meant to
# speed up *repeated* local builds on a dev machine. Inside a container that
# exists for one build and then exits, there's nothing for it to speed up —
# it would just add startup overhead and hang around uselessly.
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon || true

# Now copy the actual application source and compile it.
COPY src ./src

# bootJar is Spring Boot's Gradle task that produces a single executable
# "fat jar" — the compiled app plus all its dependencies bundled inside,
# runnable directly with `java -jar`. We skip `test` here deliberately:
# tests already ran in CI (.github/workflows/ci.yml) before this image is
# ever built; re-running them during the image build would just slow down
# every build for no new information.
RUN ./gradlew bootJar --no-daemon -x test

# ---------------------------------------------------------------------------
# Stage 2: runtime
# ---------------------------------------------------------------------------
# jre (not jdk) — a JRE can RUN compiled Java bytecode but can't compile
# source itself. Since this stage only ever runs the already-built jar, the
# extra compiler/tooling weight of a full JDK would be pure waste here.
FROM eclipse-temurin:21-jre-jammy

WORKDIR /app

# Run as a non-root user. If an attacker ever found a way to execute code
# inside this container, running as root would hand them full control of
# the container's filesystem/processes for free — an unprivileged user
# limits the blast radius even if something else goes wrong.
RUN useradd --system --uid 1001 spring
USER spring

# Copy ONLY the built jar from the build stage — nothing else from that
# stage (source code, Gradle cache, JDK) makes it into the final image.
COPY --from=build /app/build/libs/eventorch-0.0.1-SNAPSHOT.jar app.jar

# Documents which port the app listens on (matches server.port in
# application.yaml, default 8080). This does NOT actually publish the
# port to the host — that still happens via `docker run -p` or the `ports:`
# section in compose.yaml. EXPOSE is metadata for humans and tooling.
EXPOSE 8080

# Spring Boot reads all its config (datasource URL, JWT secret, AI provider
# keys, etc.) from environment variables at startup — see application.yaml's
# ${VAR_NAME:default} placeholders. None of that is baked into this image;
# the same image can run against any environment just by changing the env
# vars passed to `docker run`/compose/Railway.
ENTRYPOINT ["java", "-jar", "app.jar"]
