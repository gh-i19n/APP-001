const REGISTER_PARAMETERS = [
  "view",
  "q",
  "phase",
  "package",
  "coordinator",
  "action",
] as const;
/** Retain only collection parameters: return context never becomes a redirect URL. */
export function registerQuery(parameters: URLSearchParams): string {
  const query = new URLSearchParams();
  for (const key of REGISTER_PARAMETERS) {
    const value = parameters.get(key);
    if (value) query.set(key, value);
  }
  return query.toString();
}
export function serviceWorkspaceHref(
  eventId: string,
  serviceId: string,
  parameters: URLSearchParams,
): string {
  const query = registerQuery(parameters);
  const path = `/events/${encodeURIComponent(eventId)}/coordination/services/${encodeURIComponent(serviceId)}`;
  return query ? `${path}?register=${encodeURIComponent(query)}` : path;
}
export function servicesRegisterHref(
  eventId: string,
  context: string | null,
): string {
  const query = registerQuery(new URLSearchParams(context ?? ""));
  const path = `/events/${encodeURIComponent(eventId)}/coordination/services`;
  return query ? `${path}?${query}` : path;
}
