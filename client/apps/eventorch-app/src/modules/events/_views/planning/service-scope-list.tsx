"use client";

interface ServiceScopeListProperties {
  readonly title: string;
  readonly values: readonly string[];
}

export function ServiceScopeList({
  title,
  values,
}: ServiceScopeListProperties) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-muted-foreground">
        {title}
      </p>
      {values.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          {values.map((value) => (
            <li key={value}>{value}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">None recorded</p>
      )}
    </div>
  );
}
