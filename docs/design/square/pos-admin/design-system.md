# Point of Sale, admin sections: design system use

Same kit entries, tokens and local pieces as `docs/design/square/pos-register/design-system.md`. What these sections add:

| Need | Piece |
|---|---|
| Lists of sales, sessions, shifts, devices, staff | `DataTable` from `@acme/ui/admin/table`, client mode, visually hidden caption, `selectedRowId` for the open sale or session, `layout="records"` for Staff (the role select needs width) |
| Checkout status | `Tag` with tone per status: green paid/completed, orange partly refunded, blue waiting, red failed, neutral canceled/refunded. The word is always shown |
| Variance | `Tag`, green at zero, orange otherwise. The amount carries the sign |
| Refund | `ActionButton variant="danger"`, the one destructive button in this section |
| Remove POS access | Inline confirm inside the row (`role="group"` with the question as its name), not a modal: the action is reversible by giving the role back |
| Expected cash breakdown | `MoneyRow` list, the expected total in `strong` |

No new tokens. No charts: a drawer reconciliation is six numbers and a variance, read top to bottom.
