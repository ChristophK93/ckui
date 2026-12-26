import themesCss from '../../../../../core/styles/themes.css' with { loader: 'text' };
import tokensCss from '../../../../../core/styles/tokens.css' with { loader: 'text' };
import type { TokenValues } from './theme-draft';

export interface TokenDefaults {
  /** The `:root` block of `tokens.css`, without the media query overrides. */
  readonly root: TokenValues;
  readonly light: TokenValues;
  readonly osDark: TokenValues;
  readonly dark: TokenValues;
}

type Matcher = (selector: string, media: string) => boolean;

/** The custom properties of every style rule that matches, in the order they are written. */
function declarations(rules: CSSRuleList, matches: Matcher, media = ''): TokenValues {
  const found: Record<string, string> = {};
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule && matches(rule.selectorText, media)) {
      for (const name of Array.from(rule.style)) {
        if (name.startsWith('--')) {
          found[name] = rule.style.getPropertyValue(name).replace(/\s+/g, ' ').trim();
        }
      }
    } else if ('cssRules' in rule) {
      const condition = rule instanceof CSSMediaRule ? rule.conditionText : media;
      Object.assign(found, declarations((rule as CSSGroupingRule).cssRules, matches, condition));
    }
  }
  return found;
}

function parse(source: string): CSSRuleList {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(source);
  return sheet.cssRules;
}

let cache: TokenDefaults | undefined;

/** The library's own values, read from its source so they never depend on a loaded stylesheet. */
export function tokenDefaults(): TokenDefaults {
  if (!cache) {
    const themes = parse(themesCss);
    cache = {
      root: declarations(
        parse(tokensCss),
        (selector, media) => media === '' && selector === ':root',
      ),
      light: declarations(
        themes,
        (selector, media) => media === '' && selector.startsWith(':root,'),
      ),
      osDark: declarations(
        themes,
        (selector, media) => media.includes('dark') && selector.startsWith(':root:not('),
      ),
      dark: declarations(
        themes,
        (selector, media) => media === '' && /^\[data-ck-theme=["']dark["']\]$/.test(selector),
      ),
    };
  }
  return cache;
}
