export type TokenValues = Readonly<Record<string, string>>;

/** Only what the visitor changed. `shared` holds the tokens with one value for both themes. */
export interface ThemeDraft {
  readonly shared: TokenValues;
  readonly light: TokenValues;
  readonly dark: TokenValues;
}

export type ThemeMode = 'light' | 'dark';
export type DraftSection = keyof ThemeDraft;
export type TokenKind = 'color' | 'length' | 'offset' | 'font';

export interface EditableToken {
  readonly token: string;
  readonly name: string;
  readonly kind: TokenKind;
}

export interface TokenSection {
  readonly title: string;
  readonly description: string;
  readonly tokens: readonly EditableToken[];
}

function colors(entries: readonly (readonly [string, string])[]): EditableToken[] {
  return entries.map(([suffix, name]) => ({ token: `--ck-color-${suffix}`, name, kind: 'color' }));
}

function statusColors(role: string, title: string): EditableToken[] {
  return colors([
    [role, title],
    [`on-${role}`, `Text on ${role}`],
    [`${role}-subtle`, `Subtle ${role} fill`],
    [`${role}-fg`, `${title} as text`],
  ]);
}

function actionColors(role: string, title: string): EditableToken[] {
  const [solid, ...rest] = statusColors(role, title);
  const states = colors([
    [`${role}-hover`, `${title}, hover`],
    [`${role}-active`, `${title}, pressed`],
  ]);
  return [solid, ...states, ...rest];
}

export const COLOR_SECTIONS: readonly TokenSection[] = [
  {
    title: 'Surfaces',
    description: 'Page background and raised surfaces.',
    tokens: colors([
      ['bg', 'Page background'],
      ['surface', 'Surface'],
      ['surface-raised', 'Raised surface'],
    ]),
  },
  {
    title: 'Lines and controls',
    description: 'Control fills and borders.',
    tokens: colors([
      ['control', 'Control fill'],
      ['control-border', 'Control border'],
      ['border', 'Border'],
      ['border-subtle', 'Subtle border'],
    ]),
  },
  {
    title: 'Text',
    description: 'Text on the surfaces and on control fills.',
    tokens: colors([
      ['fg', 'Text'],
      ['fg-muted', 'Muted text'],
      ['fg-disabled', 'Disabled text'],
    ]),
  },
  {
    title: 'Primary',
    description: 'Brand actions and selection.',
    tokens: actionColors('primary', 'Primary'),
  },
  {
    title: 'Danger',
    description: 'Destructive actions and errors.',
    tokens: actionColors('danger', 'Danger'),
  },
  { title: 'Success', description: 'Positive status.', tokens: statusColors('success', 'Success') },
  { title: 'Warning', description: 'Caution status.', tokens: statusColors('warning', 'Warning') },
  {
    title: 'Focus ring colour',
    description: 'The colour of the keyboard focus ring.',
    tokens: colors([['focus-ring', 'Focus ring colour']]),
  },
  {
    title: 'Backdrop',
    description: 'The scrim behind dialogs and sheets. The preview has no overlay to show it.',
    tokens: colors([['backdrop', 'Backdrop colour']]),
  },
];

export const SHARED_TOKENS: readonly EditableToken[] = [
  { token: '--ck-radius-sm', name: 'Small radius', kind: 'length' },
  { token: '--ck-radius-md', name: 'Medium radius', kind: 'length' },
  { token: '--ck-radius-lg', name: 'Large radius', kind: 'length' },
  { token: '--ck-radius-xl', name: 'Extra large radius', kind: 'length' },
  { token: '--ck-control-radius', name: 'Control radius', kind: 'length' },
  { token: '--ck-focus-ring-width', name: 'Focus ring width', kind: 'length' },
  { token: '--ck-focus-ring-offset', name: 'Focus ring offset', kind: 'offset' },
  { token: '--ck-font-sans', name: 'Font stack', kind: 'font' },
];

export const COLOR_TOKENS: readonly EditableToken[] = COLOR_SECTIONS.flatMap(
  (section) => section.tokens,
);

export const EMPTY_DRAFT: ThemeDraft = { shared: {}, light: {}, dark: {} };

const MAX_LENGTH = 500;
// Anything that could leave the declaration, fetch something or depend on where it is used.
const FORBIDDEN = /[;{}<!\\]|\/\*|var\(|url\(|env\(|attr\(|currentcolor/i;
const CONTROL_CHARACTERS = /\p{Cc}/u;
const WIDE_KEYWORD = /^(inherit|initial|unset|revert|revert-layer)$/i;
const BARE_NUMBER = /^[+-]?(\d*\.)?\d+(e[+-]?\d+)?$/i;

/**
 * `CSS.supports` accepts a value that ends inside a string or a function, which would swallow the
 * rest of the exported stylesheet.
 */
function isClosed(value: string): boolean {
  let quote = '';
  let depth = 0;
  for (const character of value) {
    if (quote) {
      quote = character === quote ? '' : quote;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '(') {
      depth++;
    } else if (character === ')' && --depth < 0) {
      return false;
    }
  }
  return quote === '' && depth === 0;
}

export function isValidValue(kind: TokenKind, value: string): boolean {
  const text = value.trim();
  if (
    !text ||
    text.length > MAX_LENGTH ||
    FORBIDDEN.test(text) ||
    CONTROL_CHARACTERS.test(text) ||
    WIDE_KEYWORD.test(text) ||
    !isClosed(text)
  ) {
    return false;
  }
  switch (kind) {
    case 'color':
      return CSS.supports('color', text);
    case 'font':
      return CSS.supports('font-family', text);
    // A unitless 0 would break the `calc()` that reads the token.
    case 'length':
      return (
        !BARE_NUMBER.test(text) &&
        !/^(thin|medium|thick)$/i.test(text) &&
        CSS.supports('border-top-width', text)
      );
    case 'offset':
      return !BARE_NUMBER.test(text) && CSS.supports('outline-offset', text);
  }
}

function readSection(source: unknown, tokens: readonly EditableToken[]): TokenValues {
  const values: Record<string, string> = {};
  if (typeof source === 'object' && source !== null) {
    for (const { token, kind } of tokens) {
      const value = Object.hasOwn(source, token)
        ? (source as Record<string, unknown>)[token]
        : undefined;
      if (typeof value === 'string' && isValidValue(kind, value)) {
        values[token] = value.trim();
      }
    }
  }
  return values;
}

/** Reads a stored draft. Malformed JSON, unknown tokens and bad values are dropped. */
export function parseDraft(stored: string | null): ThemeDraft {
  let source: Partial<Record<DraftSection, unknown>> | null = null;
  try {
    source = JSON.parse(stored ?? 'null');
  } catch {
    // Not JSON: start from an empty draft.
  }
  return {
    shared: readSection(source?.shared, SHARED_TOKENS),
    light: readSection(source?.light, COLOR_TOKENS),
    dark: readSection(source?.dark, COLOR_TOKENS),
  };
}

export function isEmptyDraft(draft: ThemeDraft): boolean {
  return [draft.shared, draft.light, draft.dark].every(
    (values) => Object.keys(values).length === 0,
  );
}
