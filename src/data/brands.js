// Brand portfolio from the spec. Tier 2 is a default and can be changed in the Brand Hub.
const MARKETS = {
  US: { country: 'United States', currency: 'USD', language: 'English', spelling: 'US', sizing: 'US' },
  UK: { country: 'United Kingdom', currency: 'GBP', language: 'English', spelling: 'UK', sizing: 'UK' },
  AU: { country: 'Australia', currency: 'AUD', language: 'English', spelling: 'UK', sizing: 'AU' },
  CA: { country: 'Canada', currency: 'CAD', language: 'English', spelling: 'US', sizing: 'US' },
  DK: { country: 'Denmark', currency: 'DKK', language: 'Danish', spelling: 'DA', sizing: 'EU' },
  NL: { country: 'Netherlands', currency: 'EUR', language: 'Dutch', spelling: 'NL', sizing: 'EU' },
  BE: { country: 'Belgium', currency: 'EUR', language: 'Dutch / French', spelling: 'NL/FR', sizing: 'EU' },
};

const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647', '#1b64be', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'];

const RAW = [
  ['oaklynwear', 'Oaklynwear', 'US', 'Flagship womenswear (modern, sleek)', 1],
  ['luxyatelier', 'Avalin Brooke', 'US', 'Womenswear', 1],
  ['redbarn', 'REDBARN APPAREL', 'US', "Men's jackets, smart-casual", 1],
  ['novanoir', 'Nova Noir', 'US', 'Boots, Halloween costumes', 1],
  ['roselynatelier', 'RoselynAtelier', 'UK', 'Womenswear', 1],
  ['novadesire', 'NovaDesire', 'US', 'Sleepwear and loungewear', 2],
  ['bellamonza', 'BellaMonza', 'UK', 'Womenswear', 2],
  ['khylan', 'KHYLAN', 'UK', "Men's smart streetwear", 2],
  ['wearanchor', 'WEARANCHOR', 'UK', "Men's", 2],
  ['ellenausley', 'Ellen Ausley', 'AU', 'Race-day womenswear', 2],
  ['elleswim', 'ELLESWIM', 'AU', 'Poolside resort swimwear', 2],
  ['sicilyatelier', 'SicilyAtelier', 'CA', "Women's autumnwear", 2],
  ['vassoe', 'VASSOE', 'DK', "Men's & women's", 2],
  ['allevan', 'ALLEVAN', 'NL', "Men's & women's", 2],
  ['menorva', 'MENORVA', 'BE', "Women's & men's", 2],
];

export const DEFAULT_SLOTS = ['09:00', '13:00', '18:00'];

// Storefronts per brand (Ramal's list, 2026-12-05). VASSOE, ALLEVAN, MENORVA and WEARANCHOR have no store yet.
export const STORE_URLS = {
  oaklynwear: 'https://oaklynwear.com',
  luxyatelier: 'https://avalinbrooke.com',
  redbarn: 'https://redbarnapparel.com',
  novanoir: 'https://bynovanoir.com',
  roselynatelier: 'https://roselynatelier.com',
  novadesire: 'https://novadesire.com',
  bellamonza: 'https://bellamonza.com',
  khylan: 'https://khylan.com',
  ellenausley: 'https://ellenausley.com',
  elleswim: 'https://elleswim.com',
  sicilyatelier: 'https://sicilyatelier.com',
};

