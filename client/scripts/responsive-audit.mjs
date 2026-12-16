import { lstat, mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, parse, resolve, sep } from "node:path";

const chromeBaseUrl = process.env.CHROME_URL ?? "http://127.0.0.1:9222";
const appBaseUrl = process.env.APP_URL ?? "http://localhost:3003";
const email = process.env.EVENTORCH_EMAIL;
const password = process.env.EVENTORCH_PASSWORD;
const configuredOutputDirectory = process.env.AUDIT_OUTPUT;
const viewportWidth = Number(process.env.AUDIT_WIDTH ?? 390);
const viewportHeight = Number(process.env.AUDIT_HEIGHT ?? 844);
const serviceWorkspaceId = process.env.AUDIT_SERVICE_ID;

if (!email || !password) {
  throw new Error("EVENTORCH_EMAIL and EVENTORCH_PASSWORD are required.");
}

class CdpClient {
  constructor(webSocketUrl) {
    this.nextId = 1;
    this.pending = new Map();
    this.socket = new WebSocket(webSocketUrl);
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener(
        "error",
        () => reject(new Error("Responsive audit browser connection failed.")),
        { once: true },
      );
    });

    this.socket.addEventListener("message", (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        for (const pending of this.pending.values()) {
          pending.reject(
            new Error("Responsive audit browser response could not be parsed."),
          );
        }
        this.pending.clear();
        return;
      }
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) {
        pending.reject(new Error("Responsive audit browser command failed."));
      } else pending.resolve(message.result);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        this.socket.send(JSON.stringify({ id, method, params }));
      } catch {
        this.pending.delete(id);
        reject(new Error("Responsive audit browser command failed."));
      }
    });
  }

  close() {
    this.socket.close();
  }
}

const sleep = (duration) =>
  new Promise((resolve) => setTimeout(resolve, duration));

async function evaluate(client, expression) {
  const result = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });

  if (result.exceptionDetails) {
    throw new Error("Responsive audit page evaluation failed.");
  }

  return result.result.value;
}

async function navigate(client, url) {
  await client.send("Page.navigate", { url });
  await sleep(1800);
}

async function capture(client, name) {
  const screenshot = await client.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
    fromSurface: true,
  });
  try {
    await writeFile(`${outputDirectory}/${name}.png`, screenshot.data, {
      encoding: "base64",
      flag: "wx",
      mode: 0o600,
    });
  } catch {
    throw new Error("Responsive audit screenshot could not be saved.");
  }
}

async function inspectPage(client) {
  return evaluate(
    client,
    `(() => {
      const viewportWidth = window.innerWidth;
      const selectors = [
        "main",
        "header",
        "nav",
        "aside",
        "table",
        "[role=dialog]",
        "form",
        "section",
        "article"
      ];
      const overflow = [...document.querySelectorAll(selectors.join(","))]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            role: element.getAttribute("role"),
            className: String(element.className).slice(0, 180),
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth
          };
        })
        .filter((item) =>
          item.right > viewportWidth + 1 ||
          item.left < -1 ||
          item.scrollWidth > item.clientWidth + 1
        )
        .slice(0, 30);

      const smallTargets = [...document.querySelectorAll("button, a, input, select")]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            text: (element.textContent || element.getAttribute("aria-label") || "")
              .trim()
              .replace(/\\s+/g, " ")
              .slice(0, 80),
            width: Math.round(rect.width),
            height: Math.round(rect.height)
          };
        })
        .filter((item) => item.width > 0 && item.height > 0 && item.height < 36)
        .slice(0, 30);

      return {
        title: document.title,
        url: location.href,
        viewport: { width: viewportWidth, height: window.innerHeight },
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        overflow,
        smallTargets
      };
    })()`,
  );
}

const outputRoot = configuredOutputDirectory
  ? resolve(configuredOutputDirectory)
  : tmpdir();

class AuditOutputError extends Error {}

// Validate each path component before creating the private per-run directory.
async function ensureSafeOutputRoot(directory) {
  const { root } = parse(directory);
  const segments = directory.slice(root.length).split(sep).filter(Boolean);
  let current = root;

  // Reject links, non-directories and locations other users can replace.
  const assertTrustedDirectory = (stats) => {
    if (stats.isSymbolicLink()) {
      throw new AuditOutputError("Audit output path contains a symbolic link.");
    }
    if (!stats.isDirectory()) {
      throw new AuditOutputError(
        "Audit output path component is not a directory.",
      );
    }
    if (
      typeof process.getuid === "function" &&
      stats.uid !== 0 &&
      stats.uid !== process.getuid()
    ) {
      throw new AuditOutputError(
        "Audit output directory ownership is not trusted.",
      );
    }
    const sharedWrite = stats.mode & 0o022;
    const sticky = stats.mode & 0o1000;
    if (sharedWrite && !sticky) {
      throw new AuditOutputError(
        "Audit output directory is writable by other users.",
      );
    }
  };

  assertTrustedDirectory(await lstat(current));
  for (const segment of segments) {
    const candidate = join(current, segment);
    try {
      await lstat(candidate);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      try {
        await mkdir(candidate, { mode: 0o700 });
      } catch (mkdirError) {
        if (mkdirError.code !== "EEXIST") throw mkdirError;
      }
    }
    assertTrustedDirectory(await lstat(candidate));
    current = candidate;
  }
}

