/** Match numeric-input semantics: empty clears, and non-finite values never reach Payload. */
export function parseSemanticNumber(text: string): number | null | undefined {
  if (text === '') return null;
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}
