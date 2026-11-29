# Item CRUD Architecture

A single CRUD system that serves all 7 item types (snippet, prompt, command, note, file, image, link):

- **One action file** for every mutation: `src/actions/items.ts`
- **One query module** called directly from server components: `src/lib/db/items.ts`
- **One dynamic route**: `/items/[type]`
- **Shared components** that switch on the item's content type or type name

Sources: `context/project-overview.md`, `context/coding-standards.md`, `docs/item-types.md`, `prisma/schema.prisma`, `src/lib/constants/item-types.ts`, the existing code in `src/actions/`, `src/lib/db/`, `src/app/` and `src/proxy.ts`, and the current Next.js docs (Context7) on dynamic params with Cache Components and `revalidatePath`.

> The research prompt lists `docs/content-types.md` and `src/lib/constants.tsx`. Neither exists. This doc uses `docs/item-types.md` and `src/lib/constants/item-types.ts` instead.

---

## 1. Design principles

1. **Actions don't know about item types.** They authenticate, validate, check ownership, write and revalidate. Any per-type behavior is driven by data (`contentType` derived from the type name), never by `if (type === "snippet")` branches.
2. **Type-specific UI lives in components.** Choosing a code editor or a Markdown editor, showing a link or a file preview, deciding whether to show a language picker: all of that is decided in components from one config map.
3. **One source of truth for type metadata.** `src/lib/constants/item-types.ts` already holds icons, colors, labels, hrefs and Pro flags. It grows to include the content-type mapping (currently only in `prisma/seed.ts`) and the route slug lookup.
4. **Follow the existing patterns:** server components fetch with Prisma through `lib/db`, client components call Server Actions, inputs are validated with Zod, actions return `{ success, data, error }` (plus `fieldErrors` for forms, as in `src/actions/profile.ts`), and errors appear as Sonner toasts.

---

## 2. File structure

New files are marked `+`, changed files `~`.

```
src/
├── actions/
│   └── items.ts                     + createItem, updateItem, deleteItem, toggleItemFavorite, toggleItemPinned
├── lib/
│   ├── db/
│   │   └── items.ts                 ~ add getItemsByType, getItemById (keep existing dashboard queries)
│   ├── validations/
│   │   └── items.ts                 + Zod schemas (shared base + one per content type)
│   └── constants/
│       └── item-types.ts            ~ add CONTENT_TYPE_BY_ITEM_TYPE, ITEM_TYPE_EDITOR, getItemTypeFromSlug
├── app/
│   └── items/
│       ├── layout.tsx               + wraps pages in AppShell (same as dashboard/profile)
│       └── [type]/
│           └── page.tsx             + list page for one type, plus ?item= drawer
├── components/
│   └── items/
│       ├── ItemList.tsx             + server: renders ItemCards for a type, empty state
│       ├── ItemListSkeleton.tsx     + Suspense fallback
│       ├── ItemDrawer.tsx           + client: Sheet that shows one item (view ↔ edit)
│       ├── ItemDrawerSlot.tsx       + server: reads ?item=, loads the item, renders ItemDrawer
│       ├── ItemDetail.tsx           + view mode: header, meta, ItemContentView, actions
│       ├── ItemForm.tsx             + client: shared create/edit form (useActionState)
│       ├── ItemContentField.tsx     + client: picks the content input by content type
│       ├── ItemContentView.tsx      + picks the content renderer by content type
│       ├── fields/
│       │   ├── TextContentField.tsx     code / markdown / plain textarea + optional language
│       │   ├── UrlContentField.tsx      URL input
│       │   └── FileContentField.tsx     upload input (blocked until R2 is set up)
│       ├── views/
│       │   ├── CodeView.tsx             snippet, command
│       │   ├── MarkdownView.tsx         note, prompt
│       │   ├── LinkView.tsx             link
│       │   ├── FileView.tsx             file
│       │   └── ImageView.tsx            image
│       ├── NewItemDialog.tsx        + client: create flow (type picker → ItemForm)
│       ├── DeleteItemDialog.tsx     + client: AlertDialog confirm → deleteItem
│       └── ItemQuickActions.tsx     + client: favorite / pin toggles
├── components/dashboard/ItemCard.tsx  ~ becomes a Link to ?item=<id> (reused by ItemList)
├── components/layout/TopBar.tsx       ~ "New Item" button opens NewItemDialog
└── proxy.ts                           ~ add "/items/:path*" to the matcher
```

`ItemCard` stays in `components/dashboard/` at first so the change stays small. Move it to `components/items/` once both the dashboard and the list page use it.

---

