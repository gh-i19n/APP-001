---
name: run-eventorch-app
description: Launch, drive, and screenshot the eventorch-app Next.js frontend (client/apps/eventorch-app) headlessly - build, run, log in, click through real pages, inspect the DOM/computed styles, run tests. Use when asked to run/start/screenshot/verify the eventorch frontend or a UI change in it.
---

# Running eventorch-app

Paths below are relative to `client/apps/eventorch-app/` (this app's root),
unless written as an absolute URL.

This is a Next.js 15 (Turbopack) app that needs a live backend to do
anything useful (every page redirects to `/events` then to a login screen
without a session). `chromium-cli` is not installed in this environment,
and neither is Playwright anywhere on the machine - so the driver here is
a small custom Playwright REPL (`driver.mjs`, in this skill directory)
that reuses the *system's already-installed* `/usr/bin/google-chrome`
(`playwright-core` only, no bundled browser download).

## Prerequisites

None needed beyond what's already on this machine: `/usr/bin/google-chrome`
exists, and this skill's own `node_modules` (installed once via
`npm install` in this directory) provides `playwright-core`.

## Build / backend

The frontend is useless without a backend. Launch a **disposable** backend
instance - never point this at the same port as a real dev session (8080
is often already in use), and always isolate its upload storage (it
defaults to the same `server/data/uploads` a real dev instance writes to):

```bash
cd ../../../../server   # -> repo-root/server
JAVA_HOME=/opt/jdk-21.0.11+10 SERVER_PORT=8081 \
  EVENTORCH_STORAGE_DIR=/tmp/claude-scratch-uploads \
  ./gradlew bootRun > /tmp/backend-8081.log 2>&1 &
timeout 120 bash -c 'until curl -sf http://localhost:8081/v3/api-docs -o /dev/null; do sleep 2; done'
```

