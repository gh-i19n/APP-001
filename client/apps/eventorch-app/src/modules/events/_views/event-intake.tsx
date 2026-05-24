"use client";

import { EventPromptInput } from "./event-prompt-input";

export function EventIntakeView() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4">
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-foreground">
            What are you planning?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Paste your event brief and Eventorch will generate a complete service plan.
          </p>
        </div>
      </div>
      <div className="pb-8">
        <EventPromptInput />
      </div>
    </div>
  );
}
