---
'@ckui/core': patch
---

Focus no longer falls to the page when the element to return to is gone or disabled: after a dialog or the last toast closes it moves to what follows that place in the page. A dialog opened by a toast's action gives focus back to where it was before the toast.
