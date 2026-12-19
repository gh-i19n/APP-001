// Local Codex guardrails for sensitive files and repository actions. These
// checks are intentionally small and are not a shell sandbox or security boundary.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

const PROTECTED_BRANCHES = new Set(["main", "dev", "staging"]);
const PATH_FIELDS =
  /^(file_path|notebook_path|path|paths|file|filename|filePath|directory)$/;
const READERS = new Set([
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
  "cp",
  "mv",
  "install",
  "rsync",
  "scp",
  "sftp",
  "tee",
  "dd",
  "tar",
  "zip",
  "7z",
  "gzip",
  "gunzip",
  "bzip2",
  "xz",
  "curl",
  "wget",
  "gh",
]);
const SHELL_COMMANDS = new Set([
  "sh",
  "bash",
  "dash",
  "zsh",
  "ksh",
  "mksh",
  "fish",
]);
const KEY_EXTENSIONS = /\.(pem|key|p12|pfx|keystore|jks)$/i;
const ENV_TEMPLATE = /^\.env\.(example|sample|template)$/i;
const KEY_NAMES = new Set(["id_rsa", "id_dsa", "id_ecdsa", "id_ed25519"]);
const CREDENTIAL_NAMES = new Set([".netrc", ".pgpass", ".git-credentials"]);