// Brand guidelines beyond the basics. Everything here feeds the brand brief (utils/brief.js).
export const DEFAULT_GUIDE = {
  fontHeading: '', fontBody: '', fontUrl: '', fontNotes: '',
  personality: '', audience: '', positioning: '',
  weSay: '', weNeverSay: '', captionStyle: '', emoji: 'few', cta: '', hashtagStyle: '', sampleCaptions: '',
  photography: '', models: '', composition: '', colorUse: '', visualDo: '', visualDont: '',
};
// The person behind the brand. Drives behind-the-brand content, story voice and replies.
export const DEFAULT_PERSONA = { name: '', age: '', role: 'Founder', city: '', story: '', values: '', voice: '', phrases: '', routine: '', avatarUrl: '', avatarData: '', usage: 'character' };
export const PERSONA_USAGE = { character: 'Brand character: voice and stories, avatar used sparingly or as an illustration', founder: 'Public founder: shown on the profile and About page' };
export const PERSONAS = {
  oaklynwear: {
    name: 'Oaklyn', age: '29', role: 'Founder & creative director', city: 'Nashville, Tennessee',
    story: 'Spent four years as a merchandiser for a department store chain, got tired of clothes designed by spreadsheets, and started Oaklynwear from a one-bedroom apartment with twelve pieces and a borrowed steamer. Still packs the first order of every drop herself. The studio is a converted garage with a rail, a desk and too many coffee cups.',
    values: 'Quality over logos. Pieces that work on a Tuesday and a Saturday. Honest prices. Slow, considered drops instead of constant newness.',
    voice: 'Warm, dry humour, specific. Talks about fabric, fit and real days, never about "slaying". Short sentences. Admits when something sold out or ran late.',
    phrases: 'the good jeans\nwear it on repeat\nback by request\nmade for actual life\nsmall drop, no restock promises',
    routine: 'Mornings: coffee, replying to DMs, checking the rail. Midday: shoots in the garage with a friend. Afternoons: packing orders, post office run at 4. Evenings: moodboards, fabric swatches, the dog.',
    avatarUrl: '/personas/oaklynwear.jpg', avatarData: '', usage: 'character',
  },
  luxyatelier: {
    name: 'Lucía', age: '31', role: 'Founder & designer', city: 'Los Angeles, California',
    story: 'Grew up helping in her aunt\'s alterations shop in Boyle Heights, studied pattern-making at night, and spent six years fitting dresses for other labels before starting Avalin Brooke with one sample maker and a borrowed showroom. Still drafts every silhouette on paper first.',
    values: 'Fit that flatters without squeezing. Fabric you want to touch. Elegance that does not announce itself. A small team that answers its own DMs.',
    voice: 'Polished but friendly. Speaks in fabric and fit detail, drops the occasional Spanish word, never shouts. Compliments the customer, not the product.',
    phrases: 'cut close, never tight\nthe dress you reach for\nquiet luxury, loud confidence\nfitted in LA\nworn, loved, repeated',
    routine: 'Mornings at the pattern table with cafecito. Fittings at eleven. Afternoons with the sample maker and the steamer. Evenings answering DMs from the kitchen counter.',
    avatarUrl: '/personas/luxyatelier.jpg', avatarData: '', usage: 'character',
  },
  redbarn: {
    name: 'Wes', age: '38', role: 'Owner', city: 'Bozeman, Montana',
    story: 'Third-generation ranch family who left for a sales job in Denver and hated the jackets he had to wear to it. Came home, started REDBARN with a run of sixty waxed-canvas field jackets sold out of an actual red barn on the family place. Still tests every style through a Montana winter before it ships.',
    values: 'Built to last and to be repaired. Looks right at a meeting and in a truck. Honest weight, honest price. No logos bigger than a thumbnail.',
    voice: 'Plain-spoken, dry, unhurried. Talks about weather, work and wear. No hype words. Says \'folks\'. Happy to tell you what a jacket is not for.',
    phrases: 'built for the drive in\nwears in, not out\nweather or not\none jacket, most days\nthe barn\'s open',
    routine: 'Up at six, chores, coffee. Mid-morning emails and the one photo for the day. Afternoons at the workshop checking seams. Dusk on the porch, which is where most of the videos come from.',
    avatarUrl: '/personas/redbarn.jpg', avatarData: '', usage: 'character',
  },
  novanoir: {
    name: 'Sabine', age: '27', role: 'Founder', city: 'New Orleans, Louisiana',
    story: 'Costume-shop kid who did makeup for a haunted house through college, then noticed every good boot online was either cheap or four hundred dollars. Started Nova Noir with a boot line and a small Halloween capsule that sold out in nine days. The studio is upstairs in a Marigny shotgun house with a velvet curtain for a backdrop.',
    values: 'Drama you can actually walk in. Year-round dark romance, not just October. Boots first, costumes as the seasonal fun. Theatrical, never tacky.',
    voice: 'Playful gothic, a bit theatrical, warm underneath. Loves a late-night post. Puns are allowed once. Treats Halloween as a season, not a day.',
    phrases: 'stomp accordingly\ndark, but make it daily\nOctober is a mood\nboots before anything\nthe velvet hour',
    routine: 'Slow mornings, chicory coffee. Afternoons shooting boots on the balcony. Evenings answering DMs, planning the next capsule on a corkboard. Halloween season: no sleep, all costume try-ons.',
    avatarUrl: '/personas/novanoir.jpg', avatarData: '', usage: 'character',
  },
  roselynatelier: {
    name: 'Roselyn', age: '33', role: 'Founder', city: 'Bath, Somerset',
    story: 'Buyer for a London department store for seven years, then moved west when her daughter was born and started RoselynAtelier at the dining table. Her first collection was eight dresses photographed against the garden wall. Now works from a small studio above a bakery on Walcot Street.',
    values: 'Dresses for real British weather and real diaries. Feminine without fuss. Lasting over trending. A note in every parcel.',
    voice: 'Gentle, articulate, slightly self-deprecating. British spelling, proper punctuation, the odd \'lovely\'. Talks about occasions, weather and layering.',
    phrases: 'for the weekend that got away\nlayer it, love it\ndress for the forecast\nthe one with pockets\nquietly pretty',
    routine: 'School run, then the studio by nine with a flat white from downstairs. Fittings and emails until two. Afternoons photographing in the garden when the light behaves. Evenings on the sofa planning the next edit.',
    avatarUrl: '/personas/roselynatelier.jpg', avatarData: '', usage: 'character',
  },
  novadesire: {
    name: 'Camille', age: '30', role: 'Founder', city: 'Austin, Texas',
    story: 'Former night-shift nurse who could not find loungewear soft enough to sleep in and nice enough to answer the door in. Started NovaDesire with one modal set and a sewing room in the spare bedroom. Still reads every review and remembers the first fifty customers by name.',
    values: 'Softness is non-negotiable. Comfort that still looks intentional. Inclusive sizing from day one. Slow mornings as a goal, not a guilty pleasure.',
    voice: 'Cosy, calm, a little candid about tired days. Talks about fabric feel, sleep and rituals. Lowercase moods, never corporate.',
    phrases: 'pyjamas, elevated\nsoft on purpose\nfrom bed to the porch\nthe Sunday set\nrest is a plan',
    routine: 'No alarm on purpose. Coffee in the set of the week. Late mornings packing orders with a podcast. Afternoons testing fabrics by washing them five times. Early nights.',
    avatarUrl: '/personas/novadesire.jpg', avatarData: '', usage: 'character',
  },
  bellamonza: {
    name: 'Isabella', age: '34', role: 'Founder & creative director', city: 'Manchester',
    story: 'Half Italian, half Mancunian, trained in Milan and worked for an Italian knitwear house before coming home. Started BellaMonza when she realised the best pieces in her wardrobe were all from her nonna\'s tailor. Runs the label from a brick studio in Ancoats.',
    values: 'Italian line, Northern grit. Tailoring that forgives a long day. Colour used with intent. Fewer pieces, better pieces.',
    voice: 'Confident, warm, witty. British spelling with Italian flourishes. Talks about cut, colour and the weekend. Will tell you to size down.',
    phrases: 'Milan cut, Manchester weather\nwear the colour\ntailored for Tuesday\nla bella figura, daily\nless, but better',
    routine: 'Espresso at the studio by eight. Fittings and fabric calls through the morning. Lunch at the Italian deli. Afternoons shooting in the courtyard. Aperitivo with the team on Fridays.',
    avatarUrl: '/personas/bellamonza.jpg', avatarData: '', usage: 'character',
  },
  khylan: {
    name: 'Khy', age: '26', role: 'Founder', city: 'South London',
    story: 'Grew up in Peckham, started selling customised tees from a backpack at college, then saved from a job on the trading floor\'s post room to launch KHYLAN with a run of two hundred overshirts. Still shoots most content on his phone around the estate he grew up on.',
    values: 'Clean fits that work from the office to the function. Quality over clout. Community first, hype never. Made to be worn, not resold.',
    voice: 'Direct, calm, London slang used lightly. Short captions, lowercase fine. Talks about fits, mates and the city. Never begs for engagement.',
    phrases: 'smart, not stiff\nfrom the ends to the office\nclean fit, clear head\nno hype, just pieces\nquiet drop',
    routine: 'Gym at seven, then the studio in Bermondsey. Fit checks and DMs before lunch. Afternoons at the warehouse signing off packaging. Evenings shooting with a mate when the light goes golden.',
    avatarUrl: '/personas/khylan.jpg', avatarData: '', usage: 'character',
  },
  wearanchor: {
    name: 'Tom', age: '35', role: 'Founder', city: 'Bristol',
    story: 'Ex-Royal Navy engineer who spent eight years at sea and came home with strong opinions about jackets and knitwear. Started WEARANCHOR with a merino sweater he designed for harbour mornings. Works from a converted boat shed on the Floating Harbour.',
    values: 'Gear that holds up to real weather. Simple, dependable, repairable. Honest about where things are made. Steady over trendy.',
    voice: 'Steady, understated, dry Bristolian humour. Talks about wind, water, walks and the pub after. Short, practical captions. No slang, no exclamation marks.',
    phrases: 'holds in weather\nharbour-ready\nsteady as she goes\nbuilt for the walk back\none good jumper',
    routine: 'Early walk along the harbour, then coffee at the shed. Mornings checking stock and replying to customers. Afternoons wear-testing on the water or the hills. Evenings at the pub with a notebook.',
    avatarUrl: '/personas/wearanchor.jpg', avatarData: '', usage: 'character',
  },
  ellenausley: {
    name: 'Ellen', age: '32', role: 'Founder & designer', city: 'Melbourne, Victoria',
    story: 'Milliner\'s apprentice turned event stylist who dressed clients for Spring Carnival for six years and kept hearing the same complaint: nothing to wear that was elegant and could survive a long day on the lawn. Launched Ellen Ausley with one race-day edit of twelve dresses. Studio in Fitzroy.',
    values: 'Occasion dressing you can actually sit, walk and celebrate in. Polish without stiffness. Australian light, Australian season. Hire-worthy quality to own.',
    voice: 'Bright, gracious, a touch glamorous. Australian spelling and warmth. Talks about occasions, fascinators and the weather. \'Darling\' allowed sparingly.',
    phrases: 'dressed for the lawn\nrace-day ready\nfrom the marquee to the after\nwear it, don\'t hire it\nspring, in a dress',
    routine: 'Early coffee on Brunswick Street. Client fittings through the morning. Afternoons with the pattern maker and millinery samples. Carnival season: trackside at dawn, posting from the car.',
    avatarUrl: '/personas/ellenausley.jpg', avatarData: '', usage: 'character',
  },
  elleswim: {
    name: 'Elle', age: '28', role: 'Founder', city: 'Gold Coast, Queensland',
    story: 'Grew up a surf-club nipper, worked as a resort pool attendant through uni and learned exactly which swimwear survived chlorine, sun and a cocktail hour. Started ELLESWIM with four one-pieces made in Burleigh. Shoots most content at the same pool she used to clean.',
    values: 'Swim that lasts more than one summer. Flattering cuts for actual swimming. Resort ease, not beach-party noise. Sun-safe, sea-safe, pool-proof.',
    voice: 'Sunny, easy, unbothered. Australian spelling, short captions, occasional \'arvo\'. Talks about pools, salt, sun and holidays. Never bikini-body talk.',
    phrases: 'poolside, permanently\nbuilt for chlorine\none piece, whole summer\nresort hours\nsun\'s out',
    routine: 'Dawn swim, then flat white. Mornings at the studio in Burleigh checking samples. Afternoons shooting poolside when the light is high. Sunset walk, orders packed after.',
    avatarUrl: '/personas/elleswim.jpg', avatarData: '', usage: 'character',
  },
  sicilyatelier: {
    name: 'Sicily', age: '36', role: 'Founder', city: 'Toronto, Ontario',
    story: 'Named after the island her parents left, raised in Toronto winters. Worked as a textile buyer for a Canadian outerwear brand for nine years and started SicilyAtelier to make autumn pieces that are warm, elegant and not a parka. Runs the studio from a loft in Leslieville.',
    values: 'Autumn as the main season, not a transition. Warmth with line. Natural fibres. Pieces you keep for a decade.',
    voice: 'Thoughtful, composed, a little poetic about seasons. Canadian spelling. Talks about leaves, layers and light. Measured sentences, no hype.',
    phrases: 'autumn, properly\nwarm with a waist\nthe coat you keep\nlayers, lovingly\nOctober light',
    routine: 'Walks the dog through the ravine first thing. Studio by nine with a drip coffee. Fabric calls with the mill in the morning. Afternoons steaming and shooting by the big window. Evenings reading, planning the next season.',
    avatarUrl: '/personas/sicilyatelier.jpg', avatarData: '', usage: 'character',
  },
  vassoe: {
    name: 'Mads', age: '34', role: 'Founder', city: 'Copenhagen',
    story: 'Trained as a furniture designer, moved into clothing when he realised he cared more about the trousers he wore to the workshop than the chairs. Started VASSOE with a unisex overshirt and a pair of trousers, photographed in his Nørrebro courtyard. Still designs with a ruler first.',
    values: 'Design for both, not one. Function with proportion. Fewer colours, better fabrics. Cycling-proof everyday wear.',
    voice: 'Minimal, calm, slightly dry. Danish with English captions where it helps. Talks about proportion, material and daily cycling. No exclamation marks.',
    phrases: 'til begge\ngodt nok er ikke nok\nbygget til cyklen\nfunktion med form\nhverdag, ordentligt',
    routine: 'Cycles to the studio at eight. Coffee, then sketches. Midday fittings with friends who model. Afternoons with the fabric supplier. Evenings at the courtyard table, planning.',
    avatarUrl: '/personas/vassoe.jpg', avatarData: '', usage: 'character',
  },
  allevan: {
    name: 'Evi', age: '29', role: 'Founder', city: 'Amsterdam',
    story: 'Grew up in Haarlem, studied fashion at AMFI, and spent four years in product at a Dutch denim brand. Started ALLEVAN with a shared wardrobe idea: pieces she and her partner kept stealing from each other. Works from a canal-house studio in De Pijp.',
    values: 'Clothes for everyone in the house. Honest denim, good knits, no gendered aisles. Dutch directness in pricing and sizing. Rain-ready.',
    voice: 'Direct, friendly, no-nonsense. Dutch with English captions. Talks about sharing, cycling, rain and weekends. Short, clear, a little cheeky.',
    phrases: 'van ons allemaal\ndeel de kast\nregen of niet\neerlijk gemaakt\nvoor iedereen in huis',
    routine: 'Bike to the studio past the market. Mornings on fit and fabric. Lunch broodje at the canal. Afternoons shooting on the street with her partner. Fridays: borrel with the team.',
    avatarUrl: '/personas/allevan.jpg', avatarData: '', usage: 'character',
  },
  menorva: {
    name: 'Noor', age: '31', role: 'Founder', city: 'Antwerp',
    story: 'Antwerp Academy graduate who worked for a Belgian designer house for five years and started MENORVA to make the kind of considered everyday pieces that are hard to find between fast fashion and runway prices. Studio in Het Zuid, bilingual by necessity.',
    values: 'Design-led but wearable. Women\'s first, men\'s with the same care. Belgian craft, fair price. Neutral palette, strong shape.',
    voice: 'Considered, elegant, a little reserved. Captions in Dutch and French, English where needed. Talks about shape, fabric and the city. Never loud.',
    phrases: 'gedragen in Antwerpen\nporté à Anvers\nvorm voor elke dag\nstil maar sterk\nvoor haar, voor hem',
    routine: 'Coffee at the studio by nine. Sketch and fit sessions through the morning. Lunch at the museum café. Afternoons meeting the local atelier. Evenings walking Het Zuid, photographing shapes.',
    avatarUrl: '/personas/menorva.jpg', avatarData: '', usage: 'character',
  },
};