let outputDirectory;
try {
  await ensureSafeOutputRoot(outputRoot);
  if (configuredOutputDirectory) {
    const rootStats = await lstat(outputRoot);
    if (!rootStats.isDirectory()) {
      throw new AuditOutputError("AUDIT_OUTPUT must be a directory.");
    }
  }
  outputDirectory = await mkdtemp(
    join(outputRoot, "eventorch-responsive-audit-"),
  );
} catch (error) {
  if (error instanceof AuditOutputError) throw error;
  throw new Error("Responsive audit output directory could not be prepared.");
}

let targets;
try {
  const response = await fetch(`${chromeBaseUrl}/json/list`);
  targets = await response.json();
} catch {
  throw new Error("Responsive audit could not read browser targets.");
}
const pageTarget = targets.find((target) => target.type === "page");
if (!pageTarget) throw new Error("No Chrome page target is available.");

let client;
try {
  client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
} catch {
  throw new Error("Responsive audit browser connection failed.");
}
await client.send("Page.enable");
await client.send("Runtime.enable");
await client.send("Network.enable");
await client.send("Emulation.setDeviceMetricsOverride", {
  width: viewportWidth,
  height: viewportHeight,
  deviceScaleFactor: 1,
  mobile: true,
  screenWidth: viewportWidth,
  screenHeight: viewportHeight,
});
await client.send("Emulation.setTouchEmulationEnabled", {
  enabled: true,
  maxTouchPoints: 5,
});

await navigate(client, `${appBaseUrl}/login`);
await capture(client, "00-login");

const loginResult = await evaluate(
  client,
  `(async () => {
    const response = await fetch("http://localhost:8080/api/v1/authentication/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: ${JSON.stringify(email)},
        password: ${JSON.stringify(password)}
      })
    });
    const payload = await response.json();
    const auth = payload?.data;
    if (!response.ok || !auth) {
      return {
        authenticated: false,
        status: response.status
      };
    }

    const isAdmin = auth.user.role === "ORG_ADMIN";
    const sessionResponse = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employee: {
          id: auth.user.id,
          fullName: auth.user.firstName + " " + auth.user.lastName,
          email: auth.user.email,
          role: isAdmin
            ? { id: "org_admin", name: "Administrator" }
            : { id: "org_member", name: "Member" },
          onboardingCompleted: auth.user.onboardingCompleted || false,
          userType: auth.user.userType || null
        },
        tokens: {
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken
        },
        permissions: isAdmin ? ["*"] : ["read"]
      })
    });

    return {
      authenticated: sessionResponse.ok,
      status: sessionResponse.status,
      destination: auth.user.onboardingCompleted ? "/events" : "/setup"
    };
  })()`,
);

if (!loginResult.authenticated) {
  throw new Error(`Login failed with status ${loginResult.status}.`);
}

await navigate(client, `${appBaseUrl}${loginResult.destination}`);
await sleep(1800);
await capture(client, "01-after-login");

const authenticatedUrl = await evaluate(client, "location.href");
if (authenticatedUrl.includes("/login")) {
  throw new Error("Login did not complete; the application remained on login.");
}

await navigate(client, `${appBaseUrl}/events`);
const eventHref = await evaluate(
  client,
  `([...document.querySelectorAll('a[href*="/events/"]')]
    .map((link) => link.getAttribute("href"))
    .find((href) => /^\\/events\\/[^/]+\\/(overview|plan\\/understanding)$/.test(href))) || null`,
);

const routes = [
  ["/events", "events"],
  ["/events/new", "new-event"],
  ["/collaborators", "collaborators"],
  ["/settings/notifications", "settings-notifications"],
  ["/settings/roles", "settings-roles"],
];

if (eventHref) {
  const eventRoot = eventHref.replace(/\/(overview|plan\/understanding)$/, "");
  routes.push(
    [`${eventRoot}/overview`, "overview"],
    [`${eventRoot}/my-work`, "my-work"],
    [`${eventRoot}/plan/understanding`, "plan-understanding"],
    [`${eventRoot}/plan/strategy`, "plan-strategy"],
    [`${eventRoot}/plan/open-items`, "plan-open-items"],
    [`${eventRoot}/plan/services`, "plan-services"],
    [`${eventRoot}/plan/risks`, "plan-risks"],
    [`${eventRoot}/plan/dependencies`, "plan-dependencies"],
    [`${eventRoot}/delivery/services`, "delivery-services"],
    [`${eventRoot}/delivery/schedule`, "delivery-schedule"],
    [`${eventRoot}/delivery/vendors`, "delivery-vendors"],
    [`${eventRoot}/delivery/run-of-show`, "delivery-run-of-show"],
    [`${eventRoot}/budget`, "budget"],
    [`${eventRoot}/files`, "files"],
    [`${eventRoot}/people`, "people"],
    [`${eventRoot}/activity`, "activity"],
  );
  if (serviceWorkspaceId) {
    routes.push([
      `${eventRoot}/services/${serviceWorkspaceId}`,
      "service-workspace",
    ]);
  }
}

const report = [];
for (const [route, name] of routes) {
  await navigate(client, `${appBaseUrl}${route}`);
  await capture(client, name);
  report.push({ route, ...(await inspectPage(client)) });
}

try {
  await writeFile(
    `${outputDirectory}/report.json`,
    JSON.stringify({ eventHref, report }, null, 2),
    { flag: "wx", mode: 0o600 },
  );
} catch {
  throw new Error("Responsive audit report could not be saved.");
}

console.log(
  JSON.stringify(
    {
      outputDirectory: basename(outputDirectory),
      routesCaptured: report.length,
    },
    null,
    2,
  ),
);
client.close();
