"use client";

import type * as React from "react";
import { cn } from "../lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../primitives/accordion";

/** Accessible group for expanding related record details. */
export function DisclosureGroup({
  label = "Details",
  className,
  ...properties
}: React.ComponentProps<typeof Accordion> & { readonly label?: string }) {
  return (
    <Accordion
      aria-label={label}
      className={cn("min-w-0", className)}
      {...properties}
    />
  );
}

/** One independently addressable detail section. */
export function DisclosureItem({
  className,
  ...properties
}: React.ComponentProps<typeof AccordionItem>) {
  return <AccordionItem className={cn("min-w-0", className)} {...properties} />;
}

/** Heading control for a detail section, preserving a predictable focus size. */
export function DisclosureTrigger({
  className,
  ...properties
}: React.ComponentProps<typeof AccordionTrigger>) {
  return (
    <AccordionTrigger className={cn("min-h-11", className)} {...properties} />
  );
}

/** Expanded detail content with standard spacing. */
export function DisclosureContent({
  className,
  ...properties
}: React.ComponentProps<typeof AccordionContent>) {
  return (
    <AccordionContent className={cn("min-w-0", className)} {...properties} />
  );
}
