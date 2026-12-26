import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { CkButton } from '@ckui/core/button';
import { CK_FIELD_IMPORTS } from '@ckui/core/field';
import { CkSlider } from '@ckui/core/slider';
import { CkStepper } from '@ckui/core/stepper';
import { SHARED_TOKENS, isValidValue } from '../theme-draft';
import { keepTyped } from '../typed-entry';

export interface ShapeValue {
  readonly text: string;
  readonly pixels: number;
  /** Pixels in one rem, for the controls that edit in rem. */
  readonly rootPixels: number;
  readonly changed: boolean;
}

const FONT = '--ck-font-sans';

/** Radii, focus ring size and font: the tokens both themes share. */
@Component({
  selector: 'docs-shape-controls',
  imports: [CkSlider, CkStepper, CkButton, CK_FIELD_IMPORTS],
  styleUrl: './shape-controls.css',
  templateUrl: './shape-controls.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShapeControls {
  readonly values = input.required<Readonly<Record<string, ShapeValue>>>();
  readonly revision = input.required<number>();

  readonly valueChange = output<{ token: string; value: string }>();
  readonly resetToken = output<string>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly radii = SHARED_TOKENS.filter(({ token }) => token.includes('radius'));
  protected readonly ring = [
    { token: '--ck-focus-ring-width', name: 'Focus ring width', min: 1 },
    { token: '--ck-focus-ring-offset', name: 'Focus ring offset', min: 0 },
  ];
  protected readonly fontToken = FONT;

  private readonly font = computed(() => this.values()[FONT].text);
  protected readonly typedFont = linkedSignal({
    source: () => ({ value: this.font(), context: this.revision() }),
    computation: keepTyped,
  });
  protected readonly fontInvalid = computed(() => !isValidValue('font', this.typedFont()));

  protected rem(token: string): number {
    const { pixels, rootPixels } = this.values()[token];
    return pixels / rootPixels;
  }

  protected setLength(token: string, value: number | null, unit: 'rem' | 'px'): void {
    if (value !== null) {
      this.valueChange.emit({ token, value: `${value}${unit}` });
    }
  }

  protected typeFont(entry: string): void {
    this.typedFont.set(entry);
    if (!this.fontInvalid()) {
      this.valueChange.emit({ token: FONT, value: entry.trim() });
    }
  }

  protected reset(token: string): void {
    // The button leaves the page with the change it undoes.
    this.element
      .querySelector<HTMLElement>(`[data-token="${token}"] :is([role="slider"], input)`)
      ?.focus();
    this.resetToken.emit(token);
  }
}
