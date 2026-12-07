# Atelier: one storefront and admin release

Treat the storefront and the existing Atelier admin as one release. Use the same revision for both. The fixture suite is necessary, but it does not establish that payments, appointments, dashboard reads, or texts work on the hosted sites.

| Workflow | Verify through the user’s entry point |
| --- | --- |
| Shopping | On desktop and mobile, open Shop and a product, choose a finish, and confirm the shown price matches the bag. Complete the demo checkout with the documented test card, without a real charge or fulfillment. Confirm that the receipt is readable and the order appears in the existing admin. |
| Orders | Find demo and ordinary sales in the same Orders list. Test-card orders show Paid; storefront sales use Online and staff sales show the recorded salesperson. Do not fabricate historical attribution. Check paging and the payment badges. |
| Admin design, reports and promotions | Check shared dashboard styles on desktop and mobile web, staff access, promotions and their campaign links, live reports, cross-currency totals, saved views and CSV. Demo receipts must not inflate sales reports. |
| Account and profile | Verify the desktop Account layout and mobile responsiveness. A new or existing shopper can add, edit and remove a private phone number without opting into texts. Confirm unauthorized accounts cannot read it. |
| Book | Open Book from the main and mobile navigation. Verify sign-in returns to Book. Check local times, an unavailable slot, successful confirmation, and the same appointment after refresh. |
| Language | When the browser prefers Spanish, verify Spanish navigation, Sign in, Create account, Book, and the phone fields. Override with English and refresh; Automatic should restore browser detection. This release does not translate product content, checkout, the rest of the account, the admin, or the native app. Keep the document language correct for untranslated content. |
| Image speed and design-sheet downloads | Test a cold mobile load on Home and Shop. Confirm off-screen material images defer and product list data is not fetched twice on load. Scroll through “The Book, page by page” on Home and verify that the background changes as the section below enters the viewport, on both desktop and mobile. Download a Studio+ design sheet with a real catalog photo; verify the full PNG opens at 4800 × 3200 and preserves 300 DPI. Check signed-out and non-member access. |
| Text delivery | Follow [Atelier notification verification](./ATELIER-NOTIFICATION-VERIFICATION.md). Use only an explicitly approved test recipient. Check verification, delivery updates, and opt-out; local fixture outcomes and configuration checks are not delivery proof. |

Don't promote based on a green build alone. Review the private-phone migration plan, verify isolated test data and notification scope, then run the live smoke checks on both sites before reporting completion. Don't log customer phone numbers, payment details, or secrets.
