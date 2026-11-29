---
change: draft-password-reset
stage: intent
status: superseded
date: 2026-11-29
---

# Intent: self-service password reset

> **Superseded.** This implementation was built on `main` while
> `vendor-portal` already had its own password reset (migration V154,
> `password-recovery.tsx`). When `dev` was merged into `vendor-portal`, this
> version was removed in favour of that one. The record is kept for history.

## Problem

The sign-in form shows a "Forgot password?" link (`client/packages/ui/src/lib/inputs/form-field.tsx`)
that points to `/forgot-password`, but that route does not exist and returns a 404. The backend has
no way to reset a password either. A planner who forgets their password is locked out with no
self-service way back in.

## Outcome wanted

Someone who has forgotten their password can request a reset link by email, open it, choose a new
password, and sign in again without contacting anyone.

## Lifecycle routing

This change was started on 2026-11-29 under the repository's earlier
`ai-sdlc` gates; the user waived gates 1–6 for it and asked for an intent,
spec and plan before any code. That setup was retired the same day in favour
of the HealthAlyst lifecycle (`docs/adrs/ADR-038-adopt-healthalyst-delivery-lifecycle.md`),
whose stages this record already follows.
