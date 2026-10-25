"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { useState } from "react";
import { cn } from "../lib/utils";
import { Input } from "../primitives/input";

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  wrapperClassName?: string;
};

/** Shared password control with a keyboard-operable visibility toggle. */
export function PasswordInput({
  className,
  wrapperClassName,
  disabled,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={cn("relative", wrapperClassName)}>
      <Input
        {...props}
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={cn("pr-11", className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute inset-y-0 right-1 my-auto size-9"
        disabled={disabled}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
      >
        <Icon name={visible ? "EyeSlash" : "Eye"} size={18} />
      </Button>
    </div>
  );
}
