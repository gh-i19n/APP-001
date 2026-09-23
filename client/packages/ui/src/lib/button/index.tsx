"use client";

import { LucideLoader, LucidePlus } from "lucide-react";
import Link from "next/link";
import {
  cloneElement,
  forwardRef,
  MouseEventHandler,
  ReactElement,
  ReactNode,
  useState,
} from "react";
import { cn } from "../utils";
import { Button } from "../../components/button";

type Variant =
  | "default"
  | "primary"
  | "primaryOutline"
  | "destructive"
  | "destructiveOutline"
  | "subtle"
  | "loading"
  | "outline"
  | "secondary"
  | "ghost"
  | "link"
  | "accentOutline";
type Size = "default" | "sm" | "lg" | "xl" | "2xl" | "link" | "icon" | "circle";

interface ButtonProperties extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  type?: "submit" | "button" | "reset";
  /** Specifies the button style variant */
  variant?: Variant;
  /** Specifies the size of the button */
  size?: Size;
  /** Icon to be displayed inside the button */
  icon?: ReactNode | ReactElement;
  /** Text or elements to be displayed inside the button */
  children?: ReactNode;
  /** Indicates if the button is in a loading state */
  isLoading?: boolean;
  /** Indicates if the button is icon only */
  isIconOnly?: boolean;
  /** Indicates if the left icon is visible */
  isLeftIconVisible?: boolean;
  /** Indicates if the right icon is visible */
  isRightIconVisible?: boolean;
  /** Disables the button if true */
  isDisabled?: boolean;
  /** Accessibility label for the button */
  ariaLabel?: string;
  /** Href to link button to a URL or route */
  href?: string;
  /** Class for custom styling */
  className?: string;
  /** Click event handler for the button */
  onClick?: MouseEventHandler<HTMLButtonElement>;

  isExternal?: boolean | false;
}

/**
 * CustomButton component to render a button with various styles and states.
 *
 * @returns {JSX.Element} The rendered button component.
 */
const MainButton = forwardRef<HTMLButtonElement, ButtonProperties>(
  (
    {
      type = "button",
      variant,
      size = "default",
      children,
      isLoading = false,
      isLeftIconVisible = false,
      isRightIconVisible = false,
      icon,
      isDisabled = false,
      isIconOnly = false,
      ariaLabel,
      href,
      className,
      onClick,
      isExternal,
      ...properties
    },
    reference,
  ) => {
    const [, setIsPressed] = useState(false);

    const modifiedIcon = icon ? (
      cloneElement(
        icon as ReactElement,
        {
          className: "size-4",
          "data-testid": "icon",
        } as React.HTMLAttributes<HTMLElement>,
      )
    ) : (
      <LucidePlus className="h-4 w-4" data-testid="icon" />
    );

    const buttonContent = (
      <>
        {isLeftIconVisible && !isLoading && modifiedIcon}
        {isLoading && (
          <LucideLoader
            className="h-4 w-4 animate-spin"
            data-testid="loading-spinner"
          />
        )}
        {isIconOnly && !isLoading && modifiedIcon}
        {!isIconOnly && children}
        {!isIconOnly && !children && isLoading && "Loading"}
        {isRightIconVisible && !isLoading && modifiedIcon}
      </>
    );

    const buttonClasses = cn(
      "rounded-md",
      isDisabled && "pointer-events-none opacity-60",
      className,
    );

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!isDisabled) {
        setIsPressed(true);
        setTimeout(() => setIsPressed(false), 200);
      }
      onClick?.(event);
    };

    /** Preserves link semantics while honoring the button API's disabled state. */
    const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (isDisabled) {
        event.preventDefault();
        return;
      }

      onClick?.(event as unknown as React.MouseEvent<HTMLButtonElement>);
    };

    if (href) {
      const isAbsolute = /^https?:\/\//.test(href);
      const external = isAbsolute || isExternal;

      if (external) {
        const resolvedHref = isAbsolute
          ? href
          : `${process.env.NEXT_PUBLIC_DASHBOARD_URL ?? (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000")}${href}`;

        return (
          <Button
            asChild
            variant={variant}
            size={size}
            className={buttonClasses}
          >
            <a
              href={isDisabled ? undefined : resolvedHref}
              target={isDisabled ? undefined : "_blank"}
              rel={isDisabled ? undefined : "noopener noreferrer"}
              aria-disabled={isDisabled || undefined}
              aria-label={ariaLabel}
              onClick={handleLinkClick}
              tabIndex={isDisabled ? -1 : undefined}
            >
              {buttonContent}
            </a>
          </Button>
        );
      }

      return (
        <Button asChild variant={variant} size={size} className={buttonClasses}>
          <Link
            href={isDisabled ? "#" : href}
            aria-disabled={isDisabled || undefined}
            aria-label={ariaLabel}
            onClick={handleLinkClick}
            tabIndex={isDisabled ? -1 : undefined}
          >
            {buttonContent}
          </Link>
        </Button>
      );
    }

    return (
      <Button
        type={type}
        variant={variant}
        size={size}
        disabled={isDisabled}
        aria-label={ariaLabel}
        className={buttonClasses}
        onClick={handleClick}
        ref={reference}
        {...properties}
      >
        {buttonContent}
      </Button>
    );
  },
);
MainButton.displayName = "MainButton"; // This is useful for debugging in React DevTools

export { MainButton };
