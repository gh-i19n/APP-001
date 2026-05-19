import type { ServiceDisplayTone } from "../services/services.service";

export const serviceDisplayToneVariant: Record<
  ServiceDisplayTone,
  "success" | "warning" | "danger" | "info"
> = {
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
};
