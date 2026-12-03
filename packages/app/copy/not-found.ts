/**
 * The 404. The live strings are the Payload `pages` document `not-found`
 * (hero heading, body and action; one `cta` block for the second way out),
 * which the content seed creates from this object. The screen shows these
 * words while that read is in flight and when Payload cannot be reached, so
 * a missing page never depends on the CMS being up. Copy deck:
 * docs/design/COPY.md, "Not found".
 */

export const notFoundCopy = {
  title: 'Page not found',
  heading: 'This page is not here',
  body: 'The address may be mistyped, or the page was moved when a piece was renamed or retired.',
  action: { label: 'Back to the shop', href: '/shop' },
  secondary: { heading: 'Looking for a piece?', body: 'Search finds it by name or material.', label: 'Search furniture', href: '/search' },
} as const;
