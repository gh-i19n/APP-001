---
name: write-plan
description: Turn an accepted specification into a reviewable file-by-file implementation plan with risks and proof for every step.
---

# Write an implementation plan

1. Read the accepted `intent.md` and `spec.md`, plus every file and existing
   check likely to be affected. Read local rules before planning.
2. List the specific files to change and why. Order work so each part can be
   inspected and verified before the next depends on it.
3. For each step, name its proof: existing test, authorized regression check,
   command, or real user journey. Do not promise checks that cannot run.
4. Record risks, the riskiest step, rejected alternatives, and what is outside
   scope. Include security, privacy, migration, rollout, and rollback concerns
   where they apply.
5. Use [the plan template](templates/plan-template.md). Keep it in `Draft`
   and present the complete plan to the developer for acceptance.
6. Record acceptance only after the developer explicitly accepts this plan.
   Before implementation, run:

   ```sh
   node scripts/ai-sdlc/check-change.mjs --record <change-directory> --stage build
   ```

7. If work changes materially, update the plan and obtain acceptance again
   before carrying out the changed scope.

Never infer approval from silence, a completed document, or an assistant's
own review. Keep test-authoring authorization separate from plan acceptance.
