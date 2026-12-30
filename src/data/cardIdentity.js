// Owner rule: a card is identified by brand, device model, RAM variant and
// Android version. DPI and sensitivity values are not part of its identity.
const clean = (v) => String(v ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');

// 'One Plus', 'one-plus' and 'OnePlus' are one brand.
export const brandKey = (v) => clean(v).replace(/[\s_-]/g, '');

export function cardKey({ brandId, model, ram, androidVersion }) {
  return [
    brandKey(brandId),
    clean(model),
    clean(ram).replace(/ /g, ''),
    clean(androidVersion).replace(/^android ?/, ''),
  ].map(encodeURIComponent).join('|');
}