export const EMOJI_POLICY = { none: 'None', few: 'At most one, rarely', free: 'Natural, a few per caption' };
export const EMPTY_CATALOG = { fetchedAt: null, origin: '', count: 0, items: [] }; // full product list lives in IndexedDB (catalog_<brandId>)

export const SEED_BRANDS = RAW.map(([id, name, market, focus, tier], i) => ({
  id,
  name,
  market,
  ...MARKETS[market],
  focus,
  tier,
  color: PALETTE[i % PALETTE.length],
  storeUrl: STORE_URLS[id] || '',
  logoUrl: '',
  slogan: '',
  tone: '',
  colors: [],
  fonts: '',
  guide: { ...DEFAULT_GUIDE },
  persona: { ...DEFAULT_PERSONA, ...(PERSONAS[id] || {}) },
  logoData: '',
  catalog: { ...EMPTY_CATALOG },
  pillars: [],
  collectionFocus: '',
  handles: { instagram: '', tiktok: '', facebook: '', pinterest: '' },
  loginRef: '',
  slots: [...DEFAULT_SLOTS],
  gmc: { status: 'pending', notes: '', updatedAt: null },
  health: { policies: false, contact: false, about: false, shipping: false, social: false },
  notes: '',
}));

export const PLATFORMS = ['instagram', 'tiktok', 'facebook', 'pinterest'];
export const PLATFORM_LABEL = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', pinterest: 'Pinterest' };