## 3. Routing: `/items/[type]`

### URL → type

The sidebar already links to `/items/<name>s` (`getItemTypeHref`), so the route segment is the **plural slug**: `snippets`, `prompts`, `commands`, `notes`, `files`, `images`, `links`.

Add the inverse of `getItemTypeHref` to `src/lib/constants/item-types.ts`:

```ts
// "snippets" → "snippet", unknown → null
export function getItemTypeFromSlug(slug: string): ItemTypeName | null
```

### Page shape

The page follows the dashboard and profile pattern for Cache Components (`cacheComponents: true` in `next.config.ts`): a static shell outside Suspense, then request-time data inside it. Item data is per-user, so the content always renders at request time (`connection()` + `auth()`, as in `src/app/profile/page.tsx`).

```tsx
// src/app/items/[type]/page.tsx (sketch)
export function generateStaticParams() {
  return Object.keys(ITEM_TYPE_ICONS).map((name) => ({ type: `${name}s` }));
}

export default async function ItemTypePage({ params, searchParams }: PageProps<"/items/[type]">) {
  const { type: slug } = await params;            // known at build via generateStaticParams
  const typeName = getItemTypeFromSlug(slug);
  if (!typeName) notFound();                      // before any Suspense, so it's a real 404

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <ItemTypeHeader typeName={typeName} />      {/* icon, label, "New <type>" button */}
      <Suspense fallback={<ItemListSkeleton />}>
        <ItemList typeName={typeName} />          {/* connection() + auth() + getItemsByType */}
      </Suspense>
      <Suspense fallback={null}>
        <ItemDrawerSlot searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
```

Key points:

- **`generateStaticParams` lists the 7 slugs**, so `params` resolves at build time and the header can be part of the prerendered shell.
- **`notFound()` runs before any Suspense boundary.** Once a fallback streams, the response is committed as 200 (per the Next.js streaming docs), so a bad slug like `/items/foo` has to fail first.
- **Custom types later:** `getItemTypeFromSlug` is the only place that needs to change (look up the user's `ItemType` rows instead of the constant), and the page's `params` handling moves inside Suspense for slugs that aren't known at build time.
- **Auth:** add `"/items/:path*"` to the `src/proxy.ts` matcher. `ItemList` still checks `session.user.id` itself, as the profile page does.
- **Layout:** `src/app/items/layout.tsx` renders `<AppShell>{children}</AppShell>`, same as `dashboard/layout.tsx`.

### Item detail: the `?item=<id>` drawer

The spec calls for a slide-in drawer for viewing and editing items (`context/screenshots/dashboard-ui-drawer.png`, "Drawer animations"). The drawer is driven by a **search param** rather than a separate route or client-side fetching:

- `ItemCard` links to `?item=<id>` on the current page (dashboard or `/items/[type]`).
- `ItemDrawerSlot` (server) awaits `searchParams`. If `item` is set, it loads the item with `getItemById(userId, id)` and renders `<ItemDrawer item={...} />`. A missing item or one owned by someone else renders nothing.
- `ItemDrawer` (client) is a shadcn `Sheet`, open whenever it has an item. Closing it calls `router.replace` without the `item` param.

Why: reads stay in server components through `lib/db` (no read actions), item links can be shared and survive a refresh, and the dashboard reuses the same slot by adding one `<ItemDrawerSlot>` to its page.

---

## 4. Data fetching: `src/lib/db/items.ts`

Server components call these directly. Every function takes **`userId`** from the session and filters by it. That makes the query the ownership check, as in `src/lib/db/profile.ts`.

| Function | Returns | Used by |
| --- | --- | --- |
| `getItemsByType(userId, typeName)` | `ItemSummary[]`, pinned first, then `updatedAt desc` | `ItemList` |
| `getItemById(userId, id)` | `ItemDetail \| null` | `ItemDrawerSlot` |
| `getPinnedItems`, `getRecentItems`, `getItemStats`, `getSystemItemTypes` | existing | dashboard, sidebar |

`ItemDetail` extends `ItemSummary` with what the drawer and edit form need:

```ts
export interface ItemDetail extends ItemSummary {
  contentType: ContentType;
  content: string | null;
  language: string | null;
  url: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  itemTypeId: string;
  createdAt: Date;
  collections: { id: string; name: string }[];
}
```

Lists select only `ITEM_SUMMARY_SELECT`, so large `content` isn't sent for every card. Only `getItemById` loads content.

> The existing dashboard queries take an `email` that defaults to `DEMO_USER_EMAIL`. New queries should take `userId` from the start. Moving the dashboard queries to the session user is a separate change.

---

## 5. Mutations: `src/actions/items.ts`

One `"use server"` file. Every action does the same steps in the same order:

```
auth() → session.user.id        (no user → { success: false, error: SIGNED_OUT_ERROR })
Zod parse                        (failure → { success: false, fieldErrors })
ownership / reference checks     (item, itemType and collectionIds must belong to the user or be system types)
Prisma write                     (in try/catch → { success: false, error: GENERIC_ERROR })
revalidatePath(...)
return { success: true, data }
```

| Action | Signature | Notes |
| --- | --- | --- |
| `createItem` | `(prev, formData) → ItemFormState` | Used with `useActionState`. Looks up `itemTypeId` (system or the user's own), derives `contentType`, validates the content fields for that content type, connects or creates tags, links collections. Returns `{ id }`. |
| `updateItem` | `(prev, formData) → ItemFormState` | Same validation. `itemTypeId` can't change after creation, so `contentType` is stable. Replaces tags (`set` + `connectOrCreate`) and collection links in a transaction. |
| `deleteItem` | `(id) → ActionResult` | `deleteMany({ where: { id, userId } })`. A count of 0 means "not found". Cascades remove `ItemCollection` rows. Will also delete the R2 object once uploads exist. |
| `toggleItemFavorite` | `(id, value) → ActionResult` | `updateMany({ where: { id, userId }, data: { isFavorite } })` |
| `toggleItemPinned` | `(id, value) → ActionResult` | Same, for `isPinned`. |

**How the action stays type-agnostic:** it never branches on the type name. It maps the type to a content type (`CONTENT_TYPE_BY_ITEM_TYPE`, moved from `prisma/seed.ts` into `src/lib/constants/item-types.ts`) and picks the schema for that content type. Adding an eighth text type needs no change to the action.

**Ownership:** `id` and `userId` go into the same `where` (`updateMany`/`deleteMany`, or `findFirst` before an update that needs relations), so a user can't change another user's item by guessing an id. Collection ids are checked with `collection.count({ where: { id: { in }, userId } })`.

**Revalidation:** pages already render per request (`connection()`), so `revalidatePath` mainly refreshes the client router cache. Item changes affect the list page, the dashboard (pinned, recent, stats), and sidebar counts and collection dots, which live in the shared layout. The simplest correct call is `revalidatePath("/", "layout")`. Switch to narrower paths or tags if this becomes expensive.

**Out of scope for now (hook points only):** the free-tier 50-item limit and Pro gating for file and image. The spec says all features are open during development. When they're added, both checks go in `createItem` right after auth, not in components.

---

## 6. Validation: `src/lib/validations/items.ts`

A shared base plus one schema per content type, combined as a discriminated union. This is the server-side guarantee that the right field is filled in, since every content field in `Item` is nullable (see `docs/item-types.md`).

```ts
const itemBaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20).default([]),
  collectionIds: z.array(z.string()).max(50).default([]),
});

export const itemInputSchema = z.discriminatedUnion("contentType", [
  itemBaseSchema.extend({ contentType: z.literal("TEXT"), content: z.string().min(1), language: z.string().max(40).optional() }),
  itemBaseSchema.extend({ contentType: z.literal("URL"),  url: z.url() }),           // http(s) only
  itemBaseSchema.extend({ contentType: z.literal("FILE"), fileUrl: z.url(), fileName: z.string(), fileSize: z.number().int().positive() }),
]);
```

The action sets `contentType` from the item type, not from the client, and parses the form data with it. Fields that don't belong to the content type are written as `null`. The client form imports the same schema for instant feedback, as `RegisterForm` does with `registerSchema`.

---

## 7. Where type-specific logic lives

Everything type-specific comes from one config map in `src/lib/constants/item-types.ts`:

```ts
export const ITEM_TYPE_EDITOR: Record<ItemTypeName, {
  contentType: "TEXT" | "FILE" | "URL";
  editor?: "code" | "markdown";        // TEXT only
  showLanguage?: boolean;              // TEXT only
  defaultLanguage?: string;
}> = {
  snippet: { contentType: "TEXT", editor: "code", showLanguage: true },
  command: { contentType: "TEXT", editor: "code", showLanguage: true, defaultLanguage: "bash" },
  prompt:  { contentType: "TEXT", editor: "markdown" },
  note:    { contentType: "TEXT", editor: "markdown" },
  file:    { contentType: "FILE" },
  image:   { contentType: "FILE" },
  link:    { contentType: "URL" },
};
```

`CONTENT_TYPE_BY_ITEM_TYPE` can be derived from this map, so there's one place to edit.

| Concern | Lives in | Driven by |
| --- | --- | --- |
| Icon, color, label, href, PRO badge | existing constants | type name |
| Which input the form shows | `ItemContentField` | `contentType` → `TextContentField` / `UrlContentField` / `FileContentField` |
| Code vs Markdown editor, language picker | `TextContentField` | `editor`, `showLanguage`, `defaultLanguage` |
| How content is rendered | `ItemContentView` | type name → `CodeView` / `MarkdownView` / `LinkView` / `FileView` / `ImageView` |
| Copy button (snippet, command, prompt) | `ItemDetail` | `contentType === "TEXT"` |
| Which fields are required | Zod union | `contentType` |
| Writing to the DB | `actions/items.ts` | nothing type-specific |

---

## 8. Component responsibilities

| Component | Kind | Responsibility |
| --- | --- | --- |
| `app/items/[type]/page.tsx` | server | Resolve slug → type, `notFound()` for unknown slugs, render header, list and drawer slot inside Suspense. |
| `ItemList` | server | `connection()` + `auth()`, `getItemsByType`, render `ItemCard`s or an empty state with a "New <type>" button. |
| `ItemCard` (existing) | server | Summary card with type icon and color. Becomes a `Link` to `?item=<id>`. |
| `ItemDrawerSlot` | server | Read `?item=`, `getItemById`, render `ItemDrawer` or nothing. |
| `ItemDrawer` | client | `Sheet` open while it has an item. Switches between `ItemDetail` and `ItemForm` (edit). Closes by removing `?item=`. |
| `ItemDetail` | client | Title, type badge, tags, collections, dates, `ItemContentView`, copy button, `ItemQuickActions`, Edit and Delete buttons. |
| `ItemContentView` | server-safe | Switches on type name to the right view. No data fetching. |
| `ItemForm` | client | Shared create/edit form with `useActionState(createItem \| updateItem)`. Base fields (title, description, tags, collections) plus `ItemContentField`. Shows `fieldErrors` inline and errors as toasts. Uses `useId` for field ids (Next keeps previous routes mounted). |
| `ItemContentField` | client | Switches on `contentType` to the right input component. |
| `NewItemDialog` | client | Opened from the TopBar "New Item" button or the list header. Step 1 picks the type (skipped when opened from `/items/[type]`), step 2 is `ItemForm`. On success: toast, close, open the new item via `?item=`. |
| `DeleteItemDialog` | client | `AlertDialog` confirm → `deleteItem` → toast, close drawer. |
| `ItemQuickActions` | client | Favorite and pin toggles with `useOptimistic`, calling the toggle actions. |

---

## 9. Request flows

**View a list:** sidebar link `/items/snippets` → proxy checks the session → page resolves `snippet` → shell renders → `ItemList` streams in.

**Open an item:** click a card → `?item=abc` → `ItemDrawerSlot` loads `getItemById(userId, "abc")` → `ItemDrawer` slides in.

**Create:** New Item → pick type → `ItemForm` submits → `createItem` (auth → derive contentType → Zod → write → revalidate) → toast, redirect to `?item=<newId>`.

**Edit:** drawer → Edit → `ItemForm` with defaults → `updateItem` → drawer returns to view mode with fresh data.

**Delete:** drawer → Delete → confirm → `deleteItem` → toast, drawer closes, list refreshes.

---

## 10. Dependencies and open decisions

- **shadcn components to add:** `textarea`, `select`, and possibly `tabs` (Sheet, Dialog, AlertDialog, Badge, Input and Label are already installed).
- **Syntax highlighting and Markdown:** the spec requires both, but no library is installed yet. Choose before building `CodeView` and `MarkdownView` (for example Shiki, which can run in server components, and `react-markdown`). That choice is its own decision.
- **File and image items:** blocked on the Cloudflare R2 step (spec step 10). Until then `FileContentField` is disabled and the File and Images pages show an empty state. Upload goes through an API route (spec: "file uploads with progress tracking"), which returns `fileUrl`, `fileName` and `fileSize` for `createItem`.
- **Tags are global** (`Tag.name` is unique across all users). `connectOrCreate` by name works, but tag lists and tag search must always be scoped through the user's items.
- **Pagination:** not needed while free users are capped at 50 items. Add cursor pagination to `getItemsByType` before Pro launch.
- **Suggested build order:** constants and validations → `lib/db` queries → list route and proxy → drawer (view) → `createItem` + form for text and link types → update, delete and toggles → views with highlighting and Markdown → file and image once R2 exists.
