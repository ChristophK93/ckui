export interface ContrastTarget {
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
  /** Set when `background` is translucent: it is composited over this opaque token first. */
  readonly over?: string;
}

/** Every colour pair the shipped themes are held to. */
export function buildContrastTargets(): ContrastTarget[] {
  const targets: ContrastTarget[] = [];
  const add = (foregrounds: string[], backgrounds: string[], minimum: number): void => {
    for (const foreground of foregrounds) {
      for (const background of backgrounds) {
        targets.push({
          foreground: `--ck-color-${foreground}`,
          background: `--ck-color-${background}`,
          minimum,
        });
      }
    }
  };
  const surfaces = ['bg', 'surface', 'surface-raised'];
  add(['fg', 'fg-muted'], surfaces, 4.5);
  add(['fg', 'fg-muted'], ['control'], 4.5);
  for (const overlay of ['surface-hover', 'surface-active']) {
    for (const base of [...surfaces, 'control']) {
      for (const foreground of base === 'control' ? ['fg', 'fg-muted'] : ['fg', 'primary-fg']) {
        targets.push({
          foreground: `--ck-color-${foreground}`,
          background: `--ck-color-${overlay}`,
          over: `--ck-color-${base}`,
          minimum: 4.5,
        });
      }
    }
  }
  for (const role of ['primary', 'danger']) {
    add([`on-${role}`], [role, `${role}-hover`, `${role}-active`], 4.5);
  }
  add(['on-success'], ['success'], 4.5);
  add(['on-warning'], ['warning'], 4.5);
  for (const role of ['primary', 'danger', 'success', 'warning']) {
    add([`${role}-fg`], ['bg', 'surface', `${role}-subtle`], 4.5);
  }
  add(['border', 'control-border', 'focus-ring', 'primary', 'danger'], ['bg', 'surface'], 3);
  // The segmented indicator's border against the track and against the indicator fill.
  add(['control-border'], ['control', 'surface-raised'], 3);
  // The focus ring inside a segmented control or a button sits on the control fill.
  add(['focus-ring'], ['control'], 3);
  // A toast's action button text, and its tone icons (success, warning) on the raised card.
  add(['primary-fg'], ['surface-raised'], 4.5);
  add(['success', 'warning-fg'], ['surface-raised'], 3);
  // The focus ring on a toast's raised card.
  add(['focus-ring'], ['surface-raised'], 3);
  // Badge text on the control fill (neutral is covered above; danger is on-danger on danger).
  add(['success-fg', 'warning-fg'], ['control'], 4.5);
  // A tooltip is an inverse surface: the surface colour as text on the fg colour as fill.
  add(['surface'], ['fg'], 4.5);
  // A progress bar's fill against its track. A switch's on track against its off track and its
  // thumbs against their tracks are the same pairs: primary/control, on-primary/primary and
  // fg-muted/control above.
  add(['primary'], ['control'], 3);
  // Tabs: the unselected text (fg-muted) on the hover and active overlays over the page surfaces.
  // The selected text is fg on the same overlays above, the underline is primary/bg|surface above.
  for (const overlay of ['surface-hover', 'surface-active']) {
    for (const base of surfaces) {
      targets.push({
        foreground: '--ck-color-fg-muted',
        background: `--ck-color-${overlay}`,
        over: `--ck-color-${base}`,
        minimum: 4.5,
      });
    }
  }
  // A chip: selected primary fill against the unselected control fill is primary/control above,
  // its text is on-primary/primary above and fg/control above. Its hover and active overlays sit
  // on the primary fill too.
  for (const overlay of ['surface-hover', 'surface-active']) {
    targets.push({
      foreground: '--ck-color-on-primary',
      background: `--ck-color-${overlay}`,
      over: '--ck-color-primary',
      minimum: 4.5,
    });
  }
  return targets;
}
