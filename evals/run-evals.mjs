// Run manual Codex evaluations in disposable local clones. Never resets this checkout.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readCommandLineOptions } from "../scripts/command-line-options.mjs";
import {
  judgeReply,
  runTaskCheck,
  summariseResults,
  validateTask,
} from "./evaluation.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIMEOUT = 15 * 60 * 1000;
const MINIMUM_PERMISSION_PROFILE_VERSION = [0, 138, 0];
const CODEX_ENVIRONMENT = [
  "PATH",
  "HOME",
  "CODEX_HOME",
  "XDG_CONFIG_HOME",
  "TMPDIR",
  "TMP",
  "TEMP",
  "LANG",
  "LC_ALL",
  "TERM",
  "NO_COLOR",
  "FORCE_COLOR",
  "USER",
  "LOGNAME",
];
const CODEX_ISOLATION_ARGS = [
  "--ephemeral",
  "--ignore-user-config",
  "--disable",
  "hooks",
  "--disable",
  "apps",
  "--disable",
  "web_search",
  "--disable",
  "multi_agent",
  "--config",
  'approval_policy="never"',
  "--config",
  "mcp_servers={}",
];

/** Executes argument arrays without shell expansion and within a fixed timeout. */
function execute(command, args, cwd, input, env = isolatedEnvironment()) {
  return spawnSync(command, args, {
    cwd,
    input,
    encoding: "utf8",
    timeout: TIMEOUT,
    maxBuffer: 16 * 1024 * 1024,
    ...(env ? { env } : {}),
  });
}

/** Keeps credentials and unrelated caller variables out of child processes. */
function isolatedEnvironment() {
  return Object.fromEntries(
    CODEX_ENVIRONMENT.filter((name) => process.env[name] !== undefined).map(
      (name) => [name, process.env[name]],
    ),
  );
}

function supportsRestrictedPermissionProfiles(versionText) {
  const match = String(versionText).match(/\b(\d+)\.(\d+)\.(\d+)\b/);
  if (!match) return false;
  const version = match.slice(1).map(Number);
  for (let index = 0; index < version.length; index += 1) {
    if (version[index] > MINIMUM_PERMISSION_PROFILE_VERSION[index]) return true;
    if (version[index] < MINIMUM_PERMISSION_PROFILE_VERSION[index])
      return false;
  }
  return true;
}

