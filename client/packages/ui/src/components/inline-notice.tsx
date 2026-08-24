"use client";

import { toast } from "sonner";
import * as React from "react";

/**
 * InlineNotice is the compatibility API for the application's shared status
 * toast. Existing feature call sites can keep their semantic tone, title, and
 * description while the message is displayed by the global Toaster instead of
 * occupying page layout.
 */
type InlineNoticeTone = "ok" | "warn" | "risk" | "info" | "neutral";

function getNoticeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(getNoticeText).join(" ");
  }
  if (React.isValidElement(node)) {
    const props = node.props as { readonly children?: React.ReactNode };
    return getNoticeText(props.children);
  }
  return "";
}

function InlineNotice({
  tone = "info",
  title,
  children,
}: React.ComponentProps<"div"> & {
  readonly tone?: InlineNoticeTone;
  readonly icon?: React.ReactNode;
  readonly title?: React.ReactNode;
}) {
  const toastId = React.useId();
  const descriptionRef = React.useRef(children);
  descriptionRef.current = children;
  const titleText = getNoticeText(title).replace(/\s+/g, " ").trim();
  const descriptionText = getNoticeText(children)
    .replace(/\s+/g, " ")
    .trim();
  const noticeKey = `${tone}:${titleText}:${descriptionText}`;

  React.useEffect(() => {
    const message = titleText || descriptionText || "Notification";
    const options = {
      id: toastId,
      description: titleText ? descriptionRef.current : undefined,
    };

    switch (tone) {
      case "ok":
        toast.success(message, options);
        break;
      case "warn":
        toast.warning(message, options);
        break;
      case "risk":
        toast.error(message, options);
        break;
      case "neutral":
      case "info":
      default:
        toast.info(message, options);
        break;
    }
  }, [descriptionText, noticeKey, titleText, toastId, tone]);

  return null;
}

/** Compatibility wrapper for callers that separate notice descriptions. */
function InlineNoticeDescription({
  children,
  ...properties
}: React.ComponentProps<"p">) {
  return <span {...properties}>{children}</span>;
}

export {
  InlineNotice,
  InlineNoticeDescription,
  type InlineNoticeTone,
};
