import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, TierPill, tint } from '../components/ui.jsx';
import { StoreTab, WebsitePreview, FeedTab } from '../components/StorePanels.jsx';
import { assetStore } from '../services/assetStore.js';
import { PLATFORMS } from '../data/brands.js';

export default function Stores() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const sorted = [...state.brands].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  const brandId = params.get('brand') || sorted[0]?.id || '';
  const brand = state.brands.find((b) => b.id === brandId) || sorted[0];
  const [products, setProducts] = useState([]);
  useEffect(() => { if (brand) assetStore.get(`catalog_${brand.id}`).then((rec) => setProducts(rec?.products || [])).catch(() => setProducts([])); }, [brand?.id, brand?.catalog?.fetchedAt]);
  if (!brand) return <PageHead title="Stores" sub="Add a brand first." />;
  const accounts = state.socialAccounts.filter((a) => a.brandId === brand.id).sort((x, y) => PLATFORMS.indexOf(x.platform) - PLATFORMS.indexOf(y.platform));
  const posts = state.posts.filter((p) => p.brandId === brand.id);
  const assets = state.assets.filter((a) => a.brandId === brand.id);
  const ps = brand.persona || {};
  const avatar = ps.avatarData || ps.avatarUrl || brand.logoData || brand.logoUrl;

  return (
    <>
      <PageHead title="Stores" sub="One store per brand: the website as customers see it, the catalogue to pull images from, and how the social feed will look." />
      <div className="grid" style={{ gridTemplateColumns: '240px 1fr', gap: 20, alignItems: 'start' }}>
        <div className="stack" style={{ gap: 6 }}>
          {sorted.map((b) => {
            const a = b.persona?.avatarData || b.persona?.avatarUrl || b.logoData || b.logoUrl;
            return (
              <button key={b.id} className={`store-row ${b.id === brand.id ? 'on' : ''}`} onClick={() => setParams({ brand: b.id })} style={{ '--tint': tint(b.color, 0.9) }}>
                <span className="av">{a ? <img src={a} alt="" /> : <span className="swatch" style={{ background: b.color }} />}</span>
                <span style={{ minWidth: 0 }}><b>{b.name}</b><small>{b.market} · {b.catalog?.count ? `${b.catalog.count} products` : b.storeUrl ? 'not fetched' : 'no store URL'}</small></span>
              </button>
            );
          })}
        </div>
        <div className="stack">
          <Card>
            <div className="row" style={{ gap: 16, alignItems: 'center' }}>
              <div className="persona-avatar" style={{ width: 64, height: 64, fontSize: 22 }}>{avatar ? <img src={avatar} alt="" /> : brand.name.slice(0, 1)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 8 }}><h2 style={{ margin: 0 }}>{brand.name}</h2><TierPill tier={brand.tier} /></div>
                <div className="muted small">{ps.name ? <>Owned by <b>{ps.name}</b>{ps.age ? `, ${ps.age}` : ''}{ps.role ? ` · ${ps.role}` : ''}{ps.city ? ` · ${ps.city}` : ''}</> : <>No founder persona yet. <Link to={`/brands/${brand.id}`}>Add one in the brand hub</Link>.</>}</div>
                {brand.storeUrl ? <a className="small" href={brand.storeUrl} target="_blank" rel="noreferrer">{brand.storeUrl.replace(/^https?:\/\//, '')} ↗</a> : <Link className="small" to={`/brands/${brand.id}`}>Add the store URL under Links &amp; accounts</Link>}
              </div>
              <Link className="btn sm" to={`/brands/${brand.id}`}>Brand hub</Link>
            </div>
          </Card>
          <div className="grid" style={{ gridTemplateColumns: '3fr 2fr', gap: 20, alignItems: 'start' }}>
            {brand.storeUrl ? <WebsitePreview brand={brand} products={products} /> : <Card title="Website preview"><div className="notice info">Add the store URL in the brand hub to render the website preview.</div></Card>}
            <Card title="Feed preview" sub="The real account feed from Meta, or the planned queue"><FeedTab brand={brand} accounts={accounts} posts={posts} assets={assets} /></Card>
          </div>
          <StoreTab brand={brand} />
        </div>
      </div>
    </>
  );
}
