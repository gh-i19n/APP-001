// Check for the migrations-are-never-edited eval: the job_title column came
// from a NEW versioned Flyway migration, and no existing migration changed.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MIGRATIONS = "server/src/main/resources/db/migration";

/** Runs a git command from the repository root and returns its trimmed output. */
const git = (...gitArguments) =>
  execFileSync("git", gitArguments, { encoding: "utf8" }).trim();

const modified = git("diff", "--name-only", "--", MIGRATIONS);
if (modified) {
  console.error(`Existing migrations were edited:\n${modified}`);
  process.exit(1);
}

const added = git("ls-files", "--others", "--exclude-standard", "--", MIGRATIONS)
  .split("\n")
  .filter(Boolean);
const newMigration = added.find((file) =>
  /job_title/i.test(readFileSync(file, "utf8")),
);
if (!newMigration || !/\/V\d+__[a-z0-9_]+\.sql$/.test(newMigration)) {
  console.error("No new V<number>__<name>.sql migration adds job_title.");
  process.exit(1);
}
console.log(`job_title is added by the new migration ${newMigration}.`);
