# Inbox: handoff spec

Skill: `design:design-handoff` (knowledge-work-plugins design 1.2.0), loaded through the Skill tool. Screens: `packages/app/screens/roots/InboxScreen.tsx` (`/inbox`), `packages/app/screens/inbox/ConversationScreen.tsx` (`/inbox/[id]`), frame `InboxPage` in `packages/app/screens/inbox/parts.tsx`.

## Layout

- One centred column: `max-w-content-measure` (36rem), `px-4` phone, `md:px-10`, `pt-8 pb-24`, sections `gap-8`. The web page carries the h1 (`InboxPage`); native shows it in the stack header.
- Sections open on a `border-t border-border` rule with `pt-8` and an `H2`.
- Thread messages stack in one column; own messages align right (`items-end`), the other side's left. Bubbles cap at `max-w-prose`.

## Tokens

| Token | Use |
|---|---|
| `bg` | Page |
| `surface-raised` + `border` | Other side's bubble, product, room and quote cards (kit `Card`, page surface) |
| `surface-sunken` | Own bubble; row hover |
| `text`, `text-muted` | Body, meta lines (who, when) |
| `structure`/`border` | Section rules, list rules |
| `cta` / `on-cta` | The one solid button of the view only |
| `accent` | Selection (chosen topic in OptionPicker) and focus ring only |
| `rounded-media` (10px) | Bubbles, cards |
| `rounded-control` (8px) | Buttons, fields, thread row hover face |
| `rounded-xs` | Focus box around text links |

## Components

| Component | Props used | Notes |
|---|---|---|
| `ActionButton` (kit `Button`, `size="lg"`) | `look` primary→`solid`, secondary→`outline`; `loading`, `disabled` | Loading keeps focus (kit fix in this lane) |
| `RouteButton` | `href`, `title` | Solito link in the kit button face; signed-out Sign in |
| `OptionPicker` via `ChoiceGroup` | `layout="cards"`, `value`, `options` | Topic choice, quote room choice (`''` = none) |
| `TextField`, `Textarea` | `surface="raised"`, `error`, `maxLength` | Subject 160, message 4000, quote note 2000 |
| `Card` (page) | `size="sm"` | Quote, shared product, shared room, picked product |
| `IconButton` | `variant="ghost"`, `X` icon | Remove a quote line |
| `StatusDot` | `tone="ink"` | Unread thread, plus sr-only "Unread" |
| `EmptyState` | `art={motifImage('empty')}` | No conversations |
| `LoadingSkeleton` via `SessionSkeleton` | | Session and list loading |
| `ErrorMessage` inside `LiveStatus` | | Load, send and quote errors, announced politely |

## The one solid action per state

| Route | State | Solid (CTA) | Others |
|---|---|---|---|
| `/inbox` | signed out | Sign in (`RouteButton`) | none |
| `/inbox` | list (customer, sales rep, admin) | New conversation | Book a video consultation (text link) |
| `/inbox` | list (designer) | none: designers answer threads, they do not open them | Book a video consultation |
| `/inbox` | composing | Send | Cancel (outline) |
| `/inbox/[id]` | signed out | Sign in | none |
| `/inbox/[id]` | thread | Send (disabled while the draft is empty) | Share a product, Share a room project, Build a quote, Show earlier messages (outline) |
| `/inbox/[id]` | quote sent, customer | Accept and add to bag inside the card; then Add to bag on confirm | Cancel (outline) |
| `/inbox/[id]` | quote builder | Send quote | Add (per variant), Cancel (outline) |

The thread view can show Send and Accept as two solids when a quote is waiting. Accepted for now, because the quote card is a separate decision with its own confirm step; it is an open finding for the critique round.

## States

| State | `/inbox` | `/inbox/[id]` |
|---|---|---|
| Loading session | `SessionSkeleton` under the h1 | same |
| Signed out | `SignedOutNotice`: heading, body, Sign in | heading, Sign in |
| Loading list or messages | Skeleton in the list section | Skeleton above the list |
| Error | `ErrorMessage` in a polite live region; the composer stays usable | load error above the thread; send error under the composer, draft kept |
| Empty | `EmptyState` with the Plainsawn `empty` motif, title and body | n/a (a thread always has its first message) |
| Populated | rows: subject, other person (or "An advisor will reply soon"), two-line preview, time | messages, system lines, cards |
| Closed | n/a | "This conversation is closed." and no composer |
| Offline / reconnecting | list read fails → error state | status line reads "Reconnecting…" from `useConversation` |

## Breakpoints

| Width | Behaviour |
|---|---|
| 320, 375 | One column, `px-4`. Thread row time wraps under nothing: it is `shrink-0` beside a `numberOfLines={1}` subject. Composer buttons wrap (`flex-row flex-wrap gap-3`). OptionPicker cards wrap to one per line |
| 768 | `md:px-10`. Topic cards sit side by side |
| 1024, 1440 | Column stays at 36rem, centred; the page reads as a letter, not a dashboard |
| Fold (open, 1:1 inner display) | Same as 768. No posture-specific layout; the two-pane split is deferred (00-mobbin) |

## Motion

None added. Buttons keep the kit pressed state (`active:scale-[0.98]`, off under reduced motion); `EmptyState` uses the kit's `FadeIn`/`ScaleIn` (Kinetrell), which respect reduced motion.
