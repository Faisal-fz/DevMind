# Item Types

DevMind has 7 **system item types**. Every item belongs to exactly one type (`Item.itemTypeId` → `ItemType`). The type decides the item's icon, color, which content fields it uses, and whether it is a Pro feature.

Sources: `context/project-overview.md`, `prisma/schema.prisma`, `prisma/seed.ts`, `prisma/seed-data.ts`, `src/lib/constants/item-types.ts`, `src/app/globals.css`, `src/components/dashboard/ItemCard.tsx`, `src/components/layout/SidebarTypeList.tsx`, `src/lib/db/items.ts`.

> The research prompt lists `src/lib/constants.tsx` as a source. That file doesn't exist; the constants live in `src/lib/constants/item-types.ts`.

---

## Quick reference

| Type    | Icon (Lucide) | Hex       | Color   | Content type | Route             | Pro |
| ------- | ------------- | --------- | ------- | ------------ | ----------------- | :-: |
| snippet | `Code`        | `#3b82f6` | blue    | `TEXT`       | `/items/snippets` |     |
| prompt  | `Sparkles`    | `#8b5cf6` | purple  | `TEXT`       | `/items/prompts`  |     |
| command | `Terminal`    | `#f97316` | orange  | `TEXT`       | `/items/commands` |     |
| note    | `StickyNote`  | `#fde047` | yellow  | `TEXT`       | `/items/notes`    |     |
| file    | `File`        | `#6b7280` | gray    | `FILE`       | `/items/files`    | ✅  |
| image   | `Image`       | `#ec4899` | pink    | `FILE`       | `/items/images`   | ✅  |
| link    | `Link`        | `#10b981` | emerald | `URL`        | `/items/links`    |     |

The order above is the canonical display order (the key order of `ITEM_TYPE_ICONS`, used by `getItemTypeOrder`).

---

## Per-type details

### 🔷 Snippet

- **Icon / color:** `Code`, `#3b82f6` (blue)
- **Purpose:** Reusable code: hooks, utilities, components, config files (e.g. GitHub Actions YAML).
- **Content type:** `TEXT`
- **Key fields:** `content` (the code), `language` (syntax highlighting, e.g. `typescript`, `yaml`), `title`, `description`
- **Seed examples:** "useDebounce and useLocalStorage hooks", "GitHub Actions CI for Next.js"

### 🟣 Prompt

- **Icon / color:** `Sparkles`, `#8b5cf6` (purple)
- **Purpose:** AI prompts, system messages and workflow templates. Seed prompts use `{{code}}`-style placeholders.
- **Content type:** `TEXT`
- **Key fields:** `content` (prompt text), `title`, `description`. `language` is not set in seed data.
- **Seed examples:** "Code review prompt", "Refactoring assistant prompt"

### 🟠 Command

- **Icon / color:** `Terminal`, `#f97316` (orange)
- **Purpose:** Shell one-liners and CLI commands (git, docker, npm, deploy steps).
- **Content type:** `TEXT`
- **Key fields:** `content` (usually a single line), `language` (seeded as `bash`), `title`, `description`
- **Seed examples:** "git reset --soft HEAD~1", "lsof -ti :3000 | xargs kill -9"

### 🟡 Note

- **Icon / color:** `StickyNote`, `#fde047` (yellow)
- **Purpose:** Free-form Markdown notes: explanations, course notes, docs.
- **Content type:** `TEXT`
- **Key fields:** `content` (Markdown), `title`, `description`
- **Seed examples:** none yet (no note items in `seed-data.ts`)

### ⚫ File (Pro)

- **Icon / color:** `File`, `#6b7280` (gray)
- **Purpose:** Uploaded documents, such as context files and templates. Stored in Cloudflare R2.
- **Content type:** `FILE`
- **Key fields:** `fileUrl` (R2 URL), `fileName` (original filename), `fileSize` (bytes), `title`, `description`
- **Seed examples:** none (uploads not implemented yet)

### 🩷 Image (Pro)

- **Icon / color:** `Image`, `#ec4899` (pink)
- **Purpose:** Uploaded images: screenshots, diagrams, design references. Stored in Cloudflare R2.
- **Content type:** `FILE`
- **Key fields:** `fileUrl`, `fileName`, `fileSize`, `title`, `description`
- **Seed examples:** none (uploads not implemented yet)

### 🟢 Link

- **Icon / color:** `Link`, `#10b981` (emerald)
- **Purpose:** Bookmarked URLs: docs, tools, references.
- **Content type:** `URL`
- **Key fields:** `url`, `title`, `description`
- **Seed examples:** "Docker documentation", "shadcn/ui", "Lucide Icons"

