// Checks recorded prerequisites; it does not authenticate a person or authorize release.
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
} from "node:fs";
import path from "node:path";
import { readCommandLineOptions } from "../command-line-options.mjs";

const prerequisites = {
  design: ["intent"],
  plan: ["intent", "spec"],
  build: ["intent", "spec", "plan"],
};

/**
 * Reads a change record only if it is a regular file, not a symbolic link.
 * The file is opened once (refusing to follow a link where the platform
 * supports O_NOFOLLOW) and then checked and read through that same handle, so
 * nothing can swap the file between the check and the read.
 */
function readRegularFile(file, notRegularMessage) {
  let descriptor;
  try {
    descriptor = openSync(
      file,
      constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0),
    );
  } catch (error) {
    if (error.code === "ELOOP") throw new Error(notRegularMessage);
    throw error;
  }
  try {
    if (!fstatSync(descriptor).isFile()) throw new Error(notRegularMessage);
    return readFileSync(descriptor, "utf8");
  } finally {
    closeSync(descriptor);
  }
}

/** Accepts explicit recorded evidence, without treating assistant verdicts as approvals. */
function acceptedRecord(directory, name) {
  const text = readRegularFile(
    path.join(directory, `${name}.md`),
    `${name}.md must be a regular change record`,
  );
  const statuses = [...text.matchAll(/^Status:\s*(\w+)\b/gm)].map((match) =>
    match[1].toLowerCase(),
  );
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  if (frontmatter) {
    const status = frontmatter.match(/^status:\s*(\w+)\s*$/im)?.[1];
    if (status) statuses.push(status.toLowerCase());
  }
  if (!statuses.length || statuses.some((status) => status !== "accepted")) {
    throw new Error(`${name}.md is not accepted`);
  }
  const acceptance =
    text.match(/^## Acceptance\s*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] ??
    "";
  const actor = acceptance.match(/^Accepted by:\s*(.+)$/m)?.[1]?.trim();
  const date = acceptance.match(
    /^Accepted on:\s*(\d{4}-\d{2}-\d{2})\s*$/m,
  )?.[1];
  const evidence = acceptance.match(/^Evidence:\s*(.+)$/m)?.[1]?.trim();
  if (
    !actor ||
    /\b(ai|assistant|automated|bot|codex|claude|agent|model|verifier|security-reviewer)\b/i.test(
      actor,
    ) ||
    !date ||
    !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) ||
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date ||
    !evidence ||
    [actor, evidence].some((value) =>
      /<|>|\b(todo|pending|placeholder|draft)\b/i.test(value),
    )
  ) {
    throw new Error(
      `${name}.md needs named human acceptance, a valid date and evidence`,
    );
  }
}

try {
  const options = readCommandLineOptions(process.argv.slice(2));
  if (
    typeof options.record !== "string" ||
    !Object.hasOwn(prerequisites, options.stage)
  ) {
    throw new Error(
      "Use --record <change-directory> --stage design|plan|build",
    );
  }
  for (const name of prerequisites[options.stage])
    acceptedRecord(path.resolve(options.record), name);
  console.log(
    `Recorded prerequisites satisfied for ${options.stage}. Human provenance still requires review; this is not release approval.`,
  );
} catch (error) {
  // Report missing artifact names, not their contents or an arbitrary OS error path.
  console.error(
    error.code === "ENOENT"
      ? "A required change record is missing."
      : error.message,
  );
  process.exitCode = 1;
}
