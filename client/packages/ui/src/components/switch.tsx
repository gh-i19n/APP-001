"use client";

import { cn } from "../lib/utils";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import * as React from "react";

function Switch({
  className,
  ...properties
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer data-[state=checked]:bg-primary data-[state=unchecked]:bg-border " +
          "focus-visible:border-ring focus-visible:ring-ring/50 dark:data-[state=unchecked]:bg-input/80 " +
          "inline-flex w-10 shrink-0 items-center rounded-full border border-transparent p-0.5 " +
          "transition-[background-color,border-color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        `data-[state=checked]:bg-primary-hover data-[state=checked]:border-primary`,
        className,
      )}
      {...properties}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "bg-background dark:data-[state=unchecked]:bg-foreground data-[state=checked]:bg-primary " +
            "dark:data-[state=checked]:bg-primary-foreground pointer-events-none block " +
            "size-4 rounded-full ring-0 transition-transform data-[state=checked]:translate-x-[calc(100%+1.5px)] " +
            "data-[state=unchecked]:translate-x-0",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
