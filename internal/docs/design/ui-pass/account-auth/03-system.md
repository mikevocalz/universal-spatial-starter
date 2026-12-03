# Auth group: design-system notes

Fallback for `design:design-system` (not loaded): Frost and Curtis.

| Before | After | Why |
|---|---|---|
| Submit drawn by hand in parts.tsx (`bg-cta`, square, RN `ActivityIndicator` from `semantic`) | kit `Button` solid, `size="lg"`, kit `ControlSpinner` | decision 5; control radius |
| Resend: hand-drawn `border-2 border-text-muted` face | kit `Button` outline (`border-strong`) | one outline look |
| Links: `text-text underline` | `LINK_TEXT` | kit link look |
| 21 `useState` hooks across five screens (SignIn 4, SignUp 5, Forgot 5, Reset 6 incl. the token, Verify 1) | one `useInstanceStore` per screen | decision 8 |
| Reset token mirrored with a render-phase `setToken` | token derived from the URL, last one kept in the store by an effect | same behaviour without setting state during render |

Kit change made by the parent lane for this group: `Button` no longer sets the web `disabled` attribute while `loading`, so focus stays on the submit during the call (it was the reason parts.tsx avoided the kit button).

No hex, px or radius literal in these files. `TextField` already takes the control radius from `FIELD_FACE`.
