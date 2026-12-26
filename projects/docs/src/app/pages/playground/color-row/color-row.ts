import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { CkButton } from '@ckui/core/button';
import { CK_FIELD_IMPORTS } from '@ckui/core/field';
import { isValidValue } from '../theme-draft';
import { keepTyped } from '../typed-entry';

/** One colour token: a native picker, a text field for any CSS colour and a reset. */
@Component({
  selector: 'docs-color-row',
  imports: [CK_FIELD_IMPORTS, CkButton],
  styleUrl: './color-row.css',
  templateUrl: './color-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorRow {
  readonly name = input.required<string>();
  readonly token = input.required<string>();
  /** The valid value in use. */
  readonly value = input.required<string>();
  readonly hex = input.required<string>();
  readonly changed = input.required<boolean>();
  /** Changes when a typed entry must be dropped: another theme, or a reset. */
  readonly context = input.required<string>();

  readonly valueChange = output<string>();
  readonly resetToken = output<void>();

  private readonly text = viewChild.required<ElementRef<HTMLInputElement>>('text');

  protected readonly typed = linkedSignal({
    source: () => ({ value: this.value(), context: this.context() }),
    computation: keepTyped,
  });

  protected readonly invalid = computed(() => !isValidValue('color', this.typed()));

  protected type(entry: string): void {
    this.typed.set(entry);
    if (!this.invalid()) {
      this.valueChange.emit(entry.trim());
    }
  }

  protected pick(hex: string): void {
    this.typed.set(hex);
    this.valueChange.emit(hex);
  }

  protected reset(): void {
    // The button leaves the page with the change it undoes.
    this.text().nativeElement.focus();
    this.resetToken.emit();
  }
}
