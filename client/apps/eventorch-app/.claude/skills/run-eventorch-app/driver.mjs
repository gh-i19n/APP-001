// Agent tooling only - not shipped with the app.
//
// Minimal REPL driver for eventorch-app, built because chromium-cli isn't
// installed in this environment. Reads newline-delimited commands from
// stdin, drives a real Chrome (the system /usr/bin/google-chrome, via
// playwright-core - no bundled browser download needed).
//
// Commands:
//   nav <url>                    goto a URL (relative to BASE_URL if no scheme)
//   login <email> <password> <firstName> <lastName> <orgName>
//                                 register against BACKEND_URL, then POST the
//                                 resulting tokens to /api/auth/session so the
//                                 browser context carries real session cookies
//   wait-for <selector>           wait for a selector to attach
//   wait-for-text <text>          wait for text to appear anywhere on the page
//   click <selector>              click a selector
//   fill <selector> <value>       fill an input (fires real input events)
//   press <key>                   press a key on the currently focused element
//   screenshot [name]             save a PNG under ./screenshots/
//   screenshot-element <selector> [name]
//   eval <js>                     page.evaluate(js), prints JSON result
//   console                       print buffered console messages since last call
//   quit                          close the browser and exit
//
// Usage: node driver.mjs <<'EOF'
// nav /events
// screenshot before
// EOF

import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "fs";
import readline from "readline";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3003";
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8081";
const CHROME_PATH = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const SCREENSHOT_DIR = new URL("./screenshots/", import.meta.url).pathname;

mkdirSync(SCREENSHOT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
// VIEWPORT=<width>x<height> to check layouts that only break at a given size
// (wide monitors expose column-stretch problems a 1280px default hides).
const viewportEnvironment = process.env.VIEWPORT;
const context = await browser.newContext(
  viewportEnvironment
    ? {
        viewport: {
          width: Number(viewportEnvironment.split("x")[0]),
          height: Number(viewportEnvironment.split("x")[1] ?? 900),
        },
      }
    : {},
);
const page = await context.newPage();

let consoleBuffer = [];
page.on("console", (message) => {
  consoleBuffer.push(`[${message.type()}] ${message.text()}`);
});
page.on("pageerror", (error) => {
  consoleBuffer.push(`[pageerror] ${error.message}`);
});

function resolveUrl(target) {
  return /^https?:\/\//.test(target) ? target : new URL(target, BASE_URL).href;
}

async function cmdLogin(args) {
  const [email, password, firstName, lastName, ...orgNameParts] = args;
  const orgName = orgNameParts.join(" ");
  let registerResponse = await context.request.post(
    `${BACKEND_URL}/api/v1/authentication/register`,
    {
      data: {
        email,
        password,
        firstName,
        lastName,
        organizationName: orgName,
      },
    },
  );
  if (registerResponse.status() === 409) {
    // Email already registered from a prior driver run - log in instead.
    registerResponse = await context.request.post(
      `${BACKEND_URL}/api/v1/authentication/login`,
      { data: { email, password } },
    );
  }
  if (!registerResponse.ok()) {
    throw new Error(
      `auth failed: ${registerResponse.status()} ${await registerResponse.text()}`,
    );
  }
  const body = (await registerResponse.json()).data;
  const isAdmin = body.user.role === "ORG_ADMIN";

  const sessionResponse = await context.request.post(
    resolveUrl("/api/auth/session"),
    {
      data: {
        employee: {
          id: body.user.id,
          fullName: `${body.user.firstName} ${body.user.lastName}`,
          email: body.user.email,
          role: isAdmin
            ? { id: "org_admin", name: "Administrator" }
            : { id: "org_member", name: "Member" },
          onboardingCompleted: body.user.onboardingCompleted ?? false,
          userType: body.user.userType ?? null,
        },
        tokens: {
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
        },
        permissions: isAdmin ? ["*"] : ["read"],
      },
    },
  );
  if (!sessionResponse.ok()) {
    throw new Error(
      `session POST failed: ${sessionResponse.status()} ${await sessionResponse.text()}`,
    );
  }
  return `logged in as ${email} (org: ${orgName})`;
}

async function handle(line) {
  const [cmd, ...args] = line.trim().split(/\s+/);
  if (!cmd) return null;

  switch (cmd) {
    case "nav": {
      await page.goto(resolveUrl(args[0]), { waitUntil: "domcontentloaded" });
      return `navigated to ${page.url()}`;
    }
    case "login":
      return await cmdLogin(args);
    case "wait-for":
      await page.waitForSelector(args.join(" "), { timeout: 15000 });
      return "ok";
    case "wait-for-text":
      await page.getByText(args.join(" ")).first().waitFor({ timeout: 15000 });
      return "ok";
    case "click":
      await page.click(args.join(" "), { timeout: 15000 });
      return "ok";
    case "fill": {
      const [selector, ...value] = args;
      await page.fill(selector, value.join(" "));
      return "ok";
    }
    case "press":
      await page.keyboard.press(args.join(" "));
      return "ok";
    case "screenshot": {
      const name = args[0] ?? "screenshot";
      const path = `${SCREENSHOT_DIR}${name}.png`;
      await page.screenshot({ path });
      return `saved ${path}`;
    }
    case "screenshot-element": {
      const [selector, name = "element"] = args;
      const path = `${SCREENSHOT_DIR}${name}.png`;
      await page.locator(selector).first().screenshot({ path });
      return `saved ${path}`;
    }
    case "eval": {
      const result = await page.evaluate(new Function(`return (${args.join(" ")})`));
      return JSON.stringify(result);
    }
    case "console": {
      const out = consoleBuffer.join("\n") || "(empty)";
      consoleBuffer = [];
      return out;
    }
    case "quit":
      await browser.close();
      process.exit(0);
      break;
    default:
      return `unknown command: ${cmd}`;
  }
}

const rl = readline.createInterface({ input: process.stdin });
for await (const line of rl) {
  if (!line.trim() || line.trim().startsWith("#")) continue;
  try {
    const result = await handle(line);
    console.log(`> ${line.trim()}\n${result}\n`);
  } catch (error) {
    console.log(`> ${line.trim()}\nERROR: ${error.message}\n`);
  }
}
await browser.close();
