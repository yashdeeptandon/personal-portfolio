# Blog platform

End-to-end publishing system: a TipTap-based editor in the admin panel, a
MongoDB-backed content model, and server-rendered public pages with SEO,
sharing, RSS and scheduling.

## Architecture at a glance

```
Admin (client)                    Server                               Public (RSC)
──────────────                    ──────                               ────────────
EditorShell ─autosave PATCH─▶ /api/admin/blog/[id]  ──▶ Blog.draftJson
  (TipTap JSON)                 /[id]/publish|save ──▶ promoteDraft()
                                                       └─ deriveContent():
                                                          JSON → HTML → highlight
                                                          → sanitize → text/toc
                                                       Blog.contentJson/contentHtml/…
                                                       revalidateTag("blog", "blog:<slug>")
                                                                                 │
                                       src/lib/blog/queries.ts (unstable_cache) ◀┘
                                                 │
                              /blog, /blog/[slug], /blog/category/*, /blog/tag/*,
                              sitemap.xml, robots.txt, blog/feed.xml, opengraph-image
```

### Content model (`src/models/Blog.ts`)

| Field | Purpose |
|---|---|
| `contentJson` | **Source of truth.** TipTap document (schema in `src/lib/blog/extensions.ts`). |
| `draftJson` | Autosaved, not-yet-promoted edits. Never read publicly. Lets a live post be edited safely. |
| `contentHtml`, `contentText`, `toc`, `wordCount`, `readTime` | Derived by `deriveContent()` on save/publish/schedule. |
| `status` | `draft` → `scheduled` → `published` → `archived`. |
| `slug`, `previousSlugs`, `slugLocked` | Slug follows the title until first publish or manual edit; renames keep the old slug for 308 redirects. |
| `version` | Bumped on every save; `PATCH` with a stale `version` returns 409. |
| `coverImage {url, alt, caption}`, `seo {…}`, `featured`, `scheduledFor`, `notifiedAt`, `pendingNotify` | Metadata / workflow. |

Legacy `content` (HTML string) and `featuredImage` are kept read-only for old documents.

### Content pipeline (`src/lib/blog/content.ts`)

1. `assignHeadingIds` — deterministic `h-…` ids + TOC (H2–H4).
2. `generateHTML` (`@tiptap/html`, happy-dom) with the shared extension list. Unknown nodes throw → 422.
3. `highlightCodeBlocks` — lowlight (highlight.js `common` grammars) at save time; styled by the monochrome `.hljs-*` theme in `globals.css`.
4. `wrapTables` → `.table-wrap` for horizontal scrolling.
5. `sanitizeContentHtml` — `sanitize-html` strict allowlist: `https` images only, YouTube-only iframes, `javascript:` links unwrapped to `<span>`, external links get `rel="noopener noreferrer" target="_blank"`.

The public page renders `contentHtml` with `dangerouslySetInnerHTML` — this is the only place it is used for post bodies, and the HTML has already been sanitized.

### Editor (`src/components/admin/blog/editor/`)

TipTap v3. Shared schema lives in `src/lib/blog/extensions.ts` (server-safe); the client adds node views (`FigureView`, `CodeBlockView`), lowlight decorations, placeholders, character count and the slash menu (`@tiptap/suggestion` + Floating UI).

Blocks: H2–H4, lists, quote, pull quote, code (language picker), figure (upload/drop/paste → `/api/media`, caption, alt, align center/wide/left/right), table (resizable, row/col tools), YouTube, callouts (note/tip/warning/important), divider. Shortcuts: `/` blocks, selection → bubble toolbar, ⌘K link, ⌘S save, ⌘↵ publish/update, Esc exits focus mode.

**Adding a block type:** define the `Node` in `extensions.ts` (both `parseHTML` and `renderHTML`), add any node view in `extensions.client.ts`, add a slash item in `slash-command.ts`, allow its tags/attrs/classes in `SANITIZE_OPTIONS`, style it under `.prose-mono` in `globals.css`, and add a parity assertion in `tests/editor.test.tsx`.

### Autosave (`useAutosave.ts`)

1.5 s debounce, merges patches, flushes on tab hide/unload, retries with backoff when offline, stops on 409 (conflict banner → reload). A localStorage mirror (`blog-draft:<id>`) offers "Restore unsaved changes" after a crash.

### Publishing

* **Save / Update** — promote `draftJson` → `contentJson`, derive, keep status.
* **Publish** — readiness check (`getPublishBlockers`: title, content, excerpt ≥ 20 chars, category, cover alt), promote, `publishedAt`, lock slug, optional subscriber email.
* **Schedule** — same checks; `src/services/blog/scheduler.ts` flips due posts every 60 s (started from `src/instrumentation.ts`). Public caches revalidate within ≤ 2 min even if tag revalidation is unavailable from the ticker.
* **Unpublish / Archive / Duplicate / Delete** — `src/lib/blog/publish.ts`.

### API

Admin (all `withAdminAuth`): `GET/POST /api/admin/blog`, `GET/PATCH/DELETE /api/admin/blog/[id]`, `POST …/[id]/{publish,unpublish,schedule,save,duplicate}`, `GET …/slug-check`, `GET …/stats`, `GET …/taxonomy`.

Public (published only): `GET /api/blog`, `GET /api/blog/[slug]`, `POST /api/blog/[slug]/view` (cookie-deduped, bot-filtered, rate-limited), `GET/POST /api/blog/[slug]/like`.

### Public rendering

Pages are `force-dynamic` (search/pagination/preview come from the URL) and read through `unstable_cache` with tags `blog` and `blog:<slug>` (120 s / 300 s). Nothing touches MongoDB at build time — `sitemap.ts` and `feed.xml` fall back to static output if the DB is unreachable, so the Docker build (placeholder `MONGODB_URI`) succeeds.

Admin preview: `/blog/<slug>?preview=1&id=<id>` renders the *draft* body for a signed-in admin with `noindex`; anonymous visitors get a 404.

SEO: `generateMetadata` (title template, canonical, OG `article`, Twitter card), `BlogPosting` + `BreadcrumbList` JSON-LD, `sitemap.ts`, `robots.ts`, RSS at `/blog/feed.xml`, dynamic OG images (`next/og` with static WOFF fonts in `public/fonts/og/`).

### Indexes

`startBlogScheduler()` runs `Blog.syncIndexes()` once per boot so the weighted `blog_text` text index (title/excerpt/tags/contentText) replaces the legacy one — MongoDB allows a single text index per collection.

### Environment

`NEXT_PUBLIC_SITE_URL` (falls back to `NEXTAUTH_URL`) for absolute URLs; `BLOB_READ_WRITE_TOKEN` for image uploads. Both already exist in `.env.example`.

### Tests

`npm test` (vitest + mongodb-memory-server): content pipeline/XSS, admin + public API, scheduler, queries, editor ↔ server schema parity, autosave hook, share/TOC components. `npm run typecheck` runs `tsc --noEmit`.
