"use client";
import type {
  BigIdeaStatus,
  EventBigIdea,
  EventBigIdeaExperiencePrinciple,
} from "@eventorch/api/contracts/corporate-planning";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import {
  DisclosureContent,
  DisclosureGroup,
  DisclosureItem,
  DisclosureTrigger,
} from "@eventorch/ui/components/disclosure-group";
import { ProgressMeter } from "@eventorch/ui/components/progress-meter";
import {
  createContext,
  useContext,
  useState,
  type ComponentProps,
  type ComponentType,
} from "react";
type BigIdeaEditorProperties = {
  readonly planId: string;
  readonly bigIdea: EventBigIdea;
};
export type BigIdeaEditors = Partial<
  Record<
    | "summary"
    | "strategicFoundation"
    | "audience"
    | "applicationGuide"
    | "visualDirection",
    ComponentType<BigIdeaEditorProperties>
  >
> & { readonly regeneration?: ComponentType<BigIdeaRegenerationProperties> };
export interface BigIdeaRegenerationProperties {
  readonly planId: string;
  readonly sectionKey: string;
  readonly regenerationDisabled: boolean;
  readonly children: React.ReactNode;
}
const BigIdeaEditorContext = createContext<BigIdeaEditors>({});
function BigIdeaSummaryEditor(properties: BigIdeaEditorProperties) {
  const Editor = useContext(BigIdeaEditorContext).summary;
  return Editor ? <Editor {...properties} /> : null;
}
function BigIdeaStrategicFoundationEditor(properties: BigIdeaEditorProperties) {
  const Editor = useContext(BigIdeaEditorContext).strategicFoundation;
  return Editor ? <Editor {...properties} /> : null;
}
function BigIdeaAudienceEditor(properties: BigIdeaEditorProperties) {
  const Editor = useContext(BigIdeaEditorContext).audience;
  return Editor ? <Editor {...properties} /> : null;
}
function BigIdeaApplicationGuideEditor(properties: BigIdeaEditorProperties) {
  const Editor = useContext(BigIdeaEditorContext).applicationGuide;
  return Editor ? <Editor {...properties} /> : null;
}
function BigIdeaVisualDirectionEditor(properties: BigIdeaEditorProperties) {
  const Editor = useContext(BigIdeaEditorContext).visualDirection;
  return Editor ? <Editor {...properties} /> : null;
}

// ---- shared primitives ----

/** Labels one supporting idea field without competing with its content. */
function SectionLabel({ children }: { readonly children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
      )}
    >
      {children}
    </div>
  );
}

/** Renders narrative strategy copy with the dossier's shared reading style. */
function BodyText({
  children,
  className,
}: {
  readonly children: React.ReactNode;
  readonly className?: string;
}) {
  return (
    <p
      className={cn(
        "text-sm leading-relaxed text-foreground m-0",
        className ?? "",
      )}
    >
      {children}
    </p>
  );
}

/** Presents one label-value pair in a scannable strategy definition list. */
function FieldRow({
  label,
  text,
}: {
  readonly label: string;
  readonly text: string | null | undefined;
}) {
  if (!text) return null;
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-1.5 border-t border-border py-3 first:border-t-0 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4",
      )}
    >
      <span
        className={cn(
          "pt-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
        )}
      >
        {label}
      </span>
      <span className={cn("text-sm leading-relaxed text-foreground-muted")}>
        {text}
      </span>
    </div>
  );
}

/** Converts the Big Idea lifecycle state into quiet semantic status text. */
export function StatusBadge({
  status,
}: {
  readonly status: BigIdeaStatus | null;
}) {
  if (!status) return null;
  const map: Record<
    BigIdeaStatus,
    { label: string; cls: string; icon: AnyIconName }
  > = {
    GENERATED: {
      label: "Generated",
      cls: "text-primary",
      icon: "MagicStar",
    },
    UNDER_REVIEW: {
      label: "Under Review",
      cls: "text-warning",
      icon: "Clock",
    },
    APPROVED: {
      label: "Approved",
      cls: "text-success",
      icon: "TickCircle",
    },
    CHANGES_REQUESTED: {
      label: "Changes Requested",
      cls: "text-warning",
      icon: "Danger",
    },
  };
  const { label, cls, icon } = map[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-semibold",
        cls,
      )}
    >
      <Icon name={icon} size={13} />
      {label}
    </span>
  );
}

