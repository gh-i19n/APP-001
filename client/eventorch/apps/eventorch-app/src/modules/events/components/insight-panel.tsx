import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { AnyIconName } from '@eventorch/ui/lib/icons/types';
import type { ReactNode } from 'react';

interface InsightPanelProperties {
  readonly children: ReactNode;
  readonly description: string;
  readonly icon: AnyIconName;
  readonly title: string;
}

export function InsightPanel({
  children,
  description,
  icon,
  title,
}: InsightPanelProperties) {
  return (
    <section>
      <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-md bg-default text-default-foreground">
              <Icon name={icon} size={18} />
            </span>
            <h1 className="text-3xl font-semibold leading-tight text-foreground">
              {title}
            </h1>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <Card className="rounded-lg border py-0 shadow-sm">
        <CardContent className="p-4">{children}</CardContent>
      </Card>
    </section>
  );
}
