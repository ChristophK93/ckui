import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CkButton } from '@ckui/core/button';
import { CK_SEGMENTED_IMPORTS } from '@ckui/core/segmented';
import { CkToast } from '@ckui/core/toast';
import { measureContrast } from '../../contrast/measure';
import { ColorRow } from './color-row/color-row';
import { resolveTokens, substituteVars, toHex } from './color-resolver';
import { ContrastReport } from './contrast-report/contrast-report';
import { CssExport } from './css-export/css-export';
import { DraftStore } from './draft.store';
import { ShapeControls, ShapeValue } from './shape-controls/shape-controls';
import { mergedTokens, themeCss } from './theme-css';
import {
  COLOR_SECTIONS,
  COLOR_TOKENS,
  SHARED_TOKENS,
  ThemeMode,
  isEmptyDraft,
} from './theme-draft';
import { ThemePreview } from './theme-preview/theme-preview';
import { tokenDefaults } from './token-defaults';

@Component({
  selector: 'docs-playground',
  imports: [
    RouterLink,
    CkButton,
    CK_SEGMENTED_IMPORTS,
    ColorRow,
    ShapeControls,
    ThemePreview,
    ContrastReport,
    CssExport,
  ],
  providers: [DraftStore],
  styleUrl: './playground.css',
  templateUrl: './playground.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Playground {
  private readonly document = inject(DOCUMENT);
  private readonly toast = inject(CkToast);
  protected readonly store = inject(DraftStore);

  protected readonly sections = COLOR_SECTIONS;
  /**
   * The preview comes one render later: measuring the tokens flushes styles, which on the first
   * render would catch its components half set up and fade them in from the wrong colours.
   */
  protected readonly rendered = signal(false);
  /** Starts on the theme the visitor is looking at. */
  protected readonly mode = signal<ThemeMode>(this.visibleTheme());

  protected readonly tokens = computed(() => mergedTokens(this.store.draft(), this.mode()));
  protected readonly css = computed(() => themeCss(this.store.draft()));

  private readonly resolved = computed(() =>
    resolveTokens(
      this.document,
      this.mode(),
      { ...tokenDefaults().root, ...this.tokens() },
      // The editable colours and the overlays the contrast targets sit on.
      [
        ...COLOR_TOKENS.map(({ token }) => token),
        '--ck-color-surface-hover',
        '--ck-color-surface-active',
      ],
      SHARED_TOKENS.filter(({ kind }) => kind !== 'font').map(({ token }) => token),
    ),
  );

  protected readonly results = computed(() =>
    measureContrast(this.resolved().colors, this.mode() === 'light' ? 'white' : 'black'),
  );

  protected readonly failing = computed(
    () => this.results().filter((result) => !result.passes).length,
  );
  protected readonly contrastSummary = computed(() => {
    const total = this.results().length;
    return this.failing()
      ? `Contrast: ${this.failing()} of ${total} pairs below target`
      : `Contrast: all ${total} pairs pass`;
  });
  private readonly report = viewChild.required(ContrastReport);

  /** What each colour field shows: the change as typed, else the library's value without `var()`. */
  protected readonly colorValues = computed(() => {
    const lookup = { ...tokenDefaults().root, ...this.tokens() };
    const changes = this.store.draft()[this.mode()];
    const { colors } = this.resolved();
    return Object.fromEntries(
      COLOR_TOKENS.map(({ token }) => [
        token,
        {
          text: changes[token] ?? substituteVars(lookup[token], lookup),
          hex: toHex(colors[token]),
          changed: Object.hasOwn(changes, token),
        },
      ]),
    );
  });

  protected readonly shapeValues = computed<Record<string, ShapeValue>>(() => {
    const changes = this.store.draft().shared;
    const { pixels, rootPixels } = this.resolved();
    const tokens = this.tokens();
    return Object.fromEntries(
      SHARED_TOKENS.map(({ token }) => [
        token,
        {
          text: tokens[token],
          pixels: pixels[token] ?? 0,
          rootPixels,
          changed: Object.hasOwn(changes, token),
        },
      ]),
    );
  });

  constructor() {
    afterNextRender(() => this.rendered.set(true));
  }

  protected selectMode(mode: unknown): void {
    if (mode === 'light' || mode === 'dark') {
      this.mode.set(mode);
    }
  }

  /**
   * Scrolls a control out from under the sticky head when keyboard focus reaches it there (WCAG
   * 2.4.11). The browser counts it as visible, and ignores scroll margins for that. A pointer press
   * is left alone: moving the page under it would lose the click.
   */
  protected uncover(target: EventTarget | null, head: HTMLElement): void {
    const element = target as HTMLElement;
    if (head.contains(element) || !element.matches(':focus-visible')) {
      return;
    }
    const covered = head.getBoundingClientRect().bottom - element.getBoundingClientRect().top;
    if (covered > 0) {
      // The extra clears the focus ring.
      this.document.defaultView!.scrollBy({ top: -(covered + 8), behavior: 'instant' });
    }
  }

  /** A plain `#contrast` link would resolve against the base href and leave the page. */
  protected showContrast(): void {
    this.report().showHeading();
  }

  protected resetAll(): void {
    const empty = isEmptyDraft(this.store.draft());
    // Cleared even when nothing is stored: a field may still hold a rejected entry.
    const previous = this.store.clear();
    if (empty) {
      return;
    }
    this.toast.show({
      id: 'playground-reset',
      message: 'Theme draft cleared.',
      action: { label: 'Undo', run: () => this.store.restore(previous) },
    });
  }

  private visibleTheme(): ThemeMode {
    const forced = this.document.documentElement.getAttribute('data-ck-theme');
    if (forced === 'light' || forced === 'dark') {
      return forced;
    }
    return this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
}
