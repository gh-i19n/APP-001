// Format edited frontend files after supported Codex edit tools complete.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

const EXTENSIONS = new Set([
  ".js",
  ".cjs",
  ".mjs",
  ".jsx",
  ".ts",
  ".tsx",
  ".json",
  ".css",
  ".md",
  ".yml",
  ".yaml",
]);

function pathsFromInput(input) {
  const args = input?.tool_input ?? {};
  if (input?.tool_name === "apply_patch" || typeof args.command === "string") {
    const patch = args.command ?? "";
    return [
      ...patch.matchAll(
        /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm,
      ),
    ].map((match) => match[1].trim());
  }
  return [args.file_path, args.path, args.filename].filter(
    (value) => typeof value === "string",
  );
}

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  if (
    input.hook_event_name !== "PostToolUse" ||
    !["apply_patch", "Edit", "Write"].includes(input.tool_name)
  )
    process.exit(0);
  const cwd = typeof input.cwd === "string" ? input.cwd : process.cwd();
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    cwd,
    encoding: "utf8",
    timeout: 3000,
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  const client = path.join(root, "client");
  const actualClient = realpathSync(client);
  if (!actualClient.startsWith(root + path.sep)) process.exit(0);
  const formatter = path.join(
    actualClient,
    "node_modules",
    "prettier",
    "bin",
    "prettier.cjs",
  );
  if (!existsSync(formatter)) process.exit(0);
  const targets = [
    ...new Set(
      pathsFromInput(input).map((candidate) => path.resolve(cwd, candidate)),
    ),
  ].flatMap((absolute) => {
    if (
      !absolute.startsWith(client + path.sep) ||
      !EXTENSIONS.has(path.extname(absolute).toLowerCase())
    )
      return [];
    try {
      const stat = lstatSync(absolute);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink > 1) return [];
      const actual = realpathSync(absolute);
      return actual.startsWith(actualClient + path.sep) ? [actual] : [];
    } catch {
      return [];
    }
  });
  for (const file of targets) {
    execFileSync(
      process.execPath,
      [formatter, "--write", "--ignore-unknown", "--no-color", file],
      {
        cwd: client,
        env: { ...process.env, FORCE_COLOR: "0" },
        timeout: 120000,
        stdio: ["ignore", "ignore", "pipe"],
      },
    );
  }
} catch (error) {
  process.stderr.write(
    `Codex post-edit formatting failed: ${error.stderr?.toString() ?? error.message}\n`,
  );
  process.exit(2);
}
