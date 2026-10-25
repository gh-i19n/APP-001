import { cn } from "@eventorch/ui/lib/utils";
import type { ReactNode } from "react";

interface ConflictQuestionProps {
  /**
   * The full, intentionally wordy question sentence, e.g.
   * `The uploaded brief says start date is "2027-09-15", but the current
   * Understanding of the Brief currently says "2027-03-18". Which value
   * should the plan use?`
   */
  readonly text: string;
  /** The incoming value from the uploaded brief (the "new" side). */
  readonly incomingValue?: string | null;
  /** The value already in the Understanding of the Brief (the "old" side). */
  readonly currentValue?: string | null;
  readonly className?: string;
}

/**
 * A conflict question is deliberately verbose so the planner reads it as a
 * sentence, but that same verbosity hides the actual decision: buried in the
 * prose are two similar-looking values ("2027-09-15" vs "2027-03-18") that a
 * pair of quote marks alone does not tell apart. Which is new? Which is being
 * replaced?
 *
 * This component keeps the sentence intact and instead gives the two values a
 * visual identity in place: the value already in the Understanding is shown
 * muted and struck through (the thing being replaced), and the value coming in
 * from the uploaded brief is shown on a tinted accent chip (the change). The
 * reader can now diff old vs new at a glance without leaving the sentence.
 *
 * We match against the raw value strings the AI wrote into the sentence — not
 * a reformatted version — so the highlight lands on the exact characters the
 * reader sees. If a value can't be located (unusual phrasing, no value passed)
 * the plain sentence is shown unchanged: highlighting is an enhancement, never
 * a precondition for reading the question.
 */
export function ConflictQuestion({
  text,
  incomingValue,
  currentValue,
  className,
}: ConflictQuestionProps) {
  const segments = highlightConflictValues(text, {
    incomingValue: incomingValue ?? null,
    currentValue: currentValue ?? null,
  });

  return <span className={cn(className)}>{segments}</span>;
}

/** Which side of the conflict a matched value belongs to. */
type ConflictSide = "incoming" | "current";

/**
 * Splits the sentence into plain-text runs and styled value tokens.
 *
 * It looks for each value both bare and wrapped in the straight/curly quotes
 * the sentence uses, prefers the longest quoted match, and walks the string
 * left to right so overlapping or repeated values are each wrapped once. The
 * result is an array of strings and styled <mark> spans ready to render.
 */
function highlightConflictValues(
  text: string,
  values: { incomingValue: string | null; currentValue: string | null },
): ReactNode[] {
  // Build the set of things to find: each side's value, tried quoted first so
  // the surrounding quotes are absorbed into the highlight rather than left
  // stranded beside the chip.
  const targets: { needle: string; side: ConflictSide }[] = [];
  const addTarget = (value: string | null, side: ConflictSide) => {
    if (!value) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    for (const quoted of quotedVariants(trimmed)) {
      targets.push({ needle: quoted, side });
    }
    targets.push({ needle: trimmed, side });
  };
  // Current first so, when both sides share text, the "old" styling is what a
  // shared prefix falls back to; the incoming chip still wins its own match.
  addTarget(values.currentValue, "current");
  addTarget(values.incomingValue, "incoming");

  if (targets.length === 0) return [text];

  const nodes: ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  // Walk the sentence, at each position taking the longest target that starts
  // there. Longest-first keeps a quoted match ("2027-09-15") from being
  // pre-empted by its own bare form.
  while (cursor < text.length) {
    const match = targets
      .filter((target) => text.startsWith(target.needle, cursor))
      .sort((a, b) => b.needle.length - a.needle.length)[0];

    if (match) {
      nodes.push(
        <ConflictValueToken key={`v-${key++}`} side={match.side}>
          {match.needle}
        </ConflictValueToken>,
      );
      cursor += match.needle.length;
      continue;
    }

    // No token here — accumulate one plain character and keep scanning. We
    // coalesce adjacent plain characters into a single string node below.
    const nextStart = nextMatchIndex(text, targets, cursor + 1);
    nodes.push(text.slice(cursor, nextStart));
    cursor = nextStart;
  }

  return nodes;
}

/** Finds the next index at/after `from` where any target begins, or the end. */
function nextMatchIndex(
  text: string,
  targets: { needle: string }[],
  from: number,
): number {
  let best = text.length;
  for (const { needle } of targets) {
    const index = text.indexOf(needle, from);
    if (index !== -1 && index < best) best = index;
  }
  return best;
}

/** The straight- and curly-quoted forms a value might appear as in the copy. */
function quotedVariants(value: string): string[] {
  return [`"${value}"`, `“${value}”`, `'${value}'`];
}

/**
 * One highlighted value inside the sentence. `incoming` (from the brief) reads
 * as the change — an accent-tinted chip; `current` (the Understanding's
 * existing value) reads as what's being replaced — muted and struck through.
 */
function ConflictValueToken({
  side,
  children,
}: {
  readonly side: ConflictSide;
  readonly children: ReactNode;
}) {
  return (
    <mark
      className={cn(
        "rounded px-1 py-px ",
        side === "incoming"
          ? "bg-success-subtle text-success"
          : "bg-warning-subtle text-warning",
      )}
    >
      {children}
    </mark>
  );
}
