# DevMind

A developer knowledge hub for snippets, commands, prompts, notes, files, images, links and custom types.

## Context Files

Read the following to get the full context of the project:

- @context/project-overview.md
- @context/coding-standards.md
- @context/ai-interaction.md
- @context/current-feature.md

## Commands

- `npm run dev` — dev server at http://localhost:3000
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`, using `eslint-config-next`)
- `npm test` — Vitest in watch mode
- `npm run test:run` — run unit tests once (server actions and utilities only)

## Neon Database (MCP)

When using the Neon MCP tools, always use these IDs unless I say otherwise:

- **Project:** DevMind — `project_id: raspy-haze-22373972`
- **Default branch for queries:** `development` — `branch_id: br-late-king-bdfkmrda`
- **Production branch:** `production` — `branch_id: br-curly-smoke-bde8q3i7` (read-only unless I explicitly ask)
- **Database:** `neondb`

Rules:

- Always pass `project_id` and `branch_id` explicitly. If `branch_id` is left out, the query runs on the default branch, which is production.
- Never run destructive SQL (DELETE, DROP, TRUNCATE, UPDATE) or schema changes through MCP. Schema changes go through `npx prisma migrate dev`.
- Table names are snake_case (`users`, `items`, `item_types`, `collections`, `item_collections`, `tags`). Column names are camelCase, so quote them: `"userId"`, `"isFavorite"`, `"createdAt"`.


