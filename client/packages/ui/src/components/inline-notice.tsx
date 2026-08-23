import { cn } from '../lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

/**
 * InlineNotice — the app's standard inline status notice.
 *
 * This is the soft, rounded status strip used throughout the product to tell the
 * planner or client the state of something in place: a brief confirmed, changes
 * requested by a client, questions still needing an owner, or a source trail.
 *
 * It is deliberately NOT the shadcn `Alert` component. `Alert` is a boxed
 * dialog-level message; `InlineNotice` is a lighter inline status surface that
 * keeps the page layout calm while still signalling tone clearly.
 *
 * Tones map onto the design tokens' notice families (ok / warn / risk / info),
 * so a tone change here propagates everywhere instead of being re-typed inline.
 */
const inlineNoticeVariants = cva(
  'rounded-lg border px-4 py-3 ring-1 ring-inset ring-border/60',
  {
    variants: {
      tone: {
        ok: 'border-success/20 bg-success-subtle/60',
        warn: 'border-warning/25 bg-warning-subtle/60',
        risk: 'border-danger/25 bg-danger-subtle/60',
        info: 'border-primary/25 bg-primary-subtle/60',
        neutral: 'border-border bg-surface-subtle',
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  }
);

/** Title colour has to track the tone, so it lives in its own variant map. */
const inlineNoticeTitleVariants = cva(
  'flex items-center gap-2 text-sm font-medium tracking-tight',
  {
    variants: {
      tone: {
        ok: 'text-success',
        warn: 'text-warning',
        risk: 'text-danger',
        info: 'text-primary',
        neutral: 'text-foreground',
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  }
);

type InlineNoticeTone = NonNullable<
  VariantProps<typeof inlineNoticeVariants>['tone']
>;

/**
 * The notice container. Pass `icon` and `title` for the standard heading row,
 * and any supporting copy as children — a plain string renders as the muted
 * description, richer content (lists, per-recipient blocks) renders as-is.
 */
function InlineNotice({
  className,
  tone = 'info',
  icon,
  title,
  children,
  ...properties
}: React.ComponentProps<'div'> &
  VariantProps<typeof inlineNoticeVariants> & {
    readonly icon?: React.ReactNode;
    readonly title?: React.ReactNode;
  }) {
  return (
    <div
      data-slot="inline-notice"
      data-tone={tone}
      role="status"
      className={cn(inlineNoticeVariants({ tone }), className)}
      {...properties}
    >
      {title ? (
        <div className={cn(inlineNoticeTitleVariants({ tone }))}>
          {icon}
          {title}
        </div>
      ) : null}
      {typeof children === 'string' ? (
        <InlineNoticeDescription className={title ? 'mt-1' : undefined}>
          {children}
        </InlineNoticeDescription>
      ) : (
        children
      )}
    </div>
  );
}

/** Muted supporting copy under the notice title. */
function InlineNoticeDescription({
  className,
  ...properties
}: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="inline-notice-description"
      className={cn('m-0 text-sm leading-relaxed', className)}
      {...properties}
    />
  );
}

export { InlineNotice, InlineNoticeDescription, type InlineNoticeTone };
