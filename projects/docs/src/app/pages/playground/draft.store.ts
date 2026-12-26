import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { DraftSection, EMPTY_DRAFT, ThemeDraft, isEmptyDraft, parseDraft } from './theme-draft';

export const DRAFT_STORAGE_KEY = 'ckui-docs-playground';

/** The visitor's draft, kept in storage when the browser allows it. */
@Injectable()
export class DraftStore {
  private readonly document = inject(DOCUMENT);
  private readonly state = signal(this.load());
  private readonly resets = signal(0);

  readonly draft = this.state.asReadonly();
  /** Goes up whenever values are thrown away, so fields drop whatever was typed into them. */
  readonly revision = this.resets.asReadonly();

  set(section: DraftSection, token: string, value: string): void {
    const draft = this.state();
    this.write({ ...draft, [section]: { ...draft[section], [token]: value } });
  }

  reset(section: DraftSection, token: string): void {
    const draft = this.state();
    const values = Object.fromEntries(
      Object.entries(draft[section]).filter(([name]) => name !== token),
    );
    this.resets.update((count) => count + 1);
    this.write({ ...draft, [section]: values });
  }

  /** Clears every change and returns what was there. */
  clear(): ThemeDraft {
    const previous = this.state();
    this.restore(EMPTY_DRAFT);
    return previous;
  }

  restore(draft: ThemeDraft): void {
    this.resets.update((count) => count + 1);
    this.write(draft);
  }

  private load(): ThemeDraft {
    try {
      const storage = this.document.defaultView?.localStorage;
      return parseDraft(storage?.getItem(DRAFT_STORAGE_KEY) ?? null);
    } catch {
      // Storage is blocked.
      return EMPTY_DRAFT;
    }
  }

  private write(draft: ThemeDraft): void {
    this.state.set(draft);
    try {
      const storage = this.document.defaultView?.localStorage;
      if (isEmptyDraft(draft)) {
        storage?.removeItem(DRAFT_STORAGE_KEY);
      } else {
        storage?.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      }
    } catch {
      // Storage is blocked or full; the draft still applies for this visit.
    }
  }
}
