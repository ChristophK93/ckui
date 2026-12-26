---
'@ckui/core': patch
---

In forced-colors mode an invalid checkbox, radio, field, standalone `ckInput` and `ck-select` now has a `CanvasText` border that is clearly thicker than a valid one, without moving anything. Before, an invalid checkbox box was invisible, a radio had no cue and the field border was barely visible.
