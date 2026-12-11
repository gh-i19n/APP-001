// Checks only changed supported files with the installed workspace formatter.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const supported = /\.(?:[cm]?js|jsx|ts|tsx|json|css|md|ya?ml)$/i;

/** Reads NUL-delimited Git paths so spaces and punctuation stay literal. */
function pathsFromGit(args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
}

try {
  const base = process.argv[2];
  if (base && !/^[a-f0-9]{40,64}$/i.test(base))
    throw new Error("Expected a full base commit SHA");
  const files = base
    ? pathsFromGit([
        "diff",
        "--name-only",
        "-z",
        "--diff-filter=ACMR",
        `${base}...HEAD`,
        "--",
      ])
    : [
        ...pathsFromGit([
          "diff",
          "HEAD",
          "--name-only",
          "-z",
          "--diff-filter=ACMR",
          "--",
        ]),
        ...pathsFromGit(["ls-files", "--others", "--exclude-standard", "-z"]),
      ];
  const selected = [...new Set(files)].filter((file) => {
    const absolute = path.resolve(root, file);
    return (
      !file.startsWith("scripts/ai-sdlc/vendor/") &&
      supported.test(file) &&
      absolute.startsWith(root + path.sep) &&
      existsSync(absolute) &&
      lstatSync(absolute).isFile() &&
      !lstatSync(absolute).isSymbolicLink() &&
      realpathSync(absolute).startsWith(root + path.sep) &&
      !/(^|\/)(?:\.env[^/]*|application-local\.ya?ml|node_modules|deprecated)(\/|$)/i.test(
        file,
      ) &&
      !/(^|\/)(?:pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lock(?:b)?)(?:$)/i.test(
        file,
      )
    );
  });
  if (selected.length === 0) {
    console.log("No changed supported files need formatting checks.");
  } else {
    const formatter = path.join(
      root,
      "client/node_modules/prettier/bin/prettier.cjs",
    );
    if (!existsSync(formatter))
      throw new Error("Install frontend dependencies before checking format");
    // Absolute paths prevent filenames beginning with '-' becoming options.
    const result = spawnSync(
      process.execPath,
      [
        formatter,
        "--check",
        "--ignore-unknown",
        ...selected.map((file) => path.join(root, file)),
      ],
      {
        cwd: root,
        stdio: "inherit",
        timeout: 120000,
      },
    );
    process.exitCode = result.status ?? 1;
  }
} catch (error) {
  console.error(`Changed-file formatting could not run: ${error.message}`);
  process.exitCode = 1;
}
