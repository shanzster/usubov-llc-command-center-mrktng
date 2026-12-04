# Marketing Command Center

Organic social hub for the Usubov LLC / Nova Miami LLC brand portfolio: 15 brands, three sub-accounts each (Instagram, TikTok, Facebook), manual posting through Publish kits, an authenticity score per account, and a weekly report. No ads, no store integrations. Originally built from `Marketing Command Center Spec.md`, then refocused on organic social only.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint
```

## What's in it (MVP, manual entry)

| Section | Route | Notes |
|---|---|---|
| Home dashboard | `/` | Today's 3-slot queue per brand, this week's output, followers and growth, reach, content mix and authenticity per brand, alerts, tasks by owner |
| Brand hub | `/brands`, `/brands/:id` | Folder per brand; inside, three sub-account folders (Instagram, TikTok, Facebook; Pinterest optional). Market settings, guidelines, store + social links (login *references* only), posts and creatives for that brand only, store health |
| Sub-account workspace | `/brands/:id/:platform` | Queue with a **Publish kit** per post (copy caption, download creatives, platform limits, checklist, mark posted), profile + bio + link, setup checklist, hashtag sets, follower log with growth, posting consistency, creatives used |
| Content calendar | `/calendar` | Month / week / day, filters, Idea → Drafting → Ready → Scheduled → Posted, auto-fill 3-a-day slots, campaign markers |
| Creatives | `/creatives` | Brand folder cards, bulk drag-and-drop upload (files stored in IndexedDB), tags, multi-select, Product Highlight Packages, duplicate-image check across brands (SHA-256) |
| Newsletter | `/newsletter` | 17 operator briefs (5 issues) distilled from the AB Inner Circle knowledge base with "apply to our brands" actions that become tasks, plus a live RSS feed of e-commerce / ads news with saved items |
| Prompts & templates | `/library` | Higgsfield prompt frameworks, per-brand caption templates, Canva links, photography direction |
| Authenticity | `/authenticity` | Scoreboard of every sub-account on 20 authenticity signals, content-mix tracker (product under 50%, lifestyle 25%+, behind-the-brand 10%+, community 10%+), per-account checklist, and the organic playbook |
| Social accounts | `/social` | Brand × platform grid, status, followers, last post, new-account setup checklist |
| Tasks & requests | `/tasks` | Kanban (drag and drop), owner, brand, due date; cross-person requests show in the other's queue |
| Reports | `/reports` | Weekly report for all brands or one brand: output vs plan per sub-account, followers and change, reach and engagement rate, engagement actions, content mix, authenticity, top posts, next week queued. Print to PDF or copy as text |
| Settings | `/settings` | User switch, JSON export/import, activity log |

## Working without Shopify or API access

Nothing in the app needs store, ads or API access. Posting is manual by design: open a post's Publish kit, copy the caption, download the creative, post it on the platform, then mark it posted. Followers, reach, engagement and weekly engagement actions are logged by hand on each sub-account; the dashboard, alerts and reports run off those entries. Oaklynwear is flagged "manual only" because no Meta token is available; every other brand has admin access and can be connected to auto-posting later (needs a small server for tokens and public creative URLs).

## Hard rules enforced in the app

- A post must have exactly one brand.
- Captions cannot be reused across brands (blocked on save).
- Only the post's own brand's assets can be attached; switching brand drops attached assets.
- Uploading the same image under a second brand is flagged.
- A post cannot be Scheduled or Posted until all six pre-publish checks are ticked.
- Login fields reject anything that looks like a password.
- Brand market settings (currency, language, spelling, sizing) appear on every editor.

## Data

Metadata lives in the browser's localStorage (key `mcc_state_v1`); creative files and thumbnails live in IndexedDB (`mcc_assets`). Use Settings → Export JSON for a metadata backup and keep originals in Drive/Canva. Shopify, Google Ads/GMC and social publishing integrations are Phase 2+ and need a backend.

## Newsletter feeds

RSS feeds are fetched through a small proxy in `vite.config.js` (`/api/feed?url=`) that runs with `npm run dev` and `npm run preview`. If you deploy the built `dist/` to static hosting, add an equivalent serverless endpoint at `/api/feed`; otherwise the page falls back to a public CORS relay, which is less reliable.

## Design

Light, minimal, luxury-leaning: Inter for UI, Instrument Serif for page titles, JetBrains Mono for card titles. Grey canvas with a floating white frame, folder cards with a tab, media cards with a notch menu, pill filters, Ctrl+K global search.

## Structure

```
src/
  context/AppContext.jsx   state, persistence, activity log, permissions
  data/brands.js           brand portfolio + constants
  data/seed.js             initial data (accounts, prompts, a few sample items)
  hooks/useDerived.js      queue, performance and alert calculations
  utils/rules.js           the hard rules and checklists
  components/              shared UI, icons, PostEditor, TaskEditor, SearchPalette, Thumb
  services/assetStore.js   IndexedDB storage for creative files
  services/feeds.js        RSS/Atom fetching and parsing
  data/briefs.js           newsletter operator briefs
  pages/                   one file per section
  layouts/AppLayout.jsx    sidebar + user switcher