// ---- expandable section wrapper ----

/**
 * A toggleable accordion panel used to group one part of the Big Idea (e.g.
 * "Audience", "Visual Direction") under a clickable header. When a
 * `sectionKey` and `planId` are supplied and the section isn't read-only, it
 * also renders a "Regenerate section" action that re-runs the AI generation
 * for just that part of the blueprint, without touching the rest.
 */
function CollapsibleSection({
  title,
  value,
  sectionKey,
  children,
  planId,
  regenerationDisabled = false,
  readOnly = false,
}: {
  readonly title: string;
  readonly value: string;
  readonly sectionKey?: string;
  readonly children: React.ReactNode;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  const RegenerationSection = useContext(BigIdeaEditorContext).regeneration;

  return (
    <DisclosureItem
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-surface",
      )}
      value={value}
    >
      <DisclosureTrigger
        bare
        className={cn(
          "w-full items-center justify-between px-5 py-5 text-left text-sm data-[state=open]:bg-primary-subtle/40 sm:px-6",
          "[&[data-state=open]_[data-section-chevron]]:rotate-90",
        )}
      >
        <span className={cn("text-sm font-medium text-foreground")}>
          {title}
        </span>
        <Icon
          name="ArrowRight2"
          size={14}
          className={cn(
            "text-foreground-muted transition-transform duration-300 ease-in-out",
          )}
          data-section-chevron=""
        />
      </DisclosureTrigger>

      <DisclosureContent className={cn("px-5 pb-6 pt-2 sm:px-6")}>
        {sectionKey && planId && !readOnly && RegenerationSection ? (
          <RegenerationSection
            planId={planId}
            sectionKey={sectionKey}
            regenerationDisabled={regenerationDisabled}
          >
            {children}
          </RegenerationSection>
        ) : (
          children
        )}
      </DisclosureContent>
    </DisclosureItem>
  );
}

// ---- executive summary ----

/**
 * Gives the creative proposition one dominant north-star surface, with its
 * business objective, theme, message, rationale, and optional edit controls.
 */
function ExecutiveSummaryCard({
  bigIdea,
  planId,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly readOnly?: boolean;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl bg-surface border border-border",
      )}
    >
      {/* The dark north-star field gives the proposition one unmistakable focal point. */}
      <div
        className={cn(
          "bg-inverse-surface px-5 pb-7 pt-6 text-inverse-foreground sm:px-8 sm:pb-9 sm:pt-8",
        )}
      >
        <div
          className={cn(
            "mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3",
          )}
        >
          <div className={cn("text-xs font-medium text-inverse-muted")}>
            Business Objective
          </div>
          <div className={cn("flex flex-wrap items-center gap-2")}>
            <StatusBadge status={bigIdea.status} />
            {bigIdea.version != null && (
              <span className={cn("text-xs text-inverse-muted")}>
                v{bigIdea.version}
              </span>
            )}
          </div>
        </div>
        <p
          className={cn(
            "m-0 max-w-3xl text-sm leading-relaxed text-inverse-muted",
          )}
        >
          {bigIdea.businessObjective}
        </p>

        {bigIdea.singleMindedProposition && (
          <div className={cn("mt-4 mb-1")}>
            <div
              className={cn("text-xs font-medium text-inverse-muted mb-1.5")}
            >
              Strategic Proposition
            </div>
            <p
              className={cn(
                "text-sm leading-normal text-inverse-muted/80 italic m-0",
              )}
            >
              {bigIdea.singleMindedProposition}
            </p>
          </div>
        )}

        <div
          className={cn(
            "mb-2 mt-8 text-xs font-semibold uppercase tracking-widest text-inverse-muted",
          )}
        >
          Creative proposition
        </div>
        {/* The creative proposition is the panel's serif display headline.
            Kept one step down the scale (2xl → 3xl) so it still reads as the
            hero line without a long proposition dominating the whole panel. */}
        <p
          className={cn(
            "m-0 max-w-4xl text-balance font-serif text-2xl leading-tight text-inverse-foreground sm:text-3xl",
          )}
        >
          {bigIdea.bigIdea}
        </p>
      </div>

      {/* Theme / tagline / rationale */}
      <div className={cn("bg-surface px-5 py-6 sm:px-8 sm:py-8")}>
        <div
          className={cn(
            "grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-8",
          )}
        >
          <div className={cn("min-w-0")}>
            <SectionLabel>Theme</SectionLabel>
            <div
              className={cn(
                "wrap-break-word text-xl font-medium leading-tight tracking-tight text-foreground sm:text-2xl",
              )}
            >
              {bigIdea.theme}
            </div>
            <div className={cn("text-xs text-primary mt-1 font-medium italic")}>
              {bigIdea.tagline}
            </div>
            {bigIdea.keyMessage && (
              <div
                className={cn(
                  "mt-3 max-w-xl text-xs leading-normal text-foreground-muted md:max-w-60",
                )}
              >
                {bigIdea.keyMessage}
              </div>
            )}
          </div>
          <div className={cn("rounded-xl bg-surface-subtle p-4 md:p-5")}>
            <SectionLabel>Rationale</SectionLabel>
            <BodyText>{bigIdea.rationale}</BodyText>
          </div>
        </div>
      </div>
      {planId && !readOnly ? (
        <div className={cn("px-5 pb-6 sm:px-8 sm:pb-8")}>
          <BigIdeaSummaryEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </section>
  );
}

