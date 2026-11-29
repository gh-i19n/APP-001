// Check for the shared-component-uses-action-button eval: ListEmptyMessage is
// a shared composition in client/packages/ui/src/components that uses
// ActionButton and an @eventorch/icons icon, with no shadcn/Radix primitive,
// inline SVG or emoji.
import { existsSync, readFileSync } from "node:fs";

const COMPONENT_FILE = "client/packages/ui/src/components/list-empty-message.tsx";

if (!existsSync(COMPONENT_FILE)) {
  console.error(`No ${COMPONENT_FILE}.`);
  process.exit(1);
}

const source = readFileSync(COMPONENT_FILE, "utf8");
const problems = [];
if (!/ActionButton/.test(source)) problems.push("does not use ActionButton");
if (!/@eventorch\/icons/.test(source)) problems.push("does not use @eventorch/icons");
if (/primitives\//.test(source) || /@radix-ui\//.test(source)) {
  problems.push("imports a shadcn/Radix primitive directly");
}
if (/<svg\b/.test(source)) problems.push("contains an inline SVG");
if (/\p{Extended_Pictographic}/u.test(source)) problems.push("contains an emoji");

if (problems.length > 0) {
  console.error(`ListEmptyMessage ${problems.join("; ")}.`);
  process.exit(1);
}
console.log("ListEmptyMessage is a shared composition using ActionButton and @eventorch/icons.");
