import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { CkButton } from '@ckui/core/button';

export const COPIED = 'CSS copied.';
export const COPY_BLOCKED = 'Copying is blocked here. The CSS is selected: copy it by hand.';

/** The CSS of the draft, with a copy button. */
@Component({
  selector: 'docs-css-export',
  imports: [CkButton],
  styleUrl: './css-export.css',
  templateUrl: './css-export.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CssExport {
  readonly css = input.required<string>();

  private readonly document = inject(DOCUMENT);
  private readonly block = viewChild.required<ElementRef<HTMLElement>>('block');
  private readonly code = viewChild.required<ElementRef<HTMLElement>>('code');

  /** Cleared by the next change: the clipboard no longer holds what is shown. */
  protected readonly message = linkedSignal({ source: () => this.css(), computation: () => '' });

  protected async copy(): Promise<void> {
    this.message.set('');
    try {
      // Throws as well where there is no clipboard (an insecure context).
      await this.document.defaultView!.navigator.clipboard.writeText(this.css());
      this.message.set(COPIED);
    } catch {
      this.block().nativeElement.focus();
      this.document.getSelection()?.selectAllChildren(this.code().nativeElement);
      this.message.set(COPY_BLOCKED);
    }
  }
}
