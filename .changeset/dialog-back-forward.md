---
'@ckui/core': patch
---

Browser Back and Forward now close open dialogs and drawers without a result, `dismissible: false` included, as well as open select lists and menus. Navigation your app starts itself leaves them open; call `closeAll()` there.