export const POST_STATUSES = ['idea', 'drafting', 'ready', 'scheduled', 'posted'];
export const POST_STATUS_LABEL = { idea: 'Idea', drafting: 'Drafting', ready: 'Ready', scheduled: 'Scheduled', posted: 'Posted' };

export const GMC_STATUSES = ['approved', 'pending', 'warnings', 'suspended'];
export const ACCOUNT_STATUSES = ['not_created', 'created', 'active', 'paused'];
export const SHOT_TYPES = ['model_scene', 'white_background', 'studio_pose', 'source_photo', 'other'];
export const SHOT_TYPE_LABEL = { model_scene: 'Model in scene', white_background: 'White-background store shot', studio_pose: 'Dynamic studio pose', source_photo: 'Source product photo', other: 'Other' };
export const PILLARS = ['Product highlight', 'Lifestyle', 'Styling tips', 'Behind the brand', 'Social proof', 'Collection launch', 'Seasonal'];

// Each brand has three sub-accounts by default. Pinterest can be added per brand.
export const DEFAULT_PLATFORMS = ['instagram', 'tiktok', 'facebook'];
export const PLATFORM_SHORT = { instagram: 'IG', tiktok: 'TT', facebook: 'FB', pinterest: 'PIN' };

// Platform specs used by the composer and the Publish kit.
export const PLATFORM_SPECS = {
  instagram: { captionMax: 2200, hashtagsMax: 30, sizes: ['Feed 1080×1350 (4:5)', 'Square 1080×1080', 'Reel/Story 1080×1920 (9:16)'], bestFor: 'Product highlights, carousels, reels', bioMax: 150, tips: ['First line is the hook; the rest hides behind "more".', 'Keep 3 to 8 relevant hashtags in the caption or first comment.', 'Reels get the most reach for a new account.'] },
  tiktok: { captionMax: 2200, hashtagsMax: 10, sizes: ['Video 1080×1920 (9:16)', 'Photo mode 1080×1350'], bestFor: 'Short styling videos, try-ons, before/after', bioMax: 80, tips: ['Hook in the first second, text on screen.', 'Post natively; avoid watermarks from other apps.', 'Trending audio matters more than polish.'] },
  facebook: { captionMax: 63206, hashtagsMax: 5, sizes: ['Feed 1200×1500 (4:5)', 'Link/Shop 1200×628', 'Story/Reel 1080×1920'], bestFor: 'Trust signals, shop link, reviews, page completeness', bioMax: 255, tips: ['The Page must be fully public: Google reviewers check it.', 'Fill every About field: address, email, hours, website.', 'Tag the Shop or product link where allowed.'] },
  pinterest: { captionMax: 500, hashtagsMax: 5, sizes: ['Pin 1000×1500 (2:3)', 'Idea Pin 1080×1920'], bestFor: 'Evergreen product pins that drive store traffic', bioMax: 160, tips: ['Pins keep working for months; link every pin to the product page.', 'Use keyword-rich titles, not hashtags.'] },
};

