import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, BrandBadge, StatusPill, BrandPill, Check, Empty } from '../components/ui.jsx';
import { useOrganic } from '../hooks/useDerived.js';
import { AUTHENTICITY_CHECKS, AUTHENTICITY_GROUPS, MIX_GROUPS, PLATFORM_LABEL, PLATFORM_SHORT } from '../data/brands.js';
import { PRE_PUBLISH_CHECKS } from '../utils/rules.js';
import { authenticityScore, longestGapDays } from '../utils/organic.js';

const TABS = ['Scoreboard', 'Content mix', 'Checklist', 'Playbook'];

const PLAYBOOK = [
  { title: 'Profile that reads as a real company', items: ['Same logo, name and handle on Instagram, TikTok and Facebook.', 'Bio: what you sell, who it is for, where you ship, in the market language. One clear link.', 'Facebook Page fully public with About, email, location and hours filled in.', 'Highlights with designed covers: New in · Reviews · Shipping · About · Styling.', 'Pin three posts: a best seller, the brand story, customer love.'] },
  { title: 'A grid that is not a catalogue', items: ['Keep product-only posts under half of the feed. The rest: outfits in real places, styling tips, behind the brand, customers.', 'Faces and hands. Model-in-scene shots from the Product Highlight Package do this job.', 'One reel a week minimum per account. Short, native, text on screen, trending audio.', 'Carousels for styling: 3 ways to wear, size guide, fabric close-ups.', 'Seasonal and local hooks: weather, holidays, events in the market (race day for AU, bank holidays for UK).'] },
  { title: 'Stories make an account look alive', items: ['Post stories most days, even casual ones: packing orders, new fabric, a poll, a customer message (with permission).', 'Use polls, quizzes and question stickers; they generate replies you can screenshot into Reviews highlights.', 'Reshare every customer tag the same day.'] },
  { title: 'Captions with a voice', items: ['Write like a person at the brand, not a listing. Short first line that hooks, one idea, a question or invitation at the end.', 'Use the brand tone from Guidelines. Keep spelling and currency for the market.', '3 to 8 relevant hashtags on Instagram, 3 to 5 on TikTok, almost none on Facebook. Never a copied block across brands.'] },
  { title: 'Engagement is the real signal', items: ['Reply to every comment and DM within 24 hours, in the brand voice.', 'Spend 10 minutes per account per day commenting on accounts in the niche: stylists, local boutiques, customers.', 'Follow back real customers. Never buy followers, likes or use pods; the ratio gives it away.', 'Log stories, replies and outbound actions weekly on the sub-account page so the report shows real activity.'] },
  { title: 'Cadence and timing', items: ['Three slots a day per brand across its three accounts, posted at the market\'s local daytime.', 'No gaps longer than three days. A dormant account is the biggest red flag.', 'Batch content weekly from the Creatives folder; schedule with the calendar and work the Publish kits.'] },
  { title: 'Brand isolation', items: ['Never reuse a caption, image, location or model set between brands.', 'No cross-follows, cross-mentions or shared highlights between brand accounts.', 'Each brand has its own hashtag sets and its own tone; the app blocks reuse but keep it in mind for stories.'] },
];

