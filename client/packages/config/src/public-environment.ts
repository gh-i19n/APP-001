export function requiredPublicEnv(name: string, value: string | undefined) {
  if (value == null || value.trim() === "") {
    throw new Error(`Missing required public environment variable: ${name}`);
  }
  return value.trim();
}
