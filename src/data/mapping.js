// Pure Firestore-document mapping, kept free of Firebase so it can be unit tested.
const text = (v) => (typeof v === 'string' ? v : '');
const date = (v) => (v && typeof v.toDate === 'function' ? v.toDate() : null);

export const toCard = (id, d) => ({
  id, brandId: text(d.brandId), brand: text(d.brand), model: text(d.model),
  image: text(d.imageUrl) || null, ram: d.ram ?? null, androidVersion: d.androidVersion ?? null,
  dpi: d.dpi ?? null, sensitivity: d.sensitivity || {}, verified: d.verified === true,
  featured: d.featured === true, popularRank: d.popularRank ?? null, updatedAt: date(d.updatedAt),
});

export const toEntry = (id, d) => ({ id, title: text(d.title) || text(d.name) || 'Untitled', text: text(d.description) });

export function selectCards(cards, kind) {
  if (kind === 'featured') return cards.filter((c) => c.featured);
  if (kind === 'popular') return cards.filter((c) => c.popularRank).sort((a, b) => a.popularRank - b.popularRank);
  return [...cards].sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
}

// The live rules are deny-all until the owner publishes new ones.
export const isUnavailable = (error) => error?.code === 'permission-denied';
