# Marketing Command Center: Context and Build Spec

> Read this before any work on the Marketing Command Center. It is the shared marketing hub for **Sean** (social media and content) and **Ramal** (owner, stores and ads) across a multi-brand Shopify fashion dropshipping portfolio.

---

## Part 1: Business context

### The business

- **Owner:** Ramal, based in Miami
- **Entities:** Usubov LLC and Nova Miami LLC (Florida)
- **Model:** Fashion dropshipping on Shopify. There is one standalone, boutique-style brand per store, and each brand targets one market.
- **Playbook:** AB Inner Circle
- **Revenue engine:** Google Performance Max (PMAX), fed by Google Merchant Center (GMC)
- **Role of social media:** Trust signals and brand legitimacy for GMC approval. It is **not** the main sales channel. Meta Ads may be added later.

### What dropshipping is

The store sells products it doesn't stock:

1. A customer buys on the Shopify store at the retail price.
2. The order goes to a supplier, who is paid the wholesale cost.
3. The supplier ships directly to the customer.
4. Profit = retail price − product cost − ad spend − fees, refunds and chargebacks.

**Strengths:** Low startup cost, no inventory risk, and fast testing of products and markets.
**Weak points:** Ad costs, supplier shipping times and quality, refunds and chargebacks, and payment holds. The biggest risk is **GMC compliance**: a "misrepresentation" (misrep) suspension shuts off Google traffic.

### Why compliance shapes everything

- Every store has to look and behave like a real, independent brand: original copy, accurate policies, real contact details, and consistent branding.
- **Store isolation:** Brands must never be linked to each other. That means no cross-posting, no shared content, no cross-links, and no reused captions or images between brands.
- Social accounts exist partly so that Google and customers see an active, legitimate brand.
- The Command Center must make isolation easy and mistakes hard.

### Brand portfolio

| Brand | Market | Focus | Tier |
|---|---|---|---|
| Oaklynwear | US | Flagship womenswear (modern, sleek) | 1 |
| LuxyAtelier | US | Womenswear | 1 |
| REDBARN APPAREL | US | Men's jackets, smart-casual | 1 |
| Nova Noir | US | Boots, Halloween costumes | 1 |
| RoselynAtelier | UK | Womenswear | 1 |
| NovaDesire | US | Sleepwear and loungewear | 2 |
| BellaMonza | UK | Womenswear | 2 |
| KHYLAN | UK | Men's smart streetwear | 2 |
| WEARANCHOR | UK | Men's | 2 |
| Ellen Ausley | AU | Race-day womenswear | 2 |
| ELLESWIM | AU | Poolside resort swimwear | 2 |
| SicilyAtelier | CA | Women's autumnwear | 2 |
| VASSOE | DK | Men's & women's | 2 |
| ALLEVAN | NL | Men's & women's | 2 |
| MENORVA | BE | Women's & men's | 2 |

Tier 1 = priority brands. Brands not listed as Tier 1 are marked Tier 2 here as a default; adjust as needed.

### Who does what

| | Sean | Ramal |
|---|---|---|
| Focus | Social content, brand identity, scheduling | Stores, PMAX/GMC, products, strategy |
| Cadence | 3 posts/day per brand account; 4 hrs/day, 5 days/week | Ad and store performance |
| Tools | Higgsfield (AI product photos), Canva, Adobe CC, CapCut, DaVinci | Shopify, Google Ads, GMC |

---

## Part 2: What the Command Center should have

### 1. Home dashboard (shared)

- Today's posting queue for every brand: posted, scheduled, or missing
- PMAX snapshot for each brand: spend, revenue, ROAS, conversions (last 7 and 30 days)
- GMC status for each store: approved, pending, warnings, suspended
- Alerts: missed posts, GMC warnings, ROAS drops, brand accounts with no posts in 48 hrs
- This week's tasks by owner (Sean or Ramal)

### 2. Brand hub (one page per brand)

- Market, currency, language, spelling (US or UK), sizing system, tier
- Brand guidelines: logo, colors, fonts, tone, slogan (in the local language for DK and NL), content pillars
- Store URL and social handles: links and login *references* only, never stored passwords
- Current collection focus
- Recent posts and assets for **this brand only** (isolation enforced)

