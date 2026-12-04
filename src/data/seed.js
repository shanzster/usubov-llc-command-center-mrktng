import { SEED_BRANDS, DEFAULT_PLATFORMS } from './brands.js';
import { uid } from '../utils/ids.js';
import { addDays, combineDateTime, toDateKey } from '../utils/dates.js';

const PHOTO_NOTES = `MASTER PHOTOGRAPHY DIRECTION

Goal: every brand looks like an independent boutique label. Never reuse a scene, model, or background between brands.

1. Source photo: clean, well-lit product photo from the supplier. Remove watermarks and any supplier branding before generation.
2. Product Highlight Package (3 outputs per source):
   - Model in scene: lifestyle environment matched to the brand's market and season.
   - White-background store shot: catalogue-ready, soft shadow, true colour.
   - Dynamic studio pose: movement, editorial lighting, brand colour accents.
3. Keep fabric texture, print, and colour accurate. No invented details or logos.
4. Match sizing cues and climate to the market (AU summer vs UK autumn).
5. Export at platform size: 1080x1350 (feed), 1080x1920 (story / TikTok), 1000x1500 (Pinterest).`;

const PROMPTS = [
  { name: 'Lifestyle scene', category: 'lifestyle', body: 'Photorealistic lifestyle photo of a model wearing [PRODUCT] in [LOCATION matched to brand market], natural light, candid pose, shallow depth of field, editorial fashion photography, product colour and fabric texture preserved exactly.', notes: 'Change LOCATION per brand. Never reuse a location across brands.' },
  { name: 'Colour swap', category: 'color_swap', body: 'Same garment as the reference image, recoloured to [COLOUR], keep cut, fabric texture, lighting and background identical, true-to-life colour rendering.', notes: 'Only for colours the supplier actually offers.' },
  { name: 'Angle variation', category: 'angle', body: 'Reference garment photographed from [ANGLE: back / three-quarter / detail of collar], same model and lighting, consistent studio setup, high detail.', notes: '' },
  { name: 'Product Highlight Package', category: 'highlight_package', body: 'Generate three images from the reference product photo: (1) model wearing it in [SCENE], (2) flat, white-background store shot with soft shadow, (3) dynamic studio pose with editorial lighting in brand accent colour [HEX]. Preserve garment shape, print and colour.', notes: 'One package per product. Attach outputs to the package in the Asset library.' },
];

export function newAccount(brandId, platform) {
  return {
    id: uid('acct'), brandId, platform, status: 'not_created', handle: '', url: '', bio: '', linkInBio: '',
    followers: 0, followerLog: [], lastPostAt: null, loginRef: '', notes: '', hashtagSets: [],
    access: brandId === 'oaklynwear' ? 'limited' : 'admin', engagementLog: [], authenticity: {},
    setup: { bio: false, link: false, highlights: false, first9: false },
  };
}

export function buildSeed() {
  const now = new Date();
  const today = toDateKey(now);
  const brands = SEED_BRANDS.map((b) => ({ ...b }));

  // Sub-accounts: every brand gets three (Instagram, TikTok, Facebook). Pinterest can be added per brand.
  const socialAccounts = [];
  for (const b of brands) {
    for (const p of DEFAULT_PLATFORMS) socialAccounts.push(newAccount(b.id, p));
  }

  const prompts = PROMPTS.map((p) => ({ id: uid('prm'), ...p }));

  // A small set of sample tasks and posts so the dashboard has something to show.
  const tasks = [
    { id: uid('task'), title: 'Launch content for Nova Noir boots', description: 'Boot collection goes live. Need 9 feed posts + 3 reels for the first week.', owner: 'sean', requestedBy: 'ramal', brandId: 'novanoir', status: 'todo', dueDate: toDateKey(addDays(now, 5)), createdAt: now.toISOString(), sample: true },
    { id: uid('task'), title: 'Set up Oaklynwear Pinterest', description: 'Bio, link, first 9 pins.', owner: 'sean', requestedBy: 'sean', brandId: 'oaklynwear', status: 'in_progress', dueDate: toDateKey(addDays(now, 2)), createdAt: now.toISOString(), sample: true },
    { id: uid('task'), title: 'Weekly report for Tier 1 brands', description: 'Log followers and engagement for each sub-account, then export the weekly report.', owner: 'sean', requestedBy: 'ramal', brandId: '', status: 'todo', dueDate: today, createdAt: now.toISOString(), sample: true },
  ];

  const posts = [
    { id: uid('post'), brandId: 'oaklynwear', platform: 'instagram', caption: 'Soft tailoring, sharper mornings. The Harlow blazer is back in stock in ivory.', hashtags: '#oaklynwear #modernworkwear', assetIds: [], status: 'scheduled', scheduledAt: combineDateTime(today, '09:00'), postedAt: null, pillar: 'Product highlight', productRef: 'Harlow Blazer', slot: 1, format: 'image', checklist: {}, metrics: {}, sample: true },
    { id: uid('post'), brandId: 'oaklynwear', platform: 'tiktok', caption: 'Three ways to style one slip skirt for the office.', hashtags: '#stylingtips', assetIds: [], status: 'drafting', scheduledAt: combineDateTime(today, '13:00'), postedAt: null, pillar: 'Styling tips', productRef: '', slot: 2, format: 'reel', checklist: {}, metrics: {}, sample: true },
    { id: uid('post'), brandId: 'novanoir', platform: 'instagram', caption: 'Midnight starts at the ankle. New season boots have landed.', hashtags: '#novanoir #boots', assetIds: [], status: 'idea', scheduledAt: combineDateTime(toDateKey(addDays(now, 1)), '09:00'), postedAt: null, pillar: 'Collection launch', productRef: '', slot: 1, format: 'image', checklist: {}, metrics: {}, sample: true },
  ];

  return {
    version: 1,
    currentUser: 'ramal',
    brands,
    socialAccounts,
    posts,
    assets: [],
    packages: [],
    campaignMarkers: [],
    inboxNotes: [],
    performance: [],
    gmcProducts: [],
    decisions: [],
    tasks,
    prompts,
    captionTemplates: [],
    canvaLinks: [],
    photoNotes: PHOTO_NOTES,
    complianceEvents: [],
    newsletter: { read: [], saved: [], sources: [], items: [], fetchedAt: null },
    activity: [],
  };
}
