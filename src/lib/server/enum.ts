import "server-only";

export function parseEnumValue<T extends string>(value: string | null, values: readonly T[]): T | undefined {
  if (!value) {
    return undefined;
  }

  return values.includes(value as T) ? (value as T) : undefined;
}