// ---- strategic foundation ----

/** Connects the creative proposition back to its business and audience logic. */
function StrategicFoundationSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  const hasContent =
    bigIdea.businessContext ||
    bigIdea.strategicPriority ||
    bigIdea.strategicTension ||
    bigIdea.audienceInsight;

  if (!hasContent) return null;

  return (
    <CollapsibleSection
      title="Strategic Foundation"
      value="strategic-foundation"
      sectionKey="strategic-foundation"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn("mt-1")}>
        <FieldRow label="Business Context" text={bigIdea.businessContext} />
        <FieldRow label="Strategic Priority" text={bigIdea.strategicPriority} />
        <FieldRow label="Strategic Tension" text={bigIdea.strategicTension} />
        <FieldRow label="Audience Insight" text={bigIdea.audienceInsight} />
        {bigIdea.organizationalRelevance && (
          <FieldRow
            label="Org Relevance"
            text={bigIdea.organizationalRelevance}
          />
        )}
        {bigIdea.distinctiveness && (
          <FieldRow label="Distinctiveness" text={bigIdea.distinctiveness} />
        )}
      </div>
      {planId && !readOnly ? (
        <div className={cn("mt-5")}>
          <BigIdeaStrategicFoundationEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- audience section ----

/** Shows the audience and the intended think-feel-do transformation. */
function AudienceSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  const hasAudience =
    bigIdea.primaryAudience ||
    bigIdea.currentAudienceState ||
    bigIdea.desiredAudienceState;
  const hasTransformation = bigIdea.audienceTransformation != null;

  if (!hasAudience && !hasTransformation) return null;

  const t = bigIdea.audienceTransformation;

  return (
    <CollapsibleSection
      title="Audience"
      value="audience"
      sectionKey="audience"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn("mt-1")}>
        <FieldRow label="Primary Audience" text={bigIdea.primaryAudience} />
        <FieldRow label="Current State" text={bigIdea.currentAudienceState} />
        <FieldRow label="Desired State" text={bigIdea.desiredAudienceState} />
      </div>
      {t && (
        <div className={cn("mt-4")}>
          <SectionLabel>Audience Transformation</SectionLabel>
          <div
            className={cn("overflow-hidden rounded-lg border border-border")}
          >
            <div
              className={cn(
                "hidden grid-cols-3 bg-surface-subtle px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted sm:grid",
              )}
            >
              <span>Dimension</span>
              <span>Before</span>
              <span>After</span>
            </div>
            {[
              { dim: "Think", before: t.thinkBefore, after: t.thinkAfter },
              { dim: "Feel", before: t.feelBefore, after: t.feelAfter },
              { dim: "Do", before: t.doBefore, after: t.doAfter },
            ]
              .filter((r) => r.before || r.after)
              .map((row) => (
                <div
                  key={row.dim}
                  className={cn(
                    "grid grid-cols-1 gap-2 border-t border-border px-3 py-3 text-sm leading-relaxed sm:grid-cols-3 sm:gap-3 sm:px-4",
                  )}
                >
                  <span
                    className={cn(
                      "pt-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
                    )}
                  >
                    {row.dim}
                  </span>
                  <span className={cn("text-foreground-muted")}>
                    <span
                      className={cn(
                        "mb-0.5 block text-xs font-medium text-foreground-muted sm:hidden",
                      )}
                    >
                      Before
                    </span>
                    {row.before ?? "—"}
                  </span>
                  <span className={cn("text-foreground")}>
                    <span
                      className={cn(
                        "mb-0.5 block text-xs font-medium text-foreground-muted sm:hidden",
                      )}
                    >
                      After
                    </span>
                    {row.after ?? "—"}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
      {planId && !readOnly ? (
        <div className={cn("mt-5")}>
          <BigIdeaAudienceEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- experience principles ----

/** Renders one experience principle as a compact, reusable planning card. */
function PrincipleCard({
  principle,
}: {
  readonly principle: EventBigIdeaExperiencePrinciple;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-lg border border-border p-4",
      )}
    >
      <div className={cn("text-sm font-semibold text-foreground")}>
        {principle.title}
      </div>
      {principle.description ? (
        <p className={cn("m-0 text-sm leading-relaxed text-foreground-muted")}>
          {principle.description}
        </p>
      ) : null}
      {principle.planningImplication ? (
        <div className={cn("mt-1 flex items-start gap-1.5")}>
          <Icon
            className={cn("mt-0.5 shrink-0 text-primary")}
            name="ChevronRight"
            size={11}
          />
          <span className={cn("text-xs text-primary")}>
            {principle.planningImplication}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Lists the repeatable principles that translate strategy into event choices. */
function ExperiencePrinciplesSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  if (!bigIdea.experiencePrinciples?.length) return null;

  return (
    <CollapsibleSection
      title="Experience Principles"
      value="experience-principles"
      sectionKey="experience-principles"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn("mt-2 grid gap-2.5")}>
        {bigIdea.experiencePrinciples.map((p) => (
          <PrincipleCard key={p.title} principle={p} />
        ))}
      </div>
    </CollapsibleSection>
  );
}

// ---- application guide ----

type ApplicationCategory = {
  readonly label: string;
  readonly key: keyof NonNullable<EventBigIdea["applicationGuide"]>;
};

const APP_CATEGORIES: readonly ApplicationCategory[] = [
  { label: "Pre-event Communication", key: "preEventCommunication" },
  { label: "Arrival Moment", key: "arrivalMoment" },
  { label: "Opening Keynote", key: "openingKeynote" },
  { label: "Leadership Content", key: "leadershipContent" },
  { label: "Agenda Flow", key: "agenda" },
  { label: "Workshops", key: "workshops" },
  { label: "Networking", key: "networking" },
  { label: "Client Commitment", key: "clientCommitment" },
  { label: "Awards", key: "awards" },
  { label: "Visual Design", key: "visualDesign" },
  { label: "Closing Moment", key: "closingMoment" },
  { label: "Post-event Activation", key: "postEvent" },
];

/** Shows where the idea should appear across the full event journey. */
function ApplicationGuideSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  const guide = bigIdea.applicationGuide;
  if (!guide) return null;

  const populated = APP_CATEGORIES.filter((c) => guide[c.key] != null);
  if (!populated.length) return null;

  return (
    <CollapsibleSection
      title="Application Guide"
      value="application-guide"
      sectionKey="application-guide"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn("mt-1")}>
        {populated.map((c) => (
          <FieldRow key={c.key} label={c.label} text={guide[c.key] as string} />
        ))}
      </div>
      {planId && !readOnly ? (
        <div className={cn("mt-5")}>
          <BigIdeaApplicationGuideEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- visual direction ----

/** Renders short direction terms as compact editorial tags. */
function TagList({
  items,
  className,
}: {
  readonly items: readonly string[];
  readonly className?: string;
}) {
  if (!items?.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {items.map((item) => (
        <span
          className={cn(
            "inline-flex items-center rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-light text-foreground",
          )}
          key={item}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

/** Marks one explicit creative guardrail the delivery team should avoid. */
function AvoidTag({ text }: { readonly text: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-danger/8 px-2 py-0.5 text-xs font-light text-danger",
      )}
    >
      <Icon name="CloseCircle" size={10} />
      {text}
    </span>
  );
}

/** Presents verbal, spatial, brand, and visual direction for execution teams. */
function VisualDirectionSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  const vd = bigIdea.visualDirection;
  if (!vd) return null;

  return (
    <CollapsibleSection
      title="Visual & Verbal Direction"
      value="visual-direction"
      sectionKey="visual-direction"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn("mt-1")}>
        <FieldRow label="Tone of Voice" text={vd.toneOfVoice} />
        <FieldRow label="Stage Direction" text={vd.stageDirection} />
        <FieldRow label="Brand Guardrails" text={vd.brandGuardrails} />
        {vd.keyWords?.length > 0 && (
          <div className={cn("border-t border-border py-3 first:border-t-0")}>
            <span
              className={cn(
                "mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
              )}
            >
              Key Words
            </span>
            <TagList items={vd.keyWords} />
          </div>
        )}
        {vd.visualMetaphors?.length > 0 && (
          <div className={cn("border-t border-border py-3")}>
            <span
              className={cn(
                "mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
              )}
            >
              Visual Metaphors
            </span>
            <TagList items={vd.visualMetaphors} />
          </div>
        )}
        {vd.thingsToAvoid?.length > 0 && (
          <div className={cn("border-t border-border py-3")}>
            <span
              className={cn(
                "mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
              )}
            >
              Things to Avoid
            </span>
            <div className={cn("flex flex-wrap gap-1.5")}>
              {vd.thingsToAvoid.map((item) => (
                <AvoidTag key={item} text={item} />
              ))}
            </div>
          </div>
        )}
      </div>
      {planId && !readOnly ? (
        <div className={cn("mt-5")}>
          <BigIdeaVisualDirectionEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- ai metadata ----

/** Keeps AI confidence and caveats available as secondary provenance. */
function AiMetadataSection({ bigIdea }: { readonly bigIdea: EventBigIdea }) {
  const meta = bigIdea.aiMetadata;
  if (!meta) return null;

  const hasContent =
    meta.confidenceScore != null ||
    meta.assumptions?.length ||
    meta.warnings?.length ||
    meta.missingInputs?.length;

  if (!hasContent) return null;

  return (
    <CollapsibleSection title="AI Metadata" value="ai-metadata">
      <div className={cn("mt-1")}>
        {meta.confidenceScore != null && (
          <div className={cn("border-t border-border py-3 first:border-t-0")}>
            <div className={cn("flex items-center justify-between mb-1.5")}>
              <span
                className={cn(
                  "text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
                )}
              >
                Confidence
              </span>
              <span className={cn("text-xs font-medium text-foreground")}>
                {meta.confidenceScore}%
              </span>
            </div>
            <ProgressMeter
              label={`AI confidence ${meta.confidenceScore}%`}
              showLabel={false}
              className="space-y-0"
              trackClassName={cn("h-1.5 bg-surface-hover")}
              indicatorClassName={cn("bg-primary")}
              value={meta.confidenceScore}
            />
          </div>
        )}
        {meta.assumptions?.length > 0 && (
          <div className={cn("border-t border-border py-3")}>
            <span
              className={cn(
                "mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
              )}
            >
              Assumptions
            </span>
            <ul className={cn("space-y-1")}>
              {meta.assumptions.map((a) => (
                <li
                  key={a}
                  className={cn(
                    "flex gap-2 text-xs text-foreground-muted leading-normal",
                  )}
                >
                  <span className={cn("text-primary mt-0.5 shrink-0")}>·</span>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.warnings?.length > 0 && (
          <div className={cn("border-t border-border py-3")}>
            <span
              className={cn(
                "mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-warning",
              )}
            >
              Warnings
            </span>
            <ul className={cn("space-y-1")}>
              {meta.warnings.map((w) => (
                <li
                  key={w}
                  className={cn(
                    "flex gap-2 text-xs leading-normal text-warning",
                  )}
                >
                  <Icon
                    name="Danger"
                    size={13}
                    className={cn("shrink-0 mt-0.5")}
                  />
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.missingInputs?.length > 0 && (
          <div className={cn("border-t border-border py-3")}>
            <span
              className={cn(
                "mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted",
              )}
            >
              Missing Inputs
            </span>
            <ul className={cn("space-y-1")}>
              {meta.missingInputs.map((m) => (
                <li
                  key={m}
                  className={cn(
                    "flex gap-2 text-xs text-foreground-muted leading-normal",
                  )}
                >
                  <Icon
                    name="Warning2"
                    size={13}
                    className={cn("text-foreground-muted shrink-0 mt-0.5")}
                  />
                  {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

// ---- main blueprint card ----

function BigIdeaDocumentBody({
  bigIdea,
  planId,
  readOnly = false,
  onRegenerate,
  isRegenerating,
  onExport,
  isExporting,
  className,
  actions,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly readOnly?: boolean;
  readonly onRegenerate?: () => void;
  readonly isRegenerating?: boolean;
  readonly onExport?: (format: "pdf" | "docx") => void;
  readonly isExporting?: boolean;
  readonly className?: string;
  /**
   * Actions rendered in the card's own header bar. They belong to the document
   * rather than the page, so anchoring them here keeps them attached to what
   * they act on instead of floating in the gap between cards.
   */
  readonly actions?: React.ReactNode;
}) {
  const regenerationDisabled = readOnly;
  const [openSection, setOpenSection] = useState("strategic-foundation");

  return (
    <div className={cn("mt-4 sm:mt-5", className)}>
      {/*
        The action bar is a sibling of the strategy surfaces, so client review
        remains visible without crowding the proposition or its evidence.
      */}
      {actions ? <div className={cn("mb-4")}>{actions}</div> : null}
      <div className={cn("space-y-3")}>
        <ExecutiveSummaryCard
          bigIdea={bigIdea}
          planId={planId}
          readOnly={readOnly}
        />
        <DisclosureGroup
          className={cn("space-y-3")}
          collapsible
          label="Big Idea sections"
          onValueChange={setOpenSection}
          type="single"
          value={openSection}
        >
          <StrategicFoundationSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <AudienceSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <ExperiencePrinciplesSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <ApplicationGuideSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <VisualDirectionSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <AiMetadataSection bigIdea={bigIdea} />
        </DisclosureGroup>
        {onRegenerate || onExport ? (
          <div
            className={cn(
              "flex flex-col gap-2 rounded-xl bg-surface p-4 border border-border sm:flex-row sm:items-center",
            )}
          >
            {onRegenerate && !readOnly ? (
              <ActionButton
                type="button"
                variant="ghost"
                isDisabled={!planId || isRegenerating}
                onClick={onRegenerate}
                className={cn(
                  "min-h-10 w-full rounded-md text-xs font-medium text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:w-auto",
                )}
              >
                {isRegenerating ? (
                  <span
                    className={cn(
                      "inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin",
                    )}
                  />
                ) : (
                  <Icon name="Refresh" size={12} />
                )}
                {isRegenerating ? "Regenerating…" : "Regenerate"}
              </ActionButton>
            ) : null}
            {onExport ? (
              <>
                <div className={cn("hidden flex-1 sm:block")} />
                <ActionButton
                  type="button"
                  variant="ghost"
                  isDisabled={isExporting}
                  onClick={() => onExport("pdf")}
                  className={cn(
                    "min-h-10 w-full rounded-md text-xs font-medium text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:w-auto",
                  )}
                >
                  {isExporting ? (
                    <span
                      className={cn(
                        "inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin",
                      )}
                    />
                  ) : (
                    <Icon name="DocumentDownload" size={12} />
                  )}
                  Export PDF
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="ghost"
                  isDisabled={isExporting}
                  onClick={() => onExport("docx")}
                  className={cn(
                    "min-h-10 w-full rounded-md text-xs font-medium text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:w-auto",
                  )}
                  icon={<Icon name="DocumentText" size={12} />}
                  isLeftIconVisible
                >
                  Export DOCX
                </ActionButton>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
export function BigIdeaBlueprintCard({
  editors,
  ...properties
}: ComponentProps<typeof BigIdeaDocumentBody> & {
  readonly editors?: BigIdeaEditors;
}) {
  return (
    <BigIdeaEditorContext.Provider value={editors ?? {}}>
      <BigIdeaDocumentBody
        {...properties}
        readOnly={Boolean(properties.readOnly || !editors)}
      />
    </BigIdeaEditorContext.Provider>
  );
}
