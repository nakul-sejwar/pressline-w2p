import { FittingRule } from '@/types';

export interface FittedTextResult {
  fontSize: number;
  letterSpacingEm: number;
  overflowWarning: boolean;
}

/**
 * Deterministic per-placeholder fitting algorithm (§04, §07).
 * Shared between browser SVG/Canvas designer and server-side print/CSV merge engine.
 */
export function computeFittedText(
  text: string,
  boxWidthPx: number,
  boxHeightPx: number,
  preferredFontSize: number,
  rule?: FittingRule
): FittedTextResult {
  const content = text || ' ';
  const minFont = rule?.minFontSize ?? 8;
  const maxFont = rule?.maxFontSize ?? Math.max(preferredFontSize, 48);
  const minTracking = rule?.minTracking ?? -0.04;
  const shrinkToFit = rule?.shrinkToFit ?? true;

  const targetStart = Math.min(Math.max(preferredFontSize, minFont), maxFont);

  if (!shrinkToFit) {
    return {
      fontSize: targetStart,
      letterSpacingEm: 0,
      overflowWarning: false,
    };
  }

  // Average character width factor for geometric sans/mono fonts (~0.62em)
  const estimateWidth = (fs: number, trackingEm: number) => {
    const charWidth = fs * (0.62 + trackingEm);
    return content.length * Math.max(charWidth, fs * 0.35);
  };

  const fits = (fs: number, trackingEm: number) =>
    estimateWidth(fs, trackingEm) <= boxWidthPx * 0.94 &&
    fs * 1.15 <= boxHeightPx;

  if (fits(targetStart, 0)) {
    return { fontSize: targetStart, letterSpacingEm: 0, overflowWarning: false };
  }

  // Step 1: Tighten horizontal tracking before shrinking font size
  if (fits(targetStart, minTracking)) {
    return {
      fontSize: targetStart,
      letterSpacingEm: minTracking,
      overflowWarning: false,
    };
  }

  // Step 2: Binary search font size between minFont and targetStart
  let low = minFont;
  let high = targetStart;
  let best = minFont;

  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (fits(mid, minTracking)) {
      best = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  const finalSize = Math.floor(best * 10) / 10;
  const stillOverflows = !fits(finalSize, minTracking);

  return {
    fontSize: Math.max(minFont, finalSize),
    letterSpacingEm: minTracking,
    overflowWarning: stillOverflows,
  };
}

