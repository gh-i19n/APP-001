'use client';

import { useEffect, useState } from 'react';
import { useLogout } from '@/modules/auth/hooks/use-logout';
import { useSession } from '@/lib/session';
import { httpClient } from '@/lib/http/http-adapter';
import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Progress } from '@eventorch/ui/components/progress';
import { ThemeSwitcher } from '@eventorch/ui/components/theme-switcher';

interface EventSummary {
  id: string;
  name: string;
  status: string;
  eventType: string;
  startDate: string;
  totalTasks: number;
  completedTasks: number;
}

interface EventListResponse {
  content: EventSummary[];
}

export default function EventsPage() {
  const { data: session } = useSession();
  const logout = useLogout();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await httpClient.get<EventListResponse>(
          '/api/v1/events'
        );
        setEvents(response?.data?.content ?? []);
      } catch {
        setErrorMessage('Unable to load events.');
      } finally {
        setIsLoading(false);
      }
    };

    if (session) {
      void fetchEvents();
    }
  }, [session]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <h1 className="text-xl font-bold">Event Orchestrator</h1>
          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <Button onClick={logout} variant="ghost" size="sm">
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Events</h2>
          <Button type="button" variant="primary">
            + New Event
          </Button>
        </div>
        {errorMessage ? (
          <div className="rounded-md border border-danger bg-danger/10 p-4 text-sm text-danger-foreground">
            {errorMessage}
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-12">
            <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-border py-12 text-center">
            <p className="text-muted-foreground">No events yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first event to get started
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <a
                key={event.id}
                href={`/events/${event.id}`}
                className="rounded-lg border border-border bg-card p-4 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="primary">{event.status}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {event.eventType}
                  </span>
                </div>
                <h3 className="mt-2 font-semibold text-card-foreground">
                  {event.name}
                </h3>
                {event.totalTasks > 0 && (
                  <div className="mt-3">
                    <Progress
                      value={(event.completedTasks / event.totalTasks) * 100}
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {event.completedTasks}/{event.totalTasks} tasks
                    </p>
                  </div>
                )}
              </a>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
