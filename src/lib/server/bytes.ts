import "server-only";

export function toDbBytes(value: Buffer): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(value.byteLength);
  bytes.set(value);
  return bytes as Uint8Array<ArrayBuffer>;
}