// ---- Organic social
export const POST_FORMATS = ['image', 'carousel', 'reel', 'story', 'text'];
export const POST_FORMAT_LABEL = { image: 'Single image', carousel: 'Carousel', reel: 'Reel / video', story: 'Story', text: 'Text / link' };

// Target content mix for a brand account that looks like a real brand, not a catalogue.
// Pillars map to groups; the Authenticity page scores the last 14 days of posted content against these.
export const MIX_GROUPS = [
  { key: 'product', label: 'Product', pillars: ['Product highlight', 'Collection launch'], max: 0.5, hint: 'Catalogue-style posts. Above 50% reads as a dropshipping feed.' },
  { key: 'lifestyle', label: 'Lifestyle & styling', pillars: ['Lifestyle', 'Styling tips', 'Seasonal'], min: 0.25, hint: 'How the clothes live: outfits, moods, occasions, tips.' },
  { key: 'brand', label: 'Behind the brand', pillars: ['Behind the brand'], min: 0.1, hint: 'Founder notes, process, values, packaging, team, workspace.' },
  { key: 'community', label: 'Community & social proof', pillars: ['Social proof', 'Community'], min: 0.1, hint: 'Customer photos, reviews, replies, polls, questions, reposts.' },
];
export const PILLARS_ORGANIC = ['Product highlight', 'Collection launch', 'Lifestyle', 'Styling tips', 'Seasonal', 'Behind the brand', 'Social proof', 'Community'];