---

## Classification: text vs file vs URL

`Item.contentType` is the `ContentType` enum (`TEXT | FILE | URL`). It is stored on each item, not on the type, so it has to be derived from the type when an item is created. Today that mapping only exists in `prisma/seed.ts` (`CONTENT_TYPE_BY_ITEM_TYPE`).

| Content type | Types                          | Fields used                       | Unused fields (null)                                     |
| ------------ | ------------------------------ | --------------------------------- | -------------------------------------------------------- |
| `TEXT`       | snippet, prompt, command, note | `content`, `language` (optional)  | `fileUrl`, `fileName`, `fileSize`, `url`                 |
| `FILE`       | file, image                    | `fileUrl`, `fileName`, `fileSize` | `content`, `language`, `url`                             |
| `URL`        | link                           | `url`                             | `content`, `language`, `fileUrl`, `fileName`, `fileSize` |

Nothing in the schema enforces these combinations. All content fields are nullable, so the item CRUD validation (Zod) will need to require the right field for each content type.

---

## Shared properties

Every item, whatever its type, has:

| Field                     | Notes                                                     |
| ------------------------- | --------------------------------------------------------- |
| `id`                      | cuid                                                      |
| `title`                   | required                                                  |
| `description`             | optional text, shown as the card subtitle                 |
| `isFavorite`              | star on the card                                          |
| `isPinned`                | shows in the dashboard "Pinned" section, pin icon on card |
| `tags`                    | many-to-many with `Tag` (relation `ItemTags`)             |
| `collections`             | many-to-many via `ItemCollection` (with `addedAt`)        |
| `createdAt` / `updatedAt` | `updatedAt` is the date on cards and the sort for recents |
| `userId`                  | owner; cascade delete with user                           |
| `itemTypeId`              | the type                                                  |

`ItemType` itself has `name`, `icon` (Lucide name as a string), `color` (hex), `isSystem`, and nullable `userId`. System types have `isSystem = true` and `userId = null`. `@@unique([name, userId])` is meant for future per-user custom types. Postgres treats NULLs as distinct, so it does not stop duplicate system types, which is why the seed looks them up with `findFirst` by name instead of upserting.

A `Collection` can also point to a type through `defaultTypeId` (planned "default type" for new items in that collection).

---

## Display differences

Type styling comes from the constants in `src/lib/constants/item-types.ts`, which map each type name to a Lucide component and to Tailwind classes backed by the `--color-<type>` theme variables in `src/app/globals.css`:

| Constant                  | Example (snippet)  | Used for                                       |
| ------------------------- | ------------------ | ---------------------------------------------- |
| `ITEM_TYPE_ICONS`         | `Code`             | icon component                                 |
| `ITEM_TYPE_TEXT_COLORS`   | `text-snippet`     | icon color (cards, sidebar)                    |
| `ITEM_TYPE_BORDER_COLORS` | `border-l-snippet` | colored left border on item/collection cards   |
| `ITEM_TYPE_BG_COLORS`     | `bg-snippet/10`    | tinted icon tile on item cards                 |
| `ITEM_TYPE_DOT_COLORS`    | `bg-snippet`       | colored dot next to recent sidebar collections |

The DB columns `ItemType.icon` and `ItemType.color` are seeded but **not read by the UI**. Components match on `ItemType.name` instead. Unknown names (via `isItemTypeName`) fall back to the `File` icon, a muted background and the default border.

Where types appear today:

- **Item cards** (`ItemCard.tsx`): left border, tinted icon tile and colored icon per type. The card layout is the same for every type; it doesn't render content, URL or file info yet.
- **Sidebar** (`SidebarTypeList.tsx`): system types in canonical order with colored icon, plural label (`getItemTypeLabel` → "Snippets"), item count, and link to `/items/<type>s` (`getItemTypeHref`). File and Image show an outline **PRO** badge (`isProItemType`). On the collapsed icon rail only the icons show.
- **Collection cards / sidebar collections:** border color and dot come from the collection's most-used item type. Cards also list the type icons in the collection.
- **Profile stats:** per-type item counts.

Planned per-type rendering from the project overview (not built yet): syntax highlighting for snippets/commands (`language`), a Markdown editor for text types, file upload for file/image, and image previews. The `/items/[type]` routes don't exist yet.

---

## Pro gating

`file` and `image` are Pro-only (`PRO_ITEM_TYPES` in `src/lib/constants/item-types.ts`). Right now that only affects the sidebar badge. Per the project overview, all users can use every feature during development, and gating is enabled before launch.
