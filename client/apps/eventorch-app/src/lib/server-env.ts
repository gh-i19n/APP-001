export function requiredServerEnv(name: string, value: string | undefined) {
  if (value == null || value.trim() === "") {
    throw new Error(`Missing required server environment variable: ${name}`);
  }
  return value.trim();
}
