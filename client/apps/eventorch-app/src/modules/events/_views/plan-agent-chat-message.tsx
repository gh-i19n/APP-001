import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '@eventorch/ui/lib/utils';

export type AgentMessageDetails = {
  readonly budgetNotes: readonly string[];
  readonly plannerQuestions: readonly string[];
};

export type PlanAgentChatMessage = {
  readonly id: string;
  readonly role: 'planner' | 'agent';
  readonly content: string;
  readonly details?: AgentMessageDetails;
};

export function PlanAgentChatMessageItem({
  message,
}: {
  readonly message: PlanAgentChatMessage;
}) {
  const isAgent = message.role === 'agent';
  const details = isAgent ? message.details : undefined;
  const hasQuestions = Boolean(details?.plannerQuestions.length);
  const hasBudgetNotes = Boolean(details?.budgetNotes.length);

  return (
    <div className={cn('flex gap-3', !isAgent && 'flex-row-reverse')}>
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
          isAgent
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground',
        )}
      >
        {isAgent ? (
          <Icon name="LucideSparkles" size={14} />
        ) : (
          <Icon name="User" size={14} />
        )}
      </div>

      <div
        className={cn(
          'max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-5',
          isAgent
            ? 'border border-border bg-card text-foreground'
            : 'bg-primary !text-white [&_p]:!text-white',
        )}
      >
        <p className={cn(!isAgent && '!text-white')}>{message.content}</p>

        {hasQuestions ? (
          <div className="mt-3 border-t border-border pt-3">
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Next questions
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {details?.plannerQuestions.map((question) => (
                <span
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground"
                  key={question}
                >
                  {question}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {hasBudgetNotes ? (
          <div className="mt-3 grid gap-2 border-t border-border pt-3">
            {details?.budgetNotes.map((note) => (
              <div
                className="flex gap-2 rounded-lg bg-warning/10 px-3 py-2 text-xs text-muted-foreground"
                key={note}
              >
                <Icon
                  className="mt-0.5 shrink-0 text-warning"
                  name="WalletMoney"
                  size={14}
                />
                <span>{note}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
