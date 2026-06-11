import { Separator } from "@eventorch/ui/components/separator";

interface UnderstandingFieldListProperties {
  readonly value: Record<string, unknown>;
}

function fieldLabel(key: string) {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.some(hasValue);
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some(hasValue);
  }
  return true;
}

function ScalarValue({ value }: { readonly value: unknown }) {
  if (typeof value === "boolean") {
    return <span>{value ? "Yes" : "No"}</span>;
  }
  return <span>{String(value)}</span>;
}

export function UnderstandingFieldList({
  value,
}: UnderstandingFieldListProperties) {
  const entries = Object.entries(value).filter(([, fieldValue]) =>
    hasValue(fieldValue),
  );

  if (entries.length === 0) {
    return <p className="text-sm text-ink-4">Not captured in the brief.</p>;
  }

  return (
    <dl className="space-y-4">
      {entries.map(([key, fieldValue], index) => (
        <div key={key}>
          {index > 0 ? <Separator className="mb-4" /> : null}
          <dt className="mb-1 text-xs font-medium uppercase tracking-widest text-ink-4">
            {fieldLabel(key)}
          </dt>
          <dd className="m-0 text-sm leading-relaxed text-ink">
            {Array.isArray(fieldValue) ? (
              <div className="space-y-2">
                {fieldValue.filter(hasValue).map((item, itemIndex) =>
                  typeof item === "object" && item !== null ? (
                    <div
                      className="rounded-md border border-rule bg-paper-2 p-3"
                      key={`${key}-${itemIndex}`}
                    >
                      <UnderstandingFieldList
                        value={item as Record<string, unknown>}
                      />
                    </div>
                  ) : (
                    <div key={`${key}-${itemIndex}`}>
                      <ScalarValue value={item} />
                    </div>
                  ),
                )}
              </div>
            ) : typeof fieldValue === "object" && fieldValue !== null ? (
              <UnderstandingFieldList
                value={fieldValue as Record<string, unknown>}
              />
            ) : (
              <ScalarValue value={fieldValue} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
