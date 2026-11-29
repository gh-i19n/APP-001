---
change: draft-password-reset
stage: intent
status: accepted
date: 2026-11-29
---

# Intent: self-service password reset

## Problem

The sign-in form shows a "Forgot password?" link (`client/packages/ui/src/lib/inputs/form-field.tsx`)
that points to `/forgot-password`, but that route does not exist and returns a 404. The backend has
no way to reset a password either. A planner who forgets their password is locked out with no
self-service way back in.

## Outcome wanted

Someone who has forgotten their password can request a reset link by email, open it, choose a new
password, and sign in again without contacting anyone.

## Lifecycle routing

This is a maintenance change to an existing application. On 2026-11-29 the user waived SDLC gates 1–6
(ideation through delivery-planning) for this change, recorded in `.ai/sdlc/state.json`. They asked for
this intent, a spec and a plan to be written before any code. Verification, security-privacy and
release gates stay open.
