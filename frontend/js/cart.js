export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function writeLocal(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

export const cartKey = 'univers-shoes.cart.v1';
export const favoritesKey = 'univers-shoes.favorites.v1';
export const priceOf = product => Number(product.prix_promo || product.prix);
export const formatPrice = value => new Intl.NumberFormat('fr-SN').format(value) + ' F CFA';
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
export const safeImage = value => /^(https:\/\/[^\s]+|assets\/[a-z0-9._-]+)$/i.test(value ?? '') ? value : 'assets/oxford.webp';
export function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}
