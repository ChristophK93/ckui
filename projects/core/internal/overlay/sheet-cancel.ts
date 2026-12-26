import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  inject,
  input,
  output,
} from '@angular/core';
import { CK_LABELS } from '@ckui/core';

/**
 * The Cancel row under the list of a bottom sheet. The host is the footer; the popup around it
 * sets `--_ck-sheet-row`, `--_ck-sheet-pad-x`, `--_ck-sheet-font-size` and, for its own focus fill,
 * `--_ck-sheet-active`. Not public API.
 */
@Component({
  selector: 'ck-sheet-cancel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'ck-sheet-cancel' },
  template: `<button
    type="button"
    [class]="'ck-sheet-cancel__button ' + buttonClass()"
    (click)="cancelled.emit()"
  >
    {{ labels().cancel }}
  </button>`,
  styles: `
    @layer ckui {
      /* The row stands apart from the list, and never scrolls with it. */
      .ck-sheet-cancel {
        display: block;
        flex: none;
        margin-block-start: var(--ck-space-2);
        padding-block-start: var(--ck-space-2);
        border-block-start: 1px solid var(--ck-color-border-subtle);
      }

      .ck-sheet-cancel__button {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--ck-space-2);
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: var(--_ck-sheet-row);
        margin: 0;
        padding-block: var(--ck-space-1);
        padding-inline: var(--_ck-sheet-pad-x);
        border: 0;
        border-radius: 0;
        background-color: transparent;
        color: var(--ck-color-fg);
        font: inherit;
        font-size: var(--_ck-sheet-font-size);
        font-weight: var(--ck-font-weight-semibold);
        line-height: var(--ck-line-height-tight);
        text-align: center;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }

      @media (hover: hover) {
        .ck-sheet-cancel__button:hover {
          background-image: linear-gradient(
            var(--ck-color-surface-hover),
            var(--ck-color-surface-hover)
          );
        }
      }

      /* A fill and a bar at the inline start, so focus never relies on colour alone. */
      .ck-sheet-cancel__button:focus-visible {
        background-image: linear-gradient(
          var(--_ck-sheet-active, var(--ck-color-surface-hover)),
          var(--_ck-sheet-active, var(--ck-color-surface-hover))
        );
        outline: none;
      }

      .ck-sheet-cancel__button:focus-visible::before {
        content: '';
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        inline-size: var(--ck-space-1);
        background: var(--ck-color-focus-ring);
      }

      @media (forced-colors: active) {
        .ck-sheet-cancel {
          border-color: CanvasText;
        }

        .ck-sheet-cancel__button {
          color: CanvasText;
        }

        /* Forced text gets a Canvas backplate, which would hide HighlightText: paint it all here. */
        .ck-sheet-cancel__button.ck-sheet-cancel__button:focus-visible {
          forced-color-adjust: none;
          background-color: Highlight;
          background-image: none;
          color: HighlightText;
        }

        .ck-sheet-cancel__button:focus-visible::before {
          background: HighlightText;
        }
      }
    }
  `,
})
export class CkSheetCancel {
  /** A class of the popup's own, for the button. */
  readonly buttonClass = input('');
  readonly cancelled = output<void>();

  protected readonly labels = inject(CK_LABELS);
}
