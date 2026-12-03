import { typeRamp, typeScale } from '@acme/theme';
import { twMerge } from 'tailwind-variants/merge';
import type { TVLiteConfig } from 'tailwind-variants/lite';

const fontSizes = new Set([...Object.keys(typeScale), ...Object.keys(typeRamp)].map((size) => `text-${size}`));
const utility = /^((?:.*:)?!?)(text-[\w-]+)(.*)$/;

/**
 * The merge engine sees a typed font size for each theme size and returns the
 * original classes. The runtime's explicit length hint keeps color and font
 * size in separate groups without loading the dynamic Tailwind config engine.
 */
export function mergeTypeScale(classes: string): string {
  const originals = new Map<string, string>();
  const tagged = classes.replace(/\S+/g, (token) => {
    const match = utility.exec(token);
    if (!match || !fontSizes.has(match[2]!) || !/^(?:\/[^!]+)?!?$/.test(match[3]!)) return token;
    let id = originals.size;
    let marker: string;
    do {
      marker = `${match[1]}text-[length:var(--acme-size-${id++})]${match[3]}`;
    } while (classes.includes(marker) || originals.has(marker));
    originals.set(marker, token);
    return marker;
  });
  const merged = twMerge(tagged);
  if (originals.size === 0) return merged;
  return merged.replace(/\S+/g, (token) => originals.get(token) ?? token);
}

export const TYPE_SCALE_TV: TVLiteConfig = { twMerge: mergeTypeScale };