### 3. Content calendar

- Month, week, and day views, filterable by brand, platform, and status
- Status flow: Idea → Drafting → Ready → Scheduled → Posted
- The 3-posts-a-day slot template auto-fills for each brand
- Post fields: brand, platform, caption, hashtags, assets, publish time, content pillar, linked product
- Collection-launch and seasonal campaign markers

### 4. Asset library

- Folders per brand. **An asset belongs to exactly one brand** and can't be attached to another brand's post.
- Tags: product, collection, shot type (model scene, white-background store shot, studio pose), status
- The "PRODUCT HIGHLIGHT PACKAGE" bundle: one source product photo plus its three generated images
- A duplicate-image check that warns if the same image is uploaded under two brands

### 5. Prompt and template library

- Saved Higgsfield prompt frameworks: lifestyle, color swap, angle variation, highlight package
- Caption templates for each brand's tone
- Canva template links for each brand
- Master photography direction notes

### 6. Ads and performance (mostly Ramal)

- PMAX campaigns for each store: spend, ROAS, CPA, top products, budget changes
- GMC product status: approved, disapproved, and the reasons
- Notes and decision log: what changed and why
- A placeholder section for Meta Ads later

### 7. Compliance center

- Pre-publish checklist on every post: correct brand, original caption, no cross-brand content, no false claims, no fake scarcity or reviews, correct currency and spelling
- Store health checklist for each brand: policies, contact page, About page, shipping and returns accuracy, active social presence
- A log of any GMC warnings or misrep events, with the action taken

### 8. Social accounts tracker

- Every brand × platform (Instagram, TikTok, Facebook, Pinterest)
- Status: not created, created, active, paused; followers; last post date
- Setup checklist for new accounts (bio, link, highlights, first 9 posts)

### 9. Tasks and requests

- Kanban board: To do, In progress, Review, Done
- Assign to Sean or Ramal, link to a brand, due date
- Ramal → Sean requests (e.g. "launch content for Nova Noir boots") show up in Sean's queue

### 10. Reports

- Weekly report for each brand: posts published versus planned, top posts, ad results, GMC status
- Exportable as PDF or shareable

---

## Part 3: Build notes

### Users and permissions

- Two users to start: Sean (content admin) and Ramal (owner, full access)
- Activity log showing who changed what and when

### Integrations (priority order)

1. **Shopify:** products, collections, and orders for each store, to link posts to products and show sales
2. **Google Ads and Merchant Center:** PMAX metrics and product approval status
3. **Instagram, Facebook, TikTok:** scheduling and publishing, or at least post-status sync
4. **Canva and Higgsfield:** links or asset import
5. **Meta Ads:** later

### Data model (core)

- `Brand` → has many `SocialAccount`, `Post`, `Asset`, `Campaign`, `Task`
- `Post` → brand, platform, caption, assets[], status, scheduled_at, posted_at, pillar, product_ref
- `Asset` → brand (one only), type, tags, source_prompt, file_url
- `Campaign` → brand, channel, spend, revenue, roas, period
- `Task` → owner, brand, status, due_date

### Hard rules the app enforces

- An asset or caption can't be reused across brands.
- Every post needs exactly one brand.
- Brand settings (currency, spelling, language) are shown on every editor screen.
- Credentials are never stored in the app.

### Build phases

1. **MVP:** Brand hub, content calendar, asset library, tasks, social accounts tracker. These are all manual entry.
2. **Phase 2:** Shopify and Google Ads/GMC data feeds, plus the dashboard
3. **Phase 3:** Auto-publishing to social, weekly reports, and an AI caption and prompt assistant
4. **Phase 4:** Meta Ads and deeper analytics

### Glossary

- **GMC:** Google Merchant Center. Product feeds must be approved here before Shopping or PMAX ads can run.
- **PMAX:** Google Performance Max campaigns
- **Misrep:** A GMC misrepresentation suspension
- **ROAS:** Revenue ÷ ad spend
- **CPA:** Cost per acquisition
- **Tier 1:** Priority brands that get the most content and attention
- **Product Highlight Package:** One real product photo turned into three images: a model in a scene, a white-background store shot, and a dynamic studio pose