(`~/.jdks/temurin-25.0.3`, mentioned in the sibling `verify` skill, does not
exist on this machine - `/opt/jdk-21.0.11+10` is what's actually installed
and matches the project's Java 21 toolchain.)

Postgres is a long-running docker container (`server-postgres-1`, port
5433) - it's almost certainly already up; don't start a new one.

## Run (agent path) - THIS IS THE PRIMARY WAY TO DRIVE THE APP

1. Point the frontend at your disposable backend via `.env.local` (gitignored,
   won't touch the shared `.env`):

   ```bash
   cat > .env.local <<'EOF'
   BACKEND_API_URL=http://localhost:8081
   SESSION_SECRET=local-dev-secret-at-least-this-long
   NEXT_PUBLIC_API_URL=http://localhost:8081
   NEXT_PUBLIC_WS_URL=ws://localhost:8081/ws
   NEXT_PUBLIC_PORTAL_URL=http://localhost:3004
   NEXT_PUBLIC_VENDOR_URL=http://localhost:3005
   EOF
   ```

2. Launch the dev server and wait for it to actually serve:

   ```bash
   pnpm dev > /tmp/frontend-3003.log 2>&1 &
   timeout 40 bash -c 'until curl -sf http://localhost:3003 >/dev/null; do sleep 1; done'
   ```

3. Drive it with the REPL driver - pipe commands to stdin:

   ```bash
   node .claude/skills/run-eventorch-app/driver.mjs <<'EOF'
   login someone@example.com password123 First Last Org Name Here
   nav /events
   wait-for-text Events
   screenshot events-page
   console
   EOF
   ```

   Commands (see the top of `driver.mjs` for the full/current list):
   - `login <email> <password> <firstName> <lastName> <org name...>` -
     registers against `BACKEND_URL` (falls back to `/authentication/login`
     if the email's already registered from a prior run), then POSTs the
     resulting tokens to this app's own `/api/auth/session` route so the
     browser context carries real, working session cookies. **Everything
     after the 4th word is the org name** - no quoting needed, just don't
     abbreviate to fewer than 5 words.
   - `nav <path-or-url>` - goto (relative paths resolve against `BASE_URL`,
     default `http://localhost:3003`)
   - `wait-for <selector>` / `wait-for-text <text>`
   - `click <selector>` / `fill <selector> <value>` / `press <key>`
   - `screenshot [name]` / `screenshot-element <selector> [name]` - land in
     `./screenshots/` (gitignored)
   - `eval <js>` - `page.evaluate(...)`, prints the JSON result. Wrap in an
     IIFE for anything beyond a single expression.
   - `console` - dumps buffered browser console/pageerror messages since
     the last call
   - `quit`

   Env vars the driver reads: `BASE_URL` (default `http://localhost:3003`),
   `BACKEND_URL` (default `http://localhost:8081`), `CHROME_PATH` (default
   `/usr/bin/google-chrome`).

   To create a test event to navigate into (no UI flow for this yet in the
   driver - just hit the API directly with the token from a login/register
   call):

   ```bash
   curl -s -X POST http://localhost:8081/api/v1/events \
     -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
     -d '{"name":"Test Event","description":"...","startDate":"2026-09-01"}'
   # -> response.data.slug, use as /events/<slug>/overview etc.
   ```

## Run (human path)

`pnpm dev` (port 3003), open a real browser, `Ctrl-C` to stop. Needs a
real `.env.local` pointing at a running backend - see above.

## Test

`pnpm test` (vitest, `--passWithNoTests`). `pnpm typecheck` and `pnpm lint`
are also cheap sanity checks worth running before/after a change.

## Gotchas

- **Each `node driver.mjs` invocation is a fresh browser context** - cookies
  from one run don't carry to the next. Always `login` at the start of
  *every* driver invocation you run, even if you just logged in a minute
  ago in a separate call.
- **`fetch(...)` inside `eval` needs to be wrapped**: `page.evaluate` only
  accepts one expression via this driver's `eval` command (it wraps your
  argument in `return (...)`), so multi-statement checks need an IIFE:
  `eval (function(){ ... return X; })()`.
- **`getComputedStyle` needs a real element** - `eval` throws a
  `TypeError` if the selector didn't match anything; guard with
  `if (!el) return {found:false}`.
- **Radix `Dialog.Overlay` silently renders `null` whenever the Dialog's
  `modal` prop is falsy** - this is Radix's own library behavior
  (`context.modal ? <Presence>...<Overlay/></Presence> : null`, verified
  directly in `@radix-ui/react-dialog`'s compiled source). This project's
  shared `Dialog` wrapper
  (`packages/ui/src/components/dialog.tsx`) defaults `modal = false`
  (Radix's own default is `true`), and nothing in the app currently opts
  back into `modal={true}`. Net effect: **no `Dialog` anywhere in this
  app currently renders an overlay, a background dim, or the
  `backdrop-blur-sm` on it** - confirmed by inspecting the live DOM
  (`document.body.innerHTML.includes('dialog-overlay')` → `false`) after
  opening a real dialog (the "Invite to workspace" flow via
  `AppDialog`/`DialogContent`) and by screenshotting it (content behind
  the dialog is perfectly sharp, not dimmed or blurred at all). This is
  unrelated to Tailwind/CSS - the compiled `.backdrop-blur-sm` CSS rule is
  valid and other unrelated elements using `backdrop-blur-md` (e.g. the
  sticky page header) render blur correctly; the *element* the class
  lives on just never mounts.
- **`AppDialog` (`packages/ui/src/components/app-dialog.tsx`) is a
  separate wrapper** around `Dialog`/`DialogContent` used by most
  in-app modals (e.g. `invite-team-modal.tsx`) - it's not a different
  component with different overlay behavior, it hits the exact same
  `modal=false` default.
- **A `People` page (`/events/<slug>/people`) with an "Invite" button is
  the easiest reachable real `Dialog` instance** to drive for any future
  UI verification - no deep setup beyond registering an org and creating
  one event via the API.

## Troubleshooting

- **`register failed: 400 ... must not be blank` for `organizationName`**:
  you passed fewer than 5 words to `login` - it needs
  `email password firstName lastName <org words...>`.
- **`register failed: 409 ... already registered`**: expected on a second
  run with the same email against the same backend/DB - the driver
  automatically falls back to `/authentication/login` for this, so it's
  just informational, not an error you need to work around.
- **`wait-for-text` times out immediately after `nav`**: you're probably
  looking at the login screen, not the page you expected - the session
  cookie either wasn't set (check `login`'s output for an error) or
  you're hitting a fresh browser context that never called `login`.
