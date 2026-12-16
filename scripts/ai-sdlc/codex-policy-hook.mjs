// Adapts supported Codex tool payloads to the reviewed, vendored AI SDLC policy.
// This is a guardrail, not a sandbox or a complete interpreter for shell code.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, existsSync } from "node:fs";
import path from "node:path";

const FIXED_BRANCHES = ["main", "dev", "staging"];
const PATH_KEYS =
  /^(file_path|notebook_path|path|paths|file|filename|filePath|directory)$/;

/** Emits a structured denial and the stderr reason Codex requires for exit code 2. */
function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }) + "\n",
  );
  process.stderr.write(`${reason}\n`);
  process.exitCode = 2;
}

/** Reads branch context without running a shell or exposing Git configuration. */
function currentBranch(cwd) {
  return execFileSync("git", ["branch", "--show-current"], {
    cwd,
    encoding: "utf8",
    timeout: 3000,
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

/** Includes existing symlink targets and existing ancestors of new file paths. */
function resolvedCandidates(candidate, cwd) {
  const absolute = path.resolve(cwd, candidate);
  let ancestor = absolute;
  const suffix = [];
  while (!existsSync(ancestor) && path.dirname(ancestor) !== ancestor) {
    suffix.unshift(path.basename(ancestor));
    ancestor = path.dirname(ancestor);
  }
  return [candidate, absolute, path.join(realpathSync(ancestor), ...suffix)];
}

/** Collects explicit paths without interpreting arbitrary strings as filenames. */
function collectPaths(input, found = []) {
  if (!input || typeof input !== "object") return found;
  for (const [key, value] of Object.entries(input)) {
    if (PATH_KEYS.test(key)) {
      for (const candidate of Array.isArray(value) ? value : [value]) {
        if (typeof candidate === "string") found.push(candidate);
      }
    }
    if (value && typeof value === "object") collectPaths(value, found);
  }
  return found;
}

/** Covers native patch additions, updates, deletions and rename destinations. */
function patchPaths(patch) {
  if (
    typeof patch !== "string" ||
    !patch.startsWith("*** Begin Patch\n") ||
    !patch.trimEnd().endsWith("*** End Patch")
  ) {
    throw new Error("Invalid patch input");
  }
  const paths = [
    ...patch.matchAll(
      /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm,
    ),
  ].map((match) => match[1].trim());
  if (paths.length === 0) throw new Error("Patch has no targets");
  return paths;
}

/** Applies extra repository policy while preserving the upstream policy verbatim. */
async function evaluate(input) {
  const { isSensitiveFile, evaluateShellCommand, splitShellCommand } =
    await import("./vendor/hook-rules.mjs");
  if (
    !input ||
    input.hook_event_name !== "PreToolUse" ||
    typeof input.tool_name !== "string" ||
    typeof input.cwd !== "string" ||
    !input.tool_input ||
    typeof input.tool_input !== "object" ||
    Array.isArray(input.tool_input)
  ) {
    throw new Error("Malformed hook input");
  }
  const tool = input.tool_name;
  const args = input.tool_input;
  const paths = collectPaths(args);
  // Direct merge tools need the same prohibition as `gh pr merge`.
  if (/merge_pull_request|enable_auto_merge|mergePullRequest/.test(tool)) {
    return "PR merges are reserved for the repository owner.";
  }
  if (
    /push_files|create_or_update_file|create_commit|update_ref/.test(tool) &&
    FIXED_BRANCHES.includes(
      String(args.branch ?? args.ref ?? "").replace(/^refs\/heads\//, ""),
    )
  ) {
    return "Protected branches change through reviewed pull requests.";
  }
  if (tool === "write_stdin" && args.chars && args.chars !== "\u0003") {
    return "Interactive input is not inspected as a new shell command. Use a noninteractive command instead.";
  }
  if (tool === "Bash" || tool === "exec_command") {
    const command = args.command ?? args.cmd;
    if (typeof command !== "string" || command.trim() === "")
      throw new Error("Missing shell command");
    const cwd = typeof args.workdir === "string" ? args.workdir : input.cwd;
    const reason = evaluateShellCommand(command, {
      currentBranch: currentBranch(cwd),
      protectedBranches: FIXED_BRANCHES,
      releaseApproved: false,
    });
    if (reason)
      return "The command violates the AI SDLC file, Git or production policy.";
    // Mirror the upstream reader vocabulary for the extra local credential rule.
    const readers = new Set([
      "cat",
      "less",
      "more",
      "head",
      "tail",
      "type",
      "get-content",
      "gc",
      "sed",
      "awk",
      "grep",
      "rg",
      "findstr",
      "select-string",
      "sls",
      "strings",
      "xxd",
      "od",
      "base64",
      "source",
      ".",
      "bat",
      "nl",
    ]);
    // Readers inside quoted command substitutions execute too. Mirror the
    // upstream extraction instead of treating the quoted text as inert data.
    const substitutions = [
      ...command.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g),
    ].map((match) => match[1] ?? match[2]);
    const words = [command, ...substitutions].flatMap(splitShellCommand).flat();
    const cleanWord = (word) =>
      word.replace(/^[<>`$(]+/, "").replace(/[)`]+$/, "");
    const readsFiles =
      command.includes("<") ||
      words.some((word) =>
        readers.has(
          path
            .basename(cleanWord(word))
            .toLowerCase()
            .replace(/\.exe$/, ""),
        ),
      );
    if (
      readsFiles &&
      words.some((word) =>
        /^application-local\.ya?ml$/i.test(
          path.basename(cleanWord(word).replaceAll("\\", "/")),
        ),
      )
    ) {
      return "Local application credentials must not be read. Use documented variable names.";
    }
  }
  if (
    tool === "apply_patch" ||
    ((tool === "Edit" || tool === "Write") && typeof args.command === "string")
  ) {
    paths.push(...patchPaths(args.command));
  } else if (
    /^(Read|Edit|Write|Grep|NotebookEdit)$/.test(tool) &&
    paths.length === 0
  ) {
    throw new Error("Missing file tool path");
  }
  for (const candidate of paths) {
    if (
      resolvedCandidates(candidate, input.cwd).some(
        (entry) =>
          isSensitiveFile(entry) ||
          /^application-local\.ya?ml$/i.test(path.basename(entry)),
      )
    ) {
      return "The target may contain credentials. Use an example or template instead.";
    }
  }
  return null;
}

// Dynamic import is inside the error boundary so a missing policy emits denial.
try {
  const reason = await evaluate(JSON.parse(readFileSync(0, "utf8")));
  if (reason) deny(reason);
} catch {
  deny(
    "The AI SDLC policy could not evaluate this call. Resolve the hook input or configuration before retrying.",
  );
}
