import { contrastRatio } from '../../../../core/testing/contrast';
import { compositeOver } from '../testing/composite';
import { ContrastTarget, buildContrastTargets } from './contrast-targets';

export interface ContrastResult extends ContrastTarget {
  /** `null` when this browser cannot read one of the colours. */
  readonly ratio: number | null;
  readonly passes: boolean;
}

/**
 * Measures every target against computed colours. Translucent colours are flattened first: the
 * page background over the browser canvas, an overlay over its base, the text over its background.
 */
export function measureContrast(
  colors: Readonly<Record<string, string>>,
  canvas: string,
): ContrastResult[] {
  return buildContrastTargets().map((target) => {
    let ratio: number | null = null;
    try {
      const page = compositeOver(colors['--ck-color-bg'], canvas);
      const base = target.over ? compositeOver(colors[target.over], page) : page;
      const background = compositeOver(colors[target.background], base);
      ratio = contrastRatio(compositeOver(colors[target.foreground], background), background);
    } catch {
      // Reported as not measured.
    }
    return { ...target, ratio, passes: ratio !== null && ratio >= target.minimum };
  });
}
