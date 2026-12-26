import { SHARED_TOKENS, ThemeDraft, ThemeMode, TokenValues } from './theme-draft';
import { tokenDefaults } from './token-defaults';

/** The library's values with the changed ones on top. Keys that are not library tokens are ignored. */
function overlay(defaults: TokenValues, changes: TokenValues): TokenValues {
  return Object.fromEntries(
    Object.entries(defaults).map(([token, value]) => [
      token,
      Object.hasOwn(changes, token) ? changes[token] : value,
    ]),
  );
}

export function sharedTokens(draft: ThemeDraft): TokenValues {
  const { root } = tokenDefaults();
  const defaults = Object.fromEntries(SHARED_TOKENS.map(({ token }) => [token, root[token]]));
  return overlay(defaults, draft.shared);
}

/** Every editable and theme-dependent token of one theme, as the preview and the export use it. */
export function mergedTokens(draft: ThemeDraft, mode: ThemeMode): TokenValues {
  return { ...overlay(tokenDefaults()[mode], draft[mode]), ...sharedTokens(draft) };
}

function block(selector: string, tokens: TokenValues, indent = ''): string {
  const lines = Object.entries(tokens).map(([token, value]) => `${indent}  ${token}: ${value};`);
  return `${indent}${selector} {\n${lines.join('\n')}\n${indent}}`;
}

/** The complete token block for an app stylesheet, mirroring the library's three theme blocks. */
export function themeCss(draft: ThemeDraft): string {
  const defaults = tokenDefaults();
  const light = { ...overlay(defaults.light, draft.light), ...sharedTokens(draft) };
  const osDark = block(
    ":root:not([data-ck-theme='light'])",
    overlay(defaults.osDark, draft.dark),
    '  ',
  );
  return [
    '/* your stylesheet, after @ckui/core/styles.css, in no cascade layer */',
    block(":root,\n[data-ck-theme='light']", light),
    '',
    `@media (prefers-color-scheme: dark) {\n${osDark}\n}`,
    '',
    block("[data-ck-theme='dark']", overlay(defaults.dark, draft.dark)),
    '',
  ].join('\n');
}