// Authenticity signals per sub-account. Each is something a visitor (or a platform's spam filter) notices.
export const AUTHENTICITY_CHECKS = [
  { key: 'profilePhoto', group: 'Profile', label: 'Real logo or brand mark as profile photo, same across platforms' },
  { key: 'bioVoice', group: 'Profile', label: 'Bio in the brand voice and market language, with what we sell and where we ship' },
  { key: 'contactInfo', group: 'Profile', label: 'Email or contact option and a location in the profile' },
  { key: 'linkWorks', group: 'Profile', label: 'Link in bio opens the live store (checked this month)' },
  { key: 'highlights', group: 'Profile', label: 'Story highlights with covers: New in, Reviews, Shipping, About' },
  { key: 'pinned', group: 'Profile', label: 'Three pinned posts: best seller, brand story, customer love' },
  { key: 'grid', group: 'Content', label: 'Grid mixes product, lifestyle, behind-the-brand and customer content' },
  { key: 'faces', group: 'Content', label: 'Faces and real settings appear regularly, not only product cut-outs' },
  { key: 'video', group: 'Content', label: 'Reels or short video posted weekly' },
  { key: 'stories', group: 'Content', label: 'Stories posted most days, including casual ones' },
  { key: 'captions', group: 'Content', label: 'Captions have a point of view, questions and a consistent tone' },
  { key: 'localTime', group: 'Content', label: 'Posting at the market\'s local daytime hours' },
  { key: 'replies', group: 'Engagement', label: 'Every comment and DM answered within 24 hours' },
  { key: 'outbound', group: 'Engagement', label: 'We comment on and follow accounts in the niche every week' },
  { key: 'ugc', group: 'Engagement', label: 'Customer photos or reviews reposted with credit' },
  { key: 'tagged', group: 'Engagement', label: 'Tagged and mentioned posts are visible and reviewed' },
  { key: 'noBought', group: 'Integrity', label: 'No bought followers, likes or engagement pods' },
  { key: 'original', group: 'Integrity', label: 'No content, captions or images reused from another brand' },
  { key: 'crossLinks', group: 'Integrity', label: 'Website, Facebook, Instagram and TikTok all link to each other' },
  { key: 'consistency', group: 'Integrity', label: 'No gaps longer than 3 days in the last month' },
];
export const AUTHENTICITY_GROUPS = ['Profile', 'Content', 'Engagement', 'Integrity'];

export const ACCESS_LEVELS = { admin: 'Admin access', limited: 'Manual only (no token)', none: 'No access yet' };
