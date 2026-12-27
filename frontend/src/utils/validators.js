export function validateProduct(form) {
  if (!form.name.trim() || !form.description.trim()) return 'Name and description are required.';
  if (Number(form.price) < 0.01 || !Number.isFinite(Number(form.price))) return 'Enter a positive price.';
  if (!Number.isInteger(Number(form.quantity)) || Number(form.quantity) < 0) return 'Stock must be a nonnegative whole number.';
  return '';
}
export function validateUser(form) {
  if (![form.fullName, form.email, form.password, form.phoneNumber, form.address].every(v => v?.trim())) return 'Complete all customer fields.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Enter a valid email address.';
  return '';
}
