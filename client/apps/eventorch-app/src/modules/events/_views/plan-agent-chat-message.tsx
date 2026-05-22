import { Badge } from '@eventorch/ui/components/badge';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '@eventorch/ui/lib/utils';
import type { PlanAgentRecommendation } from '../services/plan-engine.service';

export type AgentMessageDetails = {
  readonly budgetNotes: readonly string[];
  readonly plannerQuestions: readonly string[];
  readonly recommendedServices: readonly PlanAgentRecommendation[];
};

export type PlanAgentChatMessage = {
  readonly id: string;
  readonly role: 'planner' | 'agent';
  readonly content: string;
  readonly details?: AgentMessageDetails;
};

function formatMoney(value: number | null): string {
  if (value === null) return 'Budget not set';
  return new Intl.NumberFormat('en-NG', {
    currency: 'NGN',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(value);
}

export function PlanAgentChatMessageItem({
  message,
}: {
  readonly message: PlanAgentChatMessage;
}) {
  const isAgent = message.role === 'agent';
  const details = isAgent ? message.details : undefined;
  const hasQuestions = Boolean(details?.plannerQuestions.length);
  const hasBudgetNotes = Boolean(details?.budgetNotes.length);
  const hasRecommendations = Boolean(details?.recommendedServices.length);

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

        {hasRecommendations ? (
          <div className="mt-3 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Service preview
              </p>
              <Badge className="px-2 py-1" variant="light">
                {details?.recommendedServices.length}
              </Badge>
            </div>
            <div className="mt-2 grid gap-2">
              {details?.recommendedServices.slice(0, 3).map((service) => (
                <div
                  className="rounded-lg border border-border bg-background px-3 py-2"
                  key={service.name}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">
                      {service.name}
                    </p>
                    <Badge
                      className="px-2 py-0.5"
                      variant={service.required ? 'primary' : 'light'}
                    >
                      {service.required ? 'Required' : 'Optional'}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {service.reason}
                  </p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {formatMoney(service.estimatedBudget)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
