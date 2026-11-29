/**
 * Assertions for story `play` functions. Stories run as browser tests in the
 * storybook vitest project (headless Chromium); a thrown error fails the
 * story. Plain throws, so packages/ui needs no test-library dependency.
 */
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** Poll until `condition` holds (React commits, exit animations), or fail with `message`. */
export async function until(condition: () => boolean, message: string, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) throw new Error(message);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
