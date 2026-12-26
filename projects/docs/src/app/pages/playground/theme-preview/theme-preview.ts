import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CK_BADGE_IMPORTS } from '@ckui/core/badge';
import { CkButton } from '@ckui/core/button';
import { CK_CHECKBOX_IMPORTS } from '@ckui/core/checkbox';
import { CK_CHIP_IMPORTS } from '@ckui/core/chip';
import { CK_FIELD_IMPORTS } from '@ckui/core/field';
import { CkProgress } from '@ckui/core/progress';
import { CK_RADIO_IMPORTS } from '@ckui/core/radio';
import { CK_SEGMENTED_IMPORTS } from '@ckui/core/segmented';
import { CkSlider } from '@ckui/core/slider';
import { CkStepper } from '@ckui/core/stepper';
import { CK_SWITCH_IMPORTS } from '@ckui/core/switch';
import { CK_TABS_IMPORTS } from '@ckui/core/tabs';
import type { ThemeMode, TokenValues } from '../theme-draft';

/** The components that show a theme in place. It takes the tokens itself, so the page keeps its own. */
@Component({
  selector: 'docs-theme-preview',
  imports: [
    CkButton,
    CK_FIELD_IMPORTS,
    CK_CHECKBOX_IMPORTS,
    CK_RADIO_IMPORTS,
    CK_SWITCH_IMPORTS,
    CK_SEGMENTED_IMPORTS,
    CK_CHIP_IMPORTS,
    CK_TABS_IMPORTS,
    CkSlider,
    CkStepper,
    CkProgress,
    CK_BADGE_IMPORTS,
  ],
  styleUrl: './theme-preview.css',
  templateUrl: './theme-preview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemePreview {
  readonly mode = input.required<ThemeMode>();
  readonly tokens = input.required<TokenValues>();
}
