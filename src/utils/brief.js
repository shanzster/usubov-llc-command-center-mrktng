import { PLATFORM_SPECS, PLATFORM_LABEL } from '../data/brands.js';

const line = (label, v) => (v && String(v).trim() ? `- **${label}:** ${String(v).trim()}` : '');
const block = (title, v) => (v && String(v).trim() ? `\n### ${title}\n${String(v).trim()}\n` : '');

/** The single source of truth Claude, Higgsfield, Canva and humans all read for a brand. */
export function buildBrandBrief(brand, accounts = []) {
  const g = brand.guide || {};
  const products = (brand.catalog?.items || []).slice(0, 40).map((p) => `${p.title}${p.price ? ` (${brand.currency} ${p.price})` : ''}`);
  const out = [];
  out.push(`# ${brand.name} · brand brief`);
  out.push(`${brand.focus || ''}${brand.slogan ? ` · "${brand.slogan}"` : ''}`.trim());
  out.push('');
  out.push('## Market');
  out.push([
    line('Country', `${brand.country} (${brand.market})`), line('Currency', brand.currency), line('Language', brand.language),
    line('Spelling', brand.spelling), line('Sizing', brand.sizing), line('Store', brand.storeUrl),
    line('Current content focus', brand.collectionFocus),
  ].filter(Boolean).join('\n'));
  out.push('');
  out.push('## Identity');
  out.push([
    line('Heading font', g.fontHeading), line('Body font', g.fontBody), line('Font notes', g.fontNotes), line('Font source', g.fontUrl),
    line('Colours', (brand.colors || []).join(', ')), line('Logo', brand.logoUrl || (brand.logoData ? 'uploaded in the Command Center' : '')),
  ].filter(Boolean).join('\n'));
  out.push('');
  out.push('## Voice');
  out.push([
    line('Tone of voice', brand.tone), line('Personality', g.personality), line('Audience', g.audience), line('Positioning', g.positioning),
    line('Caption style', g.captionStyle), line('Emoji', { none: 'none', few: 'at most one, rarely', free: 'natural, a few per caption' }[g.emoji] || g.emoji),
    line('Call to action style', g.cta), line('Hashtag style', g.hashtagStyle),
  ].filter(Boolean).join('\n'));
  out.push(block('Words and phrases we use', g.weSay));
  out.push(block('Words and phrases we never use', g.weNeverSay));
  out.push(block('Sample captions in our voice', g.sampleCaptions));
  const visual = [
    line('Photography', g.photography), line('Models and settings', g.models), line('Composition', g.composition), line('Colour use', g.colorUse),
  ].filter(Boolean).join('\n');
  if (visual || g.visualDo || g.visualDont) { out.push('## Visual direction'); out.push(visual); }
  out.push(block('Do', g.visualDo));
  out.push(block("Don't", g.visualDont));
  const ps = brand.persona || {};
  if (ps.name) {
    out.push(`## The person behind the brand${ps.usage === 'founder' ? ' (public founder)' : ' (brand character, internal voice guide)'}`);
    out.push([
      line('Name', `${ps.name}${ps.age ? `, ${ps.age}` : ''}`), line('Role', ps.role), line('Based in', ps.city),
    ].filter(Boolean).join('\n'));
    out.push(block('Story', ps.story)); out.push(block('What they care about', ps.values)); out.push(block('How they talk', ps.voice));
    out.push(block('Signature phrases', ps.phrases)); out.push(block('A normal day (for behind-the-brand content)', ps.routine));
  }
  if (brand.pillars?.length) out.push(`## Content pillars\n${brand.pillars.map((p) => `- ${p}`).join('\n')}\n`);
  if (accounts.length) {
    out.push('## Accounts');
    out.push(accounts.map((a) => `- ${PLATFORM_LABEL[a.platform]}: ${a.handle || 'no handle yet'} · ${a.status.replace('_', ' ')}${a.bio ? ` · bio: "${a.bio}"` : ''}`).join('\n'));
    out.push('');
    out.push('## Platform limits');
    out.push(accounts.map((a) => { const s = PLATFORM_SPECS[a.platform]; return s ? `- ${PLATFORM_LABEL[a.platform]}: captions up to ${s.captionMax} characters, ${s.hashtagsMax} hashtags max; ${s.bestFor}` : ''; }).filter(Boolean).join('\n'));
    out.push('');
  }
  if (products.length) out.push(`## Products in the store (${brand.catalog.count || products.length})\n${products.map((p) => `- ${p}`).join('\n')}\n`);
  out.push('## Hard rules');
  out.push([
    `- This brand is an independent label. Never mention, compare with or reuse anything from any other brand in the portfolio.`,
    `- Write in ${brand.language} with ${brand.spelling} spelling. Prices in ${brand.currency}. Sizes in ${brand.sizing}.`,
    `- Sound like a person who works at the brand, not a listing. One idea per post, a hook first line, an invitation or question at the end.`,
    `- Never invent reviews, awards, press, founders' names, materials or claims that are not in this brief.`,
    `- No cross-platform copy-paste: adapt length and hashtags to the platform.`,
  ].join('\n'));
  return out.filter((s) => s !== '').join('\n').replace(/\n{3,}/g, '\n\n');
}

export const FONT_PAIRS = [
  ['Cormorant Garamond', 'Inter'], ['Playfair Display', 'Lato'], ['Italiana', 'Montserrat'], ['Bodoni Moda', 'Work Sans'],
  ['Instrument Serif', 'Inter'], ['DM Serif Display', 'DM Sans'], ['Libre Caslon Text', 'Karla'], ['Marcellus', 'Nunito Sans'], ['Tenor Sans', 'Open Sans'],
];

export function loadGoogleFont(name) {
  if (!name || typeof document === 'undefined') return;
  const id = `gf-${name.replace(/\W/g, '')}`;
  if (document.getElementById(id)) return;
  const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}:ital,wght@0,400;0,600;1,400&display=swap`;
  document.head.appendChild(l);
}