export default function Authenticity() {
  const { state, api } = useApp();
  const organic = useOrganic();
  const [tab, setTab] = useState(TABS[0]);
  const [brandId, setBrandId] = useState('');
  const accounts = useMemo(() => state.socialAccounts.filter((a) => !brandId || a.brandId === brandId).sort((a, b) => authenticityScore(a).pct - authenticityScore(b).pct), [state.socialAccounts, brandId]);
  const rows = organic.filter((o) => !brandId || o.brand.id === brandId);
  const avg = accounts.length ? Math.round(accounts.reduce((s, a) => s + authenticityScore(a).pct, 0) / accounts.length) : 0;

  function toggle(account, key, v) {
    api.update('socialAccounts', account.id, { authenticity: { ...(account.authenticity || {}), [key]: v } }, v ? `Ticked "${key}" for ${state.brands.find((b) => b.id === account.brandId)?.name} ${PLATFORM_LABEL[account.platform]}` : undefined);
  }

  return (
    <>
      <PageHead title="Authenticity" sub="Fifteen brands that must each look like a real, independent label run by real people. This page scores every sub-account on the signals visitors and platforms notice, and watches the content mix.">
        <BrandPill brands={state.brands} value={brandId} onChange={setBrandId} />
      </PageHead>
      <div className="grid grid-4 mb">
        <div className="stat"><div className="label">Average authenticity score</div><div className="value">{avg}%</div><div className="delta">{accounts.length} sub-accounts</div></div>
        <div className="stat"><div className="label">Accounts under 50%</div><div className="value" style={{ color: accounts.some((a) => authenticityScore(a).pct < 50) ? 'var(--critical)' : undefined }}>{accounts.filter((a) => authenticityScore(a).pct < 50).length}</div><div className="delta">Need profile and content work</div></div>
        <div className="stat"><div className="label">Brands with mix warnings</div><div className="value">{rows.filter((o) => o.mix.flags.length).length}</div><div className="delta">Last 14 days of posted content</div></div>
        <div className="stat"><div className="label">Longest gap, worst brand</div><div className="value">{Math.max(0, ...rows.map((o) => longestGapDays(state.posts.filter((p) => p.brandId === o.brand.id))))}d</div><div className="delta">Target: never more than 3 days</div></div>
      </div>
      <div className="tabs">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

      {tab === 'Scoreboard' && (
        <Card title="Sub-account scoreboard" sub="Lowest first. Click a row to open the account and tick its checklist.">
          <table className="table">
            <thead><tr><th>Brand</th><th>Account</th><th>Status</th><th>Access</th><th className="num">Followers</th><th>Score</th><th>Weakest area</th></tr></thead>
            <tbody>{accounts.map((a) => {
              const b = state.brands.find((x) => x.id === a.brandId); const sc = authenticityScore(a);
              const byGroup = AUTHENTICITY_GROUPS.map((g) => { const items = AUTHENTICITY_CHECKS.filter((c) => c.group === g); return [g, items.filter((c) => a.authenticity?.[c.key]).length / items.length]; }).sort((x, y) => x[1] - y[1]);
              return (
                <tr key={a.id} className="clickable" onClick={() => window.location.assign(`/brands/${a.brandId}/${a.platform}`)}>
                  <td><BrandBadge brand={b} link={false} /></td><td><span className="subacct" style={{ background: 'var(--surface-3)' }}>{PLATFORM_SHORT[a.platform]}</span> <span className="small muted">{a.handle || '—'}</span></td>
                  <td><StatusPill status={a.status} /></td><td className="small">{a.access === 'limited' ? <span className="pill warn">manual only</span> : a.access === 'none' ? <span className="pill">no access</span> : <span className="pill good">admin</span>}</td>
                  <td className="num">{a.followers || 0}</td>
                  <td><div className="row" style={{ gap: 8 }}><div className="meter" style={{ width: 90 }}><div style={{ width: `${sc.pct}%`, background: sc.pct < 50 ? 'var(--critical)' : sc.pct < 80 ? 'var(--warn)' : 'var(--good)' }} /></div><span className="small">{sc.pct}%</span></div></td>
                  <td className="small muted">{byGroup[0][0]} ({Math.round(byGroup[0][1] * 100)}%)</td>
                </tr>
              );
            })}</tbody>
          </table>
        </Card>
      )}

      {tab === 'Content mix' && (
        <div className="stack">
          <div className="notice info">Targets per brand, over the last 14 days of posted content: product under {Math.round(MIX_GROUPS[0].max * 100)}%, lifestyle and styling {Math.round(MIX_GROUPS[1].min * 100)}%+, behind the brand {Math.round(MIX_GROUPS[2].min * 100)}%+, community and social proof {Math.round(MIX_GROUPS[3].min * 100)}%+. Set the pillar on every post so this works.</div>
          <Card>
            <table className="table">
              <thead><tr><th>Brand</th><th className="num">Posted (14d)</th>{MIX_GROUPS.map((g) => <th key={g.key} className="num">{g.label}</th>)}<th>Formats</th><th>Warnings</th></tr></thead>
              <tbody>{rows.map((o) => (
                <tr key={o.brand.id}>
                  <td><BrandBadge brand={o.brand} /></td><td className="num">{o.mix.total}</td>
                  {MIX_GROUPS.map((g) => { const s = Math.round(o.mix.shares[g.key] * 100); const bad = o.mix.total >= 5 && ((g.max != null && o.mix.shares[g.key] > g.max) || (g.min != null && o.mix.shares[g.key] < g.min)); return <td key={g.key} className="num" style={bad ? { color: 'var(--critical)', fontWeight: 600 } : undefined}>{o.mix.total ? `${s}%` : '—'}</td>; })}
                  <td className="small muted">{Object.entries(o.mix.formats).map(([f, n]) => `${n} ${f}`).join(' · ') || '—'}</td>
                  <td className="small">{o.mix.total < 5 ? <span className="faint">Not enough posts yet</span> : o.mix.flags.length ? o.mix.flags.map((f, i) => <div key={i} style={{ color: 'var(--critical)' }}>{f}</div>) : <span className="pill good">Balanced</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'Checklist' && (
        <div className="grid grid-2">
          {accounts.length === 0 ? <Empty title="No sub-accounts" /> : accounts.map((a) => {
            const b = state.brands.find((x) => x.id === a.brandId); const sc = authenticityScore(a);
            return (
              <Card key={a.id} title={<span className="row"><BrandBadge brand={b} /><span className="subacct" style={{ background: 'var(--surface-3)' }}>{PLATFORM_SHORT[a.platform]}</span></span>} sub={`${sc.done}/${sc.total} signals · ${sc.pct}%`} actions={<Link className="btn sm" to={`/brands/${a.brandId}/${a.platform}`}>Open</Link>}>
                {AUTHENTICITY_GROUPS.map((g) => (
                  <div key={g} className="mb">
                    <div className="small faint" style={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>{g}</div>
                    {AUTHENTICITY_CHECKS.filter((c) => c.group === g).map((c) => <Check key={c.key} checked={a.authenticity?.[c.key]} label={c.label} onChange={(v) => toggle(a, c.key, v)} />)}
                  </div>
                ))}
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'Playbook' && (
        <div className="grid grid-2">
          {PLAYBOOK.map((s) => <Card key={s.title} title={s.title}><ul className="muted" style={{ paddingLeft: 18, margin: 0 }}>{s.items.map((i, k) => <li key={k} style={{ margin: '4px 0' }}>{i}</li>)}</ul></Card>)}
          <Card title="Pre-publish checks (enforced on every post)">{PRE_PUBLISH_CHECKS.map((c) => <div key={c.key} className="check done"><span>✓</span><span>{c.label}</span></div>)}</Card>
        </div>
      )}
    </>
  );
}
