@AGENTS.md

## Project: GeSFi v2026

TypeScript rewrite of a PHP personal finance app. The MariaDB database is **not migrated** — the PHP app runs in parallel against the same schema.

## Critical gotchas

### Prisma v7 + MariaDB adapter
- No `url` field in `schema.prisma` datasource — runtime connection is handled by `@prisma/adapter-mariadb` in `src/lib/prisma.ts`; CLI uses `prisma.config.ts`.
- `new PrismaClient()` requires `{ adapter }` argument.
- After any schema change, run `npx prisma generate`.

### TINYINT(1) boolean coercion
- The MariaDB driver returns `TINYINT(1)` columns as **strings** from `$queryRaw`, not JS numbers or booleans.
- `record_type` stores meaningful codes (10 = credit, 12 = income, 22 = expense). In `$queryRaw`, use `CAST(record_type AS UNSIGNED)` and then `Number()` in JS — never compare with `===` on the raw value.
- For columns that must stay boolean in JS (`confirmed`, `marked_as_deleted`), use `!== 0` after `Number()`.
- Even after casting in SQL, the driver may return the value as a string `"12"` rather than number `12`. Always coerce with `Number()` before strict equality checks.

### Next.js 16
- Middleware file is `src/proxy.ts` with `export { auth as proxy }` — not `middleware.ts`.
- `buttonVariants` from shadcn is client-only; use inline Tailwind in server components.

### Server → Client boundary
- Prisma `Decimal` fields crash Client Components. Always serialize: `Number(a.CALC_balance)`.
- Never import server components (that use Prisma/server-only) from client components. Use the children/props pattern instead.

### shadcn/ui
- Built on `@base-ui/react`, not Radix UI — no `asChild` prop.

### i18n (next-intl v4)
- Pathless mode — URLs stay as `/accounts/…`, no locale prefix.
- All strings in `messages/fr.json`. Namespaces match component names.
- Server components: `const t = await getTranslations("Namespace")` from `next-intl/server`.
- Client components: `const t = useTranslations("Namespace")` from `next-intl`.
- Adding a language: create `messages/xx.json`, update `src/i18n/request.ts`.

## Record type codes

| `record_type` | Meaning | Tile display |
|---|---|---|
| 10 | Credit / transfer in | blue + |
| 12 | Income | blue + |
| 20 | Transfer out (debit side) | red − |
| 22 | Expense / debit | red − |
| 30 | Valorisation snapshot (placements only) | — |
| 40 | Placement revenue | — (income field carries the amount; `amount` = 0) |

Transfer always creates two records sharing a `record_group_id`: type 20 on the source account, type 10 on the destination.

Placement Dépôt creates type 20 on the source compte (debit date) + type 10 on the placement (effective date, `amount_invested` field).
Placement Revenu creates type 40 on the placement (`income` = amount, `amount` = 0) + type 12 on the target compte.

## Account types

| `bf_account.type` | Meaning |
|---|---|
| 1 | Compte courant / épargne |
| 3 | Compte duo (shared) |
| 10 | Placement (investment) — tabular view, valorisation-based header |

## Charts
- `recharts` is installed. Use `"use client"` components for all chart rendering.
- Pass serialized data from server components as props — never import Prisma into client chart components.
- For placement rendement charts: Y axis clamped to ±100% by clamping data values before passing to recharts (`Math.min/Math.max`), not via `allowDataOverflow` (not valid on `<Line>`).

## Client-side persistence
- User UI preferences (e.g. checkbox states) that don't need DB storage use `localStorage`.
- Key prefix: `gesfi:` (e.g. `gesfi:confirmed` for the confirmed checkbox in the new-transaction form).
- Always initialize via `useEffect` to avoid SSR mismatch.

## Placement view specifics
- `src/components/layout/placement-table.tsx` renders the tabular view for `account.type === 10`.
- Cumulative columns (Versement, Versement effectif, Rachat, Revenu) use SQL window functions — no `CALC_` fields.
- Rendement is computed in JS via a forward pass: tracks last valorisation snapshot + `Σ amount_invested − Σ withdrawal` since that snapshot, then `(estimated + Σ income + Σ withdrawal) / Σ versement − 1`.
- Sidebar shows the latest `value` from `record_type = 30` for placement accounts (live query, not `CALC_balance`).

## Editing transactions
- Route `src/app/(main)/accounts/[accountId]/edit/[recordGroupId]/` reuses `NewExpenseForm` via its `initialValues` + `serverAction` props. Only types 12/22 are editable.
- Update keeps `record_group_id` and the original `user_id`; lines are updated in place per category, cleared ones soft-deleted (`marked_as_deleted`), new ones created — all in one `prisma.$transaction`.
- `charge` is stored from the record author's point of view; the form shows it from the session user's. Convert with `100 - charge` when they differ.
- Tile actions (Modifier / Supprimer) live in `src/components/layout/transaction-actions-menu.tsx`; add future per-transaction actions there. The placement table still uses `DeleteButton`.

## About page (/about)
- Server component at `src/app/(main)/about/page.tsx`.
- Shows: git commit/branch/date/message (via `execSync`), Node.js version, NODE_ENV, DB host/port/name/user (from env vars), DB version (live query), session user/role, server time.
- Linked from sidebar via a small `Info` icon next to the GeSFi title.

## Auth
- Credentials provider with MD5 password hashing (`createHash("md5")`).
- Session carries `id`, `name`, `email`, `role` from `bf_user`.
- Dark theme forced via `dark` class on `<html>` in `src/app/layout.tsx`.
- Requires `AUTH_SECRET` and `AUTH_URL` env vars at runtime (Auth.js v5). On the self-hosted runner, `.env.local` is stored at `/home/github-runner/.env.local` and copied into the work directory by the deploy workflow.

## Deployment
- Self-hosted GitHub Actions runner. Workflow: checkout → `cp /home/github-runner/.env.local .env.local` → `npm ci` → `npx prisma generate` → `npm run build` → `sudo systemctl restart gesfi`.
- `.env.local` is never committed; it lives permanently at `/home/github-runner/.env.local` on the server.
