# syntax=docker/dockerfile:1
#
# Multi-stage build for the eventorch-app Next.js frontend.
#
# This app lives inside a pnpm/Turborepo monorepo (client/), so building its
# image is more involved than a plain Next.js app: `docker build` needs a
# build CONTEXT (the set of files it's allowed to see), and by default that
# context is a single directory. This Dockerfile is written to be built with
# the monorepo root (client/) as its context — see the docker build command
# in compose.yaml — specifically so it can reach sibling workspace packages
# like @eventorch/ui that this app depends on.
#
# The build has three stages:
#   1. prune  — cut the monorepo down to just what this app needs
#   2. build  — install those dependencies and run `next build`
#   3. runner — copy only the traced production output into a slim image
#
# Splitting "prune" out as its own stage (rather than pruning inside
# "build") means Docker can cache the pruned file list independently of
# whether pnpm install or next build actually re-ran — see the comment
# on WHY MULTI-STAGE in server/Dockerfile for the general reasoning.

# ---------------------------------------------------------------------------
# Stage 1: prune
# ---------------------------------------------------------------------------
# `turbo prune` reads the workspace graph and outputs a minimal subset of
# the monorepo containing ONLY the target app and the internal packages it
# actually depends on (here: @eventorch/ui and a couple of shared configs) —
# everything else (the vendor app, the portal app, unrelated packages) is
# left out entirely. `--docker` additionally splits the output into
# out/json/ (just the package.json manifests, nothing else) and out/full/
# (the real pruned source) specifically so the next stage can install
# dependencies from out/json/ alone — see the comment in the build stage
# for why that split matters.
FROM node:20-alpine AS prune

# libc6-compat: some npm packages ship native bindings compiled against
# glibc; Alpine uses musl libc by default, so without this a handful of
# packages (chiefly used by React/Sharp's native image tooling here) fail
# to load. Cheap to add, avoids a confusing runtime error later.
RUN apk add --no-cache libc6-compat

WORKDIR /app
RUN corepack enable

# The build context root IS the client/ workspace root (see compose.yaml),
# so this copies the whole monorepo in — turbo prune then throws away
# everything this app doesn't need.
COPY . .
RUN npx turbo prune @eventorch/planner --docker

# ---------------------------------------------------------------------------
# Stage 2: build
# ---------------------------------------------------------------------------
FROM node:20-alpine AS build

RUN apk add --no-cache libc6-compat
WORKDIR /app
RUN corepack enable

# Copy ONLY the pruned package.json manifests first (out/json/), not the
# source code yet. Same layer-caching reasoning as server/Dockerfile: this
# lets Docker reuse the "pnpm install" layer on every rebuild where
# dependencies didn't change, even if application source did — installing
# is by far the slowest part of this build.
COPY --from=prune /app/out/json/ .
COPY --from=prune /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=prune /app/out/pnpm-workspace.yaml ./pnpm-workspace.yaml
RUN pnpm install --frozen-lockfile

# NOW copy the actual pruned source and build it.
COPY --from=prune /app/out/full/ .

# Build-time public config. NEXT_PUBLIC_* values are baked directly into
# the compiled JS bundle at this step (Next.js does not read them again at
# container startup) — see the ci.yml commit that first hit this the hard
# way. docker-compose passes these in as build args; a real deploy target
# (Railway, etc.) would pass its own real backend URL here instead.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_PORTAL_URL
ARG NEXT_PUBLIC_VENDOR_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
ENV NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
ENV NEXT_PUBLIC_VENDOR_URL=$NEXT_PUBLIC_VENDOR_URL

# BACKEND_API_URL is a SERVER-only var (no NEXT_PUBLIC_ prefix — never sent
# to the browser) used by the BFF Route Handlers under app/api/auth/*
# (login/refresh/logout/switch-org) to reach the Spring Boot backend
# directly from the server side. It would normally only need to exist at
# container *runtime*, not build time — but `next build`'s page-data
# collection step imports and evaluates every route module to discover
# its shape, which runs this module's top-level code during the build
# itself, so it must be set here too or the build fails. The real value
# used at runtime is set again in compose.yaml's `environment:` block for
# the frontend service (server.js reads process.env fresh on each
# request) — this build-arg copy only needs to be a placeholder that lets
# the module evaluate without throwing.
ARG BACKEND_API_URL
ENV BACKEND_API_URL=$BACKEND_API_URL

RUN pnpm turbo run build --filter=@eventorch/planner

# ---------------------------------------------------------------------------
# Stage 3: runner
# ---------------------------------------------------------------------------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Non-root user — same reasoning as server/Dockerfile.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# next.config.ts sets `output: 'standalone'`, which makes `next build`
# trace the app's actual runtime dependency graph and emit a minimal,
# self-contained server into .next/standalone — no node_modules install
# needed in this final stage at all. Because this is a monorepo, that
# traced output preserves the workspace's folder shape, so server.js
# lands at .next/standalone/apps/eventorch-app/server.js, not at the
# app's own root — hence copying from that nested path below.
COPY --from=build --chown=nextjs:nodejs \
  /app/apps/eventorch-app/.next/standalone ./

# Standalone output deliberately excludes static assets (JS/CSS chunks,
# images) to keep the traced server minimal — they're copied separately.
COPY --from=build --chown=nextjs:nodejs \
  /app/apps/eventorch-app/.next/static ./apps/eventorch-app/.next/static

USER nextjs

EXPOSE 3000
ENV PORT=3000
# Bind to all interfaces, not just localhost — required so the port is
# reachable from outside the container (from the host, or from other
# containers on the same Docker network).
ENV HOSTNAME=0.0.0.0

CMD ["node", "apps/eventorch-app/server.js"]
