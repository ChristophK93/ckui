import { COLOR_TOKENS, SHARED_TOKENS, TokenKind, isValidValue, parseDraft } from './theme-draft';
import { substituteVars, toHex } from './color-resolver';
import { tokenDefaults } from './token-defaults';

describe('token defaults', () => {
  it('reads the three theme blocks and the root block from the shipped source', () => {
    const { root, light, osDark, dark } = tokenDefaults();
    expect(light['--ck-color-bg']).toBe('var(--ck-gray-50)');
    expect(dark['--ck-color-bg']).toBe('var(--ck-gray-950)');
    expect(osDark).toEqual(dark);
    expect(root['--ck-radius-md']).toBe('0.5rem');
    expect(root['--ck-control-radius']).toBe('var(--ck-radius-md)');
    // Not the coarse pointer override.
    expect(root['--ck-target-min']).toBe('1.5rem');
  });

  it('offers every colour token of the themes for editing, except scheme and overlays', () => {
    const fixed = ['--ck-color-scheme', '--ck-color-surface-hover', '--ck-color-surface-active'];
    const shipped = Object.keys(tokenDefaults().light).filter(
      (token) => token.startsWith('--ck-color-') && !fixed.includes(token),
    );
    expect(COLOR_TOKENS.map(({ token }) => token).sort()).toEqual(shipped.sort());
  });

  it('has a library value for every shared token', () => {
    for (const { token } of SHARED_TOKENS) {
      expect(tokenDefaults().root[token], token).toBeTruthy();
    }
  });
});

describe('isValidValue', () => {
  it.each([
    '#fff',
    '#FF000080',
    'oklch(0.5 0.1 200 / 40%)',
    'rgb(1, 2, 3)',
    'transparent',
    'rebeccapurple',
    '  red  ',
    'color-mix(in oklch, red 50%, transparent)',
    'light-dark(black, white)',
  ])('accepts the colour %s', (value) => {
    expect(isValidValue('color', value)).toBe(true);
  });

  it.each([
    '',
    '   ',
    'notacolor',
    '#ff',
    'var(--ck-gray-50)',
    'VAR(--x)',
    'color-mix(in oklch, var(--ck-color-fg) 6%, transparent)',
    'red; background: url(x)',
    'red}',
    '{red',
    'url(https://example.com/a.png)',
    'red /* comment',
    'red !important',
    'rgb(0 0 0',
    'rgb(0 0 0))',
    'r\\65 d',
    'inherit',
    'unset',
    'revert-layer',
    'currentColor',
    'color-mix(in srgb, currentcolor, red)',
    'red\ngreen',
    'env(safe-area-inset-top)',
    'attr(data-x)',
    '</style><script>',
    `#${'f'.repeat(600)}`,
  ])('rejects the colour %j', (value) => {
    expect(isValidValue('color', value)).toBe(false);
  });

  it.each<[TokenKind, string, boolean]>([
    ['length', '0.5rem', true],
    ['length', '0px', true],
    ['length', 'calc(4px + 1em)', true],
    ['length', '0', false],
    ['length', '8', false],
    ['length', '-2px', false],
    ['length', '50%', false],
    ['length', 'thick', false],
    ['length', '4px 8px', false],
    ['offset', '-2px', true],
    ['offset', '3', false],
    ['font', "'Fira Sans', system-ui, sans-serif", true],
    ['font', '"Unclosed', false],
    ['font', "Inter, 'Broken", false],
    ['font', 'serif; color: red', false],
    ['font', '"a}b"', false],
    ['font', 'inherit', false],
  ])('%s %j is %s', (kind, value, expected) => {
    expect(isValidValue(kind, value)).toBe(expected);
  });
});

describe('parseDraft', () => {
  const empty = { shared: {}, light: {}, dark: {} };

  it.each([
    null,
    '',
    '{',
    'null',
    '42',
    '"text"',
    '[]',
    'true',
    '{"light":null,"dark":7,"shared":"x"}',
  ])('gives an empty draft for %j', (stored) => {
    expect(parseDraft(stored)).toEqual(empty);
  });

  it('keeps known tokens with good values and drops everything else', () => {
    const stored = JSON.stringify({
      light: {
        '--ck-color-bg': ' #000 ',
        '--ck-color-fg': 'red;} body { display: none',
        '--ck-color-surface': 'url(//evil.example)',
        '--ck-color-border': 12,
        '--ck-color-control': null,
        '--ck-color-surface-hover': 'red',
        '--ck-radius-md': '2px',
        '--evil': 'red',
      },
      dark: { '--ck-color-primary': 'var(--x)' },
      shared: { '--ck-radius-md': '2px', '--ck-space-4': '9px', '--ck-font-sans': '"x' },
      extra: { '--ck-color-bg': 'red' },
    });
    expect(parseDraft(stored)).toEqual({
      light: { '--ck-color-bg': '#000' },
      dark: {},
      shared: { '--ck-radius-md': '2px' },
    });
  });

  it('is not fooled by prototype keys', () => {
    const draft = parseDraft('{"__proto__":{"light":{"--ck-color-bg":"red"}},"light":{}}');
    expect(draft).toEqual(empty);
    expect(({} as Record<string, unknown>)['--ck-color-bg']).toBeUndefined();
  });
});

describe('colour helpers', () => {
  it('substitutes references and leaves unknown ones and cycles alone', () => {
    const tokens = { '--a': 'var(--b)', '--b': 'red', '--c': 'var(--c)' };
    expect(substituteVars('mix(var(--a) 5%, var(--missing))', tokens)).toBe(
      'mix(red 5%, var(--missing))',
    );
    expect(substituteVars('var(--c)', tokens)).toBe('var(--c)');
  });

  it('gives the opaque hex of a colour, translucent ones included', () => {
    expect(toHex('rgb(255, 0, 0)')).toBe('#ff0000');
    expect(toHex('rgba(0, 0, 0, 0)')).toBe('#000000');
    expect(toHex('oklch(1 0 0)')).toBe('#ffffff');
  });
});
