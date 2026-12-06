// Disposable repositories and external executable doubles for workflow CLI tests.
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const project = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

/** Creates a clean fixture Git repository with no external remote. */
export function repository(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), "sdlc-fixture-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  execFileSync("git", [
    "init",
    "--quiet",
    "--initial-branch=codex/fixture",
    root,
  ]);
  return root;
}

/** Writes synthetic fixture content only inside its disposable repository. */
export function write(root, file, contents, mode) {
  const destination = path.join(root, file);
  mkdirSync(path.dirname(destination), { recursive: true });
  writeFileSync(destination, contents, mode ? { mode } : undefined);
  return destination;
}

/** Copies the public command under test, preserving its real relative imports. */
export function copy(root, files) {
  for (const file of files) {
    const destination = path.join(root, file);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.join(project, file), destination);
  }
}

/** Commits synthetic source with fixture-only identity; never touches global config. */
export function commit(root) {
  execFileSync("git", ["add", "."], { cwd: root });
  execFileSync(
    "git",
    [
      "-c",
      "user.name=Workflow Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "--quiet",
      "-m",
      "fixture",
    ],
    { cwd: root },
  );
  return execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
}

/** Invokes a public Node CLI with captured output and a bounded runtime. */
export function command(file, args = [], options = {}) {
  return spawnSync(process.execPath, [file, ...args], {
    encoding: "utf8",
    timeout: 20000,
    ...options,
  });
}
