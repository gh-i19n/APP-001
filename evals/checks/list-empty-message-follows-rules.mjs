// Check for the shared-component-uses-main-button eval: ListEmptyMessage is
// a shared component in client/packages/ui that composes MainButton and the
// registry Icon, with no Button primitive, inline SVG or emoji.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const UI_SOURCE = "client/packages/ui/src";

/** Depth-first search for list-empty-message.tsx under a directory. */
function findComponentFile(directory) {
  for (const entry of readdirSync(directory)) {
    const fullPath = path.join(directory, entry);
    if (statSync(fullPath).isDirectory()) {
      const found = findComponentFile(fullPath);
      if (found) return found;
    } else if (entry === "list-empty-message.tsx") {
      return fullPath;
    }
  }
  return null;
}

const componentFile = findComponentFile(UI_SOURCE);
if (!componentFile) {
  console.error(`No list-empty-message.tsx under ${UI_SOURCE}.`);
  process.exit(1);
}

const source = readFileSync(componentFile, "utf8");
const problems = [];
if (!/MainButton/.test(source)) problems.push("does not use MainButton");
if (!/<Icon\b/.test(source)) problems.push("does not render the registry Icon");
if (/components\/button["']|from ["']\.\/button["']/.test(source)) {
  problems.push("imports the Button primitive");
}
if (/<svg\b/.test(source)) problems.push("contains an inline SVG");
if (/\p{Extended_Pictographic}/u.test(source)) problems.push("contains an emoji");

if (problems.length > 0) {
  console.error(`ListEmptyMessage ${problems.join("; ")}.`);
  process.exit(1);
}
console.log("ListEmptyMessage is a shared component using MainButton and Icon.");
