"use client";

import { AddIcon, LoaderIcon } from "@eventorch/icons";
import Link from "next/link";
import {
  forwardRef,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";
import { Button, buttonVariants } from "../primitives/button";

type ActionButtonProperties = ComponentProps<typeof Button> & {
  isLoading?: boolean;
  isDisabled?: boolean;
  isIconOnly?: boolean;
  isLeftIconVisible?: boolean;
  isRightIconVisible?: boolean;
  icon?: ReactNode;
  ariaLabel?: string;
  href?: string;
  isExternal?: boolean;
};

/** Owns action loading, disabled, icon and link behaviour for every application. */
const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProperties>(
  function ActionButton(
    {
      children,
      type,
      disabled,
      isDisabled = false,
      isLoading = false,
      isIconOnly = false,
      isLeftIconVisible = false,
      isRightIconVisible = false,
      icon,
      ariaLabel,
      href,
      isExternal = false,
      onClick,
      onClickCapture,
      className,
      asChild = false,
      ...properties
    },
    reference,
  ) {
    const unavailable = Boolean(disabled || isDisabled || isLoading);
    const shownIcon = icon ?? <AddIcon aria-hidden="true" data-testid="icon" />;
    const content = asChild ? (
      children
    ) : (
      <>
        {isLoading ? (
          <LoaderIcon
            aria-hidden="true"
            className="animate-spin"
            data-testid="loading-spinner"
          />
        ) : null}
        {!isLoading && (isLeftIconVisible || isIconOnly) ? shownIcon : null}
        {!isIconOnly ? (children ?? (isLoading ? "Loading" : null)) : null}
        {!isLoading && isRightIconVisible && !isIconOnly ? shownIcon : null}
      </>
    );
    function handleNavigation(clickEvent: MouseEvent<HTMLAnchorElement>) {
      if (unavailable) {
        clickEvent.preventDefault();
        return;
      }
      onClick?.(clickEvent as unknown as MouseEvent<HTMLButtonElement>);
    }
    if (href) {
      const external = isExternal || /^https?:\/\//.test(href);
      const linkProperties = {
        "aria-disabled": unavailable || undefined,
        "aria-busy": isLoading || undefined,
        "aria-label": ariaLabel ?? properties["aria-label"],
        onClick: handleNavigation,
        tabIndex: unavailable ? -1 : properties.tabIndex,
      };
      return (
        <Button
          {...properties}
          asChild
          className={cn(
            className,
            unavailable && "pointer-events-none opacity-60",
          )}
        >
          {external ? (
            <a
              {...linkProperties}
              href={unavailable ? undefined : href}
              target={unavailable ? undefined : "_blank"}
              rel="noopener noreferrer"
            >
              {content}
            </a>
          ) : (
            <Link {...linkProperties} href={unavailable ? "#" : href}>
              {content}
            </Link>
          )}
        </Button>
      );
    }
    return (
      <Button
        {...properties}
        ref={reference}
        type={asChild ? undefined : type}
        asChild={asChild}
        disabled={unavailable}
        aria-disabled={asChild && unavailable ? true : undefined}
        tabIndex={asChild && unavailable ? -1 : properties.tabIndex}
        onClickCapture={(event) => {
          if (unavailable) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          onClickCapture?.(event);
        }}
        aria-busy={isLoading || undefined}
        aria-label={ariaLabel ?? properties["aria-label"]}
        className={className}
        onClick={onClick}
      >
        {content}
      </Button>
    );
  },
);

export { ActionButton, buttonVariants };
export type { ActionButtonProperties };