function normalisePath(value) {
  return String(value ?? "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replaceAll("\\", "/");
}

function sensitivePath(value) {
  const file = path.posix.basename(normalisePath(value));
  if (!file) return false;
  if (/^\.env(?:\..+)?$/i.test(file)) return !ENV_TEMPLATE.test(file);
  return (
    KEY_EXTENSIONS.test(file) ||
    KEY_NAMES.has(file.toLowerCase()) ||
    CREDENTIAL_NAMES.has(file.toLowerCase()) ||
    file.toLowerCase() === "application-local.yml" ||
    file.toLowerCase() === "application-local.yaml" ||
    /(^|\/)\.aws\/credentials$/i.test(normalisePath(value))
  );
}

function collectPaths(value, result = []) {
  if (!value || typeof value !== "object") return result;
  for (const [key, child] of Object.entries(value)) {
    if (PATH_FIELDS.test(key)) {
      for (const candidate of Array.isArray(child) ? child : [child]) {
        if (typeof candidate === "string") result.push(candidate);
      }
    }
    if (child && typeof child === "object") collectPaths(child, result);
  }
  return result;
}

function resolvedPaths(candidate, cwd) {
  const absolute = path.resolve(cwd, candidate);
  let ancestor = absolute;
  const suffix = [];
  while (!existsSync(ancestor) && path.dirname(ancestor) !== ancestor) {
    suffix.unshift(path.basename(ancestor));
    ancestor = path.dirname(ancestor);
  }
  return [candidate, absolute, path.join(realpathSync(ancestor), ...suffix)];
}

function isMultiplyLinkedFile(candidate, cwd) {
  try {
    // stat follows symlinks so an innocuous alias cannot hide a hard-linked
    // credential file behind one or more symlink hops.
    const details = statSync(path.resolve(cwd, candidate));
    return details.isFile() && details.nlink > 1;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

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
  if (!paths.length) throw new Error("Patch has no targets");
  return paths;
}

// Split shell operators while retaining quoted words. Command substitutions
// are also inspected separately because they execute inside double quotes.
function shellSegments(command) {
  const segments = [];
  let words = [];
  let word = "";
  let quote = "";
  const finishWord = () => {
    if (word) words.push(word);
    word = "";
  };
  const finishSegment = () => {
    finishWord();
    if (words.length) segments.push(words);
    words = [];
  };
  for (let i = 0; i < command.length; i += 1) {
    const char = command[i];
    if (char === "\\" && quote !== "'") {
      word += command[++i] ?? "";
      continue;
    }
    if (quote) {
      if (char === quote) quote = "";
      else word += char;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (char === ";" || char === "\n" || char === "|" || char === "&") {
      finishSegment();
      continue;
    }
    if (/\s/.test(char)) {
      finishWord();
      continue;
    }
    word += char;
  }
  finishSegment();
  const substitutions = [...command.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)].map(
    (match) => match[1] ?? match[2],
  );
  if (substitutions.length)
    return [...segments, ...substitutions.flatMap(shellSegments)];
  return segments;
}

function cleanWord(value) {
  return value.replace(/^[<>`$(@]+/, "").replace(/[)`]+$/, "");
}

function hasShellExpansion(command) {
  return /\$\(|`|\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|\$['"]|[<>]\s*\(|\{[^{}]*,[^{}]*\}|\{[^{}]*\.\.[^{}]*\}/.test(
    command,
  );
}

function hasPathnameExpansion(command) {
  // Conservatively reject unescaped glob metacharacters. The hook cannot know
  // which names the shell will expand to at execution time.
  return /(?<!\\)[*?\[\]]/.test(command);
}

function commandName(words) {
  const executable =
    words.find((word) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(word)) ?? "";
  return path
    .basename(executable)
    .toLowerCase()
    .replace(/\.exe$/, "");
}

function containsCurlCommand(words) {
  return words.some(
    (word) =>
      path
        .basename(cleanWord(word))
        .toLowerCase()
        .replace(/\.exe$/, "") === "curl",
  );
}

function normaliseCurlFileOperand(value) {
  let candidate = value;
  if (/^-[dFT].+/i.test(candidate)) candidate = candidate.slice(2);
  return candidate.replace(/^[^@]*@/, "").replace(/;.*$/, "");
}

function gitSubcommand(words) {
  if (commandName(words) !== "git") return null;
  let index =
    words.findIndex(
      (word) =>
        path
          .basename(word)
          .toLowerCase()
          .replace(/\.exe$/, "") === "git",
    ) + 1;
  while (index < words.length && words[index].startsWith("-")) {
    if (["-C", "-c", "--git-dir", "--work-tree"].includes(words[index]))
      index += 1;
    index += 1;
  }
  return index < words.length
    ? { name: words[index], args: words.slice(index + 1) }
    : null;
}

function gitAliasInvocation(words, cwd) {
  const gitIndex = words.findIndex(
    (word) =>
      path
        .basename(word)
        .toLowerCase()
        .replace(/\.exe$/, "") === "git",
  );
  if (gitIndex < 0) return false;

  // Git's command-line config and environment overrides can define an alias
  // for this invocation, so do not try to infer the effective command.
  if (
    words.some(
      (word) =>
        /^GIT_CONFIG_[A-Z0-9_]+=/.test(word) ||
        /^-calias\./i.test(word) ||
        /^--config-env=alias\./i.test(word),
    )
  ) {
    return true;
  }
  for (let i = gitIndex + 1; i < words.length; i += 1) {
    if (words[i] === "-c" && /^alias\./i.test(words[i + 1] ?? "")) return true;
    if (words[i] === "--config-env" && /^alias\./i.test(words[i + 1] ?? ""))
      return true;
  }

  const invocation = gitSubcommand(words);
  if (!invocation) return false;
  try {
    execFileSync("git", ["config", "--get", `alias.${invocation.name}`], {
      cwd,
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return true;
  } catch (error) {
    // Exit status 1 means there is no configured alias. Any other config
    // failure is ambiguous, so fail closed.
    return error.status !== 1;
  }
}

function isEvalCommand(words) {
  let index = 0;
  while (["builtin", "command", "exec"].includes(words[index])) index += 1;
  return (
    path
      .basename(cleanWord(words[index] ?? ""))
      .toLowerCase()
      .replace(/\.exe$/, "") === "eval"
  );
}

function isDelegatedShellCommand(words) {
  const shellIndex = words.findIndex((word) =>
    SHELL_COMMANDS.has(
      path
        .basename(cleanWord(word))
        .toLowerCase()
        .replace(/\.exe$/, ""),
    ),
  );
  if (shellIndex < 0) return false;
  return words
    .slice(shellIndex + 1)
    .some((word) => word === "--command" || /^-[^-]*c/.test(word));
}

function pushProblem(args, currentBranch) {
  const route =
    "Publish feature changes through the repository owner's reviewed pull request.";
  if (args.includes("--no-verify"))
    return "--no-verify skips repository checks. Fix the reported check instead.";
  if (
    args.some(
      (arg) =>
        arg === "--force" ||
        arg === "-f" ||
        (/^-[a-z]*f[a-z]*$/i.test(arg) && arg !== "-u"),
    )
  ) {
    return "A plain force push can overwrite other work. Use --force-with-lease only on your feature branch.";
  }
  if (args.includes("--all") || args.includes("--mirror")) return route;
  const positional = [];
  let repositorySpecified = false;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--repo" || arg === "--repository") {
      repositorySpecified = true;
      i += 1;
      continue;
    }
    if (arg.startsWith("--repo=") || arg.startsWith("--repository=")) {
      repositorySpecified = true;
      continue;
    }
    if (["-o", "--push-option", "--receive-pack", "--exec"].includes(arg)) {
      i += 1;
      continue;
    }
    if (!arg.startsWith("-")) positional.push(arg);
  }
  const refs = repositorySpecified ? positional : positional.slice(1);
  if (!refs.length)
    return "Pushes must name explicit refspecs so configured defaults cannot publish protected branches.";
  if (refs.some((ref) => /[*?\[\]]/.test(ref))) return route;
  if (refs.some((ref) => ref.startsWith("+")))
    return "A force refspec is blocked. Use --force-with-lease only on your feature branch.";
  const deleting = args.includes("--delete") || args.includes("-d");
  const destinations = refs.length
    ? refs.map((ref) => {
        const branch = deleting ? ref : (ref.split(":").at(-1) ?? ref);
        const clean = branch.replace(/^refs\/heads\//, "");
        return !clean || clean === "HEAD" ? currentBranch : clean;
      })
    : [currentBranch];
  if (destinations.some((branch) => PROTECTED_BRANCHES.has(branch)))
    return route;
  return null;
}

function ghPrSubcommand(words) {
  const executableIndex = words.findIndex(
    (word) =>
      path
        .basename(cleanWord(word))
        .toLowerCase()
        .replace(/\.exe$/, "") === "gh",
  );
  if (executableIndex < 0) return null;
  const optionsWithValues = new Set([
    "-R",
    "--repo",
    "--hostname",
    "--config",
    "--jq",
    "--json",
    "--template",
  ]);
  const nextCommandWord = (start) => {
    for (let i = start; i < words.length; i += 1) {
      const word = words[i];
      if (!word.startsWith("-")) return { index: i, value: word };
      if (optionsWithValues.has(word)) i += 1;
    }
    return null;
  };
  const group = nextCommandWord(executableIndex + 1);
  if (group?.value !== "pr") return null;
  return nextCommandWord(group.index + 1)?.value ?? null;
}

function shellProblem(command, cwd, currentBranch) {
  const segments = shellSegments(command);
  if (segments.some(isEvalCommand))
    return "Shell eval is blocked because it can hide protected actions and sensitive file reads.";
  if (segments.some(isDelegatedShellCommand))
    return "Nested shell commands are blocked because they can hide protected actions and sensitive file reads.";
  if (segments.some((words) => gitAliasInvocation(words, cwd)))
    return "Git aliases and per-command Git configuration are blocked because they can hide protected actions.";
  if (
    (hasShellExpansion(command) || hasPathnameExpansion(command)) &&
    /\b(git|gh|push|merge)\b|--force|--no-verify/i.test(command)
  ) {
    return "Shell expansion can hide a protected Git or GitHub action. Use literal command words so the repository policy can check them.";
  }
  const hasReader =
    /</.test(command) ||
    segments.some((words) =>
      words.some((word) =>
        READERS.has(
          path
            .basename(cleanWord(word))
            .toLowerCase()
            .replace(/\.exe$/, ""),
        ),
      ),
    );
  if (
    hasReader &&
    (hasShellExpansion(command) || hasPathnameExpansion(command))
  )
    return "Shell expansion is blocked in file-reading commands so sensitive paths stay visible.";
  if (hasReader) {
    for (const words of segments) {
      const executable = commandName(words);
      const candidate = words
        .map(cleanWord)
        .map((word) => {
          const candidate = cleanWord(
            word.replace(/^(?:if|of)=/i, "").replace(/^[^=]+=/, ""),
          );
          if (executable !== "curl" && !containsCurlCommand(words))
            return candidate;
          return normaliseCurlFileOperand(candidate);
        })
        .find(
          (word) =>
            !word.startsWith("-") &&
            (resolvedPaths(word, cwd).some(sensitivePath) ||
              isMultiplyLinkedFile(word, cwd)),
        );
      if (candidate)
        return "This path may contain credentials or a private key. Use a safe example file instead.";
    }
  }
  for (const words of segments) {
    const name = commandName(words);
    const git = gitSubcommand(words);
    if (
      git?.name === "commit" &&
      git.args.some(
        (arg) => arg === "--no-verify" || /^-[a-z]*n[a-z]*$/i.test(arg),
      )
    ) {
      return "--no-verify skips repository checks. Fix the reported check instead.";
    }
    if (git?.name === "push") {
      const reason = pushProblem(git.args, currentBranch);
      if (reason) return reason;
    }
    if (name === "gh" && ghPrSubcommand(words) === "merge")
      return "PR merges are reserved for the repository owner.";
    if (
      name !== "git" &&
      name !== "gh" &&
      !["echo", "printf", "write-output", "write-host"].includes(name) &&
      /\b(vercel\b.*\s--prod(uction)?\b|vercel\s+promote\b|deploy\b.*\bprod(uction)?\b|(railway|render|fly|flyctl)\b.*\b(prod|production)\b)/i.test(
        words.join(" "),
      )
    ) {
      return "Production deployments require the owner-managed release process.";
    }
  }
  return null;
}

function evaluate(input) {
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
  const { tool_name: tool, tool_input: args, cwd } = input;
  if (/merge_pull_request|enable_auto_merge|mergePullRequest/i.test(tool))
    return "PR merges are reserved for the repository owner.";
  if (
    /push_files|create_or_update_file|create_commit|update_ref/i.test(tool) &&
    PROTECTED_BRANCHES.has(
      String(args.branch ?? args.ref ?? "").replace(/^refs\/heads\//, ""),
    )
  ) {
    return "Protected branches change through reviewed pull requests.";
  }
  if (tool === "write_stdin" && args.chars && args.chars !== "\u0003")
    return "Interactive shell input is not inspected. Use a noninteractive command instead.";
  if (tool === "Bash" || tool === "exec_command") {
    const command = args.command ?? args.cmd;
    if (typeof command !== "string" || !command.trim())
      throw new Error("Missing shell command");
    const workingDirectory =
      typeof args.workdir === "string" ? args.workdir : cwd;
    const currentBranch = execFileSync("git", ["branch", "--show-current"], {
      cwd: workingDirectory,
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const reason = shellProblem(command, workingDirectory, currentBranch);
    if (reason) return reason;
  }
  const paths = collectPaths(args);
  if (
    tool === "apply_patch" ||
    ((tool === "Edit" || tool === "Write") && typeof args.command === "string")
  )
    paths.push(...patchPaths(args.command));
  else if (/^(Read|Edit|Write|Grep|NotebookEdit)$/.test(tool) && !paths.length)
    throw new Error("Missing file tool path");
  for (const candidate of paths) {
    if (
      resolvedPaths(candidate, cwd).some(sensitivePath) ||
      isMultiplyLinkedFile(candidate, cwd)
    )
      return "This path may contain credentials or a private key. Use a safe example file instead.";
  }
  return null;
}

function deny(reason) {
  process.stdout.write(
    `${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } })}\n`,
  );
  process.stderr.write(`${reason}\n`);
  process.exitCode = 2;
}

try {
  const result = evaluate(JSON.parse(readFileSync(0, "utf8")));
  if (result) deny(result);
} catch {
  deny(
    "The AI SDLC policy could not evaluate this call. Check the hook input and configuration before retrying.",
  );
}