```


## Brand guidelines, store catalogue, and Claude

- **Guidelines tab** on each brand: logo (upload or link), colours, a luxury font pairing with live preview, voice (tone, personality, audience, positioning, words we use and never use, caption style, emoji policy, CTA and hashtag style, sample captions), visual direction (photography, models and settings, composition, colour use, do and don't). Everything compiles into a **brand brief** (`src/utils/brief.js`) you can copy or download as Markdown. One claude.ai Project per brand with that brief as instructions keeps designs consistent and isolated.
- **Store tab**: reads the brand's public Shopify product list (`/products.json`, no login) through the dev proxy, shows every product with its photos, and imports selected images straight into that brand's Creatives (hashed, thumbnailed, duplicate-checked against other brands). The full list is cached in IndexedDB; a short summary (titles and prices) is kept in app state so Claude knows the catalogue. Password-protected stores cannot be read this way.
- **Ask Claude** (brand hub header, and inside the post editor): captions, critiques, weekly plans, bios, Higgsfield image prompts, hashtag sets, story ideas. Each call sends only that brand's brief, bios and catalogue summary, plus up to three attached creatives. Provider (`src/services/claude.js`):
  1. **Artifact runtime**: when the app is published as a Claude artifact, `window.claude.use('sample')` routes calls through the viewer's claude.ai account. No key.
  2. **Anthropic API**: an API key from console.anthropic.com entered in Settings. Stored only in this browser's localStorage, never in exports. Default model Claude Opus 5.5 with medium effort and server-side refusal fallback; Sonnet 5.5 and Haiku 5.5 selectable.
  A claude.ai subscription cannot be used as an API key.
- Dev proxies in `vite.config.js`: `/api/feed?url=` (text, feeds and products.json) and `/api/fetch?url=` (binary, store images). Production needs equivalent serverless endpoints.


## Sign-in, founder persona, feed and website previews

- **Login page** (`/login`): dark glass card over a monochrome portrait. Sean and Ramal each set a passcode on first use; passcodes are SHA-256 hashed with a salt and stored only in the browser (`src/services/auth.js`). "Remember me" keeps the session in localStorage, otherwise it ends with the tab. Owners can reset all passcodes under Settings. This is a convenience lock for shared machines, not server security.
- **Founder tab** per brand: the person behind the brand (name, age, role, city, story, values, voice, signature phrases, a normal day, avatar). It feeds the brand brief and a "Post as <name>" preset in Ask Claude. Usage can be "brand character" (voice and stories, avatar used sparingly) or "public founder" (a real person's photo). Oaklynwear ships with Oaklyn, 29, and an editorial portrait at `public/personas/oaklynwear.jpg`.
- **Stores page** (sidebar): one brand at a time, with the owner line, website preview, feed preview and catalogue side by side. The brand hub keeps Overview, Guidelines, Founder, Links, Content and Creatives.
- **Feed preview** (Stores page): how the account will look. Instagram grid (4:5), TikTok grid (9:16) or Facebook list, with profile header, bio, highlights, posted vs scheduled (dashed), format icons, and empty "next slot" cells.
- **Website preview** (Stores page): Shopify storefronts refuse to be embedded (`frame-ancestors 'none'`), so the app renders a storefront mock from the brand identity and catalogue, and can take a live screenshot through microlink.io (free tier, cached in IndexedDB).
