import type { ReactNode } from "react";
import { cn } from "../lib/utils";

/**
 * FormSection — the standard labelled section inside a long form.
 *
 * Several forms open with a flat wall of fields (the create-event form has
 * fourteen). The fix for that is grouping: a quiet section title with an
 * optional one-line description, then the fields that belong to it. Before
 * this component existed the pattern was hand-rolled inside one dialog
 * (BuilderSection) and nowhere else could reuse it.
 *
 * This is the props-based single-component form (the "Style A" API the
 * codebase requires): a caller configures one `<FormSection title
 * description divider>{fields}</FormSection>` instead of re-assembling the
 * heading block at every call site.
 *
 * The heading level is a prop because the same section appears under
 * different document headings: page forms (h1 → sections are h2) and dialogs
 * (DialogTitle is h2 → sections are h3). Using the wrong level would skip a
 * heading in the accessibility tree.
 */
interface FormSectionProperties {
  /** The section title, e.g. "Essentials". */
  title: string;
  /** Optional one-line description under the title. */
  description?: string;
  /** The fields (or any content) belonging to this section. */
  children: ReactNode;
  /** Heading level: `2` on a page, `3` inside a dialog. Defaults to `2`. */
  headingLevel?: 2 | 3;
  /** Render a top hairline above the section. Defaults to `true`; pass `false` for the first section of a form. */
  divider?: boolean;
  className?: string;
}

/** Renders a labelled form section from props. */
export function FormSection({
  title,
  description,
  children,
  headingLevel = 2,
  divider = true,
  className,
}: FormSectionProperties) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      className={cn(divider && "border-t border-border pt-4", className)}
    >
      <div className="space-y-1">
        <Heading className="text-sm font-semibold text-foreground">
          {title}
        </Heading>
        {description ? (
          <p className="text-xs text-foreground-muted">{description}</p>
        ) : null}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
