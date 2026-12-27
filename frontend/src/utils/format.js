export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0);
export const date = value => value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
export const nextStatus = { PLACED: 'CONFIRMED', CONFIRMED: 'PROCESSING', PROCESSING: 'SHIPPED', SHIPPED: 'DELIVERED' };
export const canCancel = status => ['PLACED', 'CONFIRMED', 'PROCESSING'].includes(status);
export function category(name = '') {
  const n = name.toLowerCase();
  if (/headphone|earbud|speaker|audio|music|sound/.test(n)) return 'Audio';
  if (/lamp|light|bulb|lantern/.test(n)) return 'Lighting';
  if (/keyboard|mouse|monitor|laptop|tablet|charger|tech|computer|phone|usb|cable/.test(n)) return 'Tech';
  if (/book|notebook|journal|pen|stationery/.test(n)) return 'Stationery';
  if (/mug|cup|bottle|bowl|vase|home|chair|pillow/.test(n)) return 'Home';
  return 'Other';
}
export const categories = ['Audio', 'Lighting', 'Tech', 'Stationery', 'Home', 'Other'];
