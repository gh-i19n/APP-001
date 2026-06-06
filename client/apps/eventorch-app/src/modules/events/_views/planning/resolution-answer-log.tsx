export interface ResolutionLogEntry {
  readonly id: string;
  readonly answerJson: Readonly<Record<string, unknown>>;
  readonly resolvedAt: string;
}

export function ResolutionAnswerLog({
  entries,
}: {
  readonly entries: readonly ResolutionLogEntry[];
}) {
  if (entries.length === 0) return null;
  return (
    <section className="rounded-lg border border-rule bg-eo-card p-4">
      <h4 className="m-0 text-[11.5px] font-semibold text-ink">Answer log</h4>
      <div className="mt-3 flex flex-col gap-3">
        {entries.map((entry) => (
          <div key={`${entry.id}-${entry.resolvedAt}`} className="rounded-md bg-paper-2 p-3">
            <div className="flex flex-wrap justify-between gap-2 text-[10px] text-ink-4">
              <span>{entry.id}</span>
              <time dateTime={entry.resolvedAt}>{entry.resolvedAt}</time>
            </div>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[10px] text-ink">
              {JSON.stringify(entry.answerJson, null, 2)}
            </pre>
          </div>
        ))}
      </div>
    </section>
  );
}
