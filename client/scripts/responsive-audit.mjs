import { mkdir, writeFile } from "node:fs/promises";

const chromeBaseUrl = process.env.CHROME_URL ?? "http://127.0.0.1:9222";
const appBaseUrl = process.env.APP_URL ?? "http://localhost:3003";
const email = process.env.EVENTORCH_EMAIL;
const password = process.env.EVENTORCH_PASSWORD;
const outputDirectory =
  process.env.AUDIT_OUTPUT ?? "/tmp/eventorch-responsive-audit";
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
      this.socket.addEventListener("error", reject, { once: true });
    });

    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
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
    throw new Error(result.exceptionDetails.text);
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
  await writeFile(`${outputDirectory}/${name}.png`, screenshot.data, "base64");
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

await mkdir(outputDirectory, { recursive: true });

const targets = await fetch(`${chromeBaseUrl}/json/list`).then((response) =>
  response.json(),
);
const pageTarget = targets.find((target) => target.type === "page");
if (!pageTarget) throw new Error("No Chrome page target is available.");

const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
await client.connect();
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
        status: response.status,
        message: payload?.message || "Authentication failed"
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
  throw new Error(
    `Login failed with status ${loginResult.status}: ${loginResult.message ?? "session creation failed"}`,
  );
}

await navigate(client, `${appBaseUrl}${loginResult.destination}`);
await sleep(1800);
await capture(client, "01-after-login");

const authenticatedUrl = await evaluate(client, "location.href");
if (authenticatedUrl.includes("/login")) {
  const errorText = await evaluate(
    client,
    `document.body.innerText.slice(0, 1200)`,
  );
  throw new Error(`Login did not complete. Page text: ${errorText}`);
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

await writeFile(
  `${outputDirectory}/report.json`,
  JSON.stringify({ eventHref, report }, null, 2),
);

console.log(JSON.stringify({ outputDirectory, eventHref, report }, null, 2));
client.close();