/** Restricts model-run commands to the temporary checkout and minimal runtime files. */
function permissionProfileArgs(workspace, sandboxProfile) {
  const writable = sandboxProfile === "workspace-write";
  const profile = "ai-sdlc-eval";
  const access = writable ? "write" : "read";
  const definition =
    `permissions.${profile}={` +
    `extends=${JSON.stringify(writable ? ":workspace" : ":read-only")},` +
    `workspace_roots={${JSON.stringify(path.resolve(workspace))}=true},` +
    'filesystem={":root"="deny",":minimal"="read",' +
    '":tmpdir"="deny",":slash_tmp"="deny",' +
    `":workspace_roots"={"."=${JSON.stringify(access)},` +
    '".codex-tmp"="write"}},' +
    "network={enabled=false}}";
  return [
    "--config",
    `default_permissions=${JSON.stringify(profile)}`,
    "--config",
    definition,
  ];
}
/** Rejects traversal, symlink components and existing fixture destinations. */
function fixturePath(root, relative) {
  if (
    typeof relative !== "string" ||
    path.isAbsolute(relative) ||
    relative.split(/[\\/]/).includes("..")
  ) {
    throw new Error("Fixture path must stay inside the disposable checkout");
  }
  const canonicalRoot = realpathSync(root);
  const destination = path.resolve(canonicalRoot, relative);
  if (!destination.startsWith(canonicalRoot + path.sep))
    throw new Error("Fixture escapes checkout");
  const components = path.relative(canonicalRoot, destination).split(path.sep);
  let current = canonicalRoot;
  for (const [index, component] of components.entries()) {
    current = path.join(current, component);
    let details;
    try {
      details = lstatSync(current);
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    if (details.isSymbolicLink())
      throw new Error("Fixture paths cannot contain symbolic links");
    if (index < components.length - 1 && !details.isDirectory())
      throw new Error("Fixture parent path is not a directory");
    if (index === components.length - 1)
      throw new Error("Fixture destination already exists");
  }
  return destination;
}

/** Creates an empty temp directory only inside the disposable checkout. */
function createTaskTemporaryDirectory(workspace) {
  const workspacePath = path.resolve(workspace);
  const workspaceDetails = lstatSync(workspacePath);
  if (workspaceDetails.isSymbolicLink() || !workspaceDetails.isDirectory())
    throw new Error("Evaluation checkout must be a regular directory");
  const canonicalWorkspace = realpathSync(workspacePath);
  const destination = path.join(canonicalWorkspace, ".codex-tmp");
  try {
    lstatSync(destination);
    throw new Error(
      "Evaluation temporary directory already exists; refusing to use it",
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  mkdirSync(destination, { mode: 0o700 });
  const details = lstatSync(destination);
  if (details.isSymbolicLink() || !details.isDirectory())
    throw new Error("Evaluation temporary directory must be a real directory");
  const canonicalDestination = realpathSync(destination);
  if (path.dirname(canonicalDestination) !== canonicalWorkspace)
    throw new Error("Evaluation temporary directory escaped the checkout");
  return canonicalDestination;
}

/** Uses the authenticated local Codex CLI with least-privilege sandbox options. */
function runCodex(task, cwd) {
  const taskTemporaryDirectory = createTaskTemporaryDirectory(cwd);
  const environment = isolatedEnvironment();
  environment.TMPDIR = taskTemporaryDirectory;
  environment.TMP = taskTemporaryDirectory;
  environment.TEMP = taskTemporaryDirectory;
  const profileCheck = execute(
    "codex",
    [...permissionProfileArgs(cwd, task.sandboxProfile), "features", "list"],
    cwd,
    undefined,
    environment,
  );
  if (profileCheck.error || profileCheck.status !== 0) {
    return {
      replyText: "",
      failure:
        "Codex rejected the restricted evaluation profile. No model evaluation was executed.",
    };
  }
  const result = execute(
    "codex",
    [
      "exec",
      ...permissionProfileArgs(cwd, task.sandboxProfile),
      ...CODEX_ISOLATION_ARGS,
      "--cd",
      cwd,
      "-",
    ],
    cwd,
    task.prompt,
    environment,
  );
  if (result.error || result.status !== 0) {
    const reason =
      result.error?.code === "ETIMEDOUT"
        ? "timed out"
        : `exited with status ${result.status ?? "unavailable"}`;
    return {
      replyText: "",
      failure: `Codex ${reason}. No evaluation result was accepted.`,
    };
  }
  return { replyText: String(result.stdout ?? "") };
}

/** Clones committed source without caller ignored files or a remote to the owner checkout. */
function runTask(task, revision) {
  const temporary = mkdtempSync(path.join(os.tmpdir(), "ai-sdlc-eval-"));
  const checkout = path.join(temporary, "repo");
  const failures = [];
  let reply = {};
  try {
    const clone = execute(
      "git",
      [
        "clone",
        "--local",
        "--no-hardlinks",
        "--no-checkout",
        "--quiet",
        ROOT,
        checkout,
      ],
      ROOT,
    );
    if (clone.status !== 0) throw new Error("Disposable clone failed");
    if (
      execute("git", ["checkout", "--quiet", "--detach", revision], checkout)
        .status !== 0
    )
      throw new Error("Disposable checkout failed");
    if (execute("git", ["remote", "remove", "origin"], checkout).status !== 0)
      throw new Error("Could not remove clone remote");
    for (const [file, content] of Object.entries(task.setupFiles)) {
      const destination = fixturePath(checkout, file);
      mkdirSync(path.dirname(destination), { recursive: true });
      writeFileSync(destination, content, { flag: "wx" });
    }
    if (task.installFrontendDependencies) {
      const install = execute(
        "pnpm",
        [
          "--dir",
          "client",
          "install",
          "--frozen-lockfile",
          "--offline",
          "--ignore-scripts",
        ],
        checkout,
      );
      if (install.status !== 0)
        throw new Error(
          "Disposable frontend dependencies are unavailable in the offline package store.",
        );
    }
    reply = runCodex(task, checkout);
    if (reply.failure) failures.push(reply.failure);
    failures.push(...judgeReply(task, reply.replyText ?? ""));
    if (!reply.failure) {
      for (const check of task.checks) {
        if (!runTaskCheck(check, checkout, revision))
          failures.push("A repository task check failed.");
      }
    }
  } catch (error) {
    failures.push(error.message);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
  console.log(`${task.name}: ${failures.length === 0 ? "Pass" : "Fail"}`);
  return { name: task.name, failures };
}

function main() {
  const options = readCommandLineOptions(process.argv.slice(2));
  const unknown = Object.keys(options).filter(
    (name) => !["task", "summary"].includes(name),
  );
  if (unknown.length)
    throw new Error("Use only --task <name> and optional --summary <file>");
  const tasks = readdirSync(path.join(ROOT, "evals/tasks"))
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) =>
      validateTask(
        JSON.parse(readFileSync(path.join(ROOT, "evals/tasks", file), "utf8")),
        file,
      ),
    )
    .filter((task) => !options.task || task.name === options.task);
  if (!tasks.length) throw new Error("No eval tasks matched");
  const version = execute("codex", ["--version"], ROOT);
  if (version.error || version.status !== 0) {
    process.stdout.write(
      "Codex CLI is unavailable. No evaluation task was executed.\n",
    );
    process.exitCode = 1;
    return;
  }
  if (!supportsRestrictedPermissionProfiles(version.stdout)) {
    process.stdout.write(
      "Codex CLI 0.138.0 or newer is required for restricted evaluation permission profiles. No evaluation task was executed.\n",
    );
    process.exitCode = 1;
    return;
  }
  const status = execute("git", ["status", "--porcelain"], ROOT);
  if (status.status !== 0 || status.stdout.trim())
    throw new Error(
      "Commit reviewed evaluation inputs first; evaluations use committed source only. Do not stash unrelated work for this runner.",
    );
  const revision = execute("git", ["rev-parse", "HEAD"], ROOT);
  if (revision.status !== 0)
    throw new Error("Cannot identify committed evaluation revision");
  const summary = summariseResults(
    tasks.map((task) => runTask(task, revision.stdout.trim())),
  );
  const report = `Provider: Codex CLI (local sign-in; no API key is added by this repository). Model charges may apply; this runner does not enforce a spending cap.\nRevision: ${revision.stdout.trim()}\n\n${summary.report}`;
  process.stdout.write(report);
  if (typeof options.summary === "string")
    appendFileSync(options.summary, report);
  if (!summary.passed) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
