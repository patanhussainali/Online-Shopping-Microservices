const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(?=(?:.*\d){7,})[0-9+\-()\s]{7,20}$/;
const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,100}$/;

export function validateProduct(form) {
  if (!form.name.trim() || !form.description.trim()) return 'Name and description are required.';
  if (Number(form.price) < 0.01 || !Number.isFinite(Number(form.price))) return 'Enter a positive price.';
  if (!Number.isInteger(Number(form.quantity)) || Number(form.quantity) < 0) return 'Stock must be a nonnegative whole number.';
  return '';
}

export function validateRegister(form) {
  const errors = {};
  if (!form.fullName?.trim()) errors.fullName = 'Full name is required.';
  else if (form.fullName.trim().length > 150) errors.fullName = 'Full name must not exceed 150 characters.';

  if (!form.email?.trim()) errors.email = 'Email address is required.';
  else if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address.';

  if (!form.password) errors.password = 'Password is required.';
  else if (!STRONG_PASSWORD_PATTERN.test(form.password)) {
    errors.password = 'Use 8+ characters with uppercase, lowercase, a number, and a special character.';
  }

  if (!form.confirmPassword) errors.confirmPassword = 'Please confirm your password.';
  else if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  if (!form.phoneNumber?.trim()) errors.phoneNumber = 'Phone number is required.';
  else if (!PHONE_PATTERN.test(form.phoneNumber.trim())) errors.phoneNumber = 'Enter a valid phone number (7–20 digits).';

  if (!form.address?.trim()) errors.address = 'Address is required.';
  else if (form.address.trim().length > 500) errors.address = 'Address must not exceed 500 characters.';
  return errors;
}

export function validateLogin(form) {
  const errors = {};
  if (!form.email?.trim()) errors.email = 'Email address is required.';
  else if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address.';
  if (!form.password) errors.password = 'Password is required.';
  return errors;
}

export function validateProfile(form) {
  const errors = {};
  if (!form.fullName?.trim()) errors.fullName = 'Full name is required.';
  else if (form.fullName.trim().length > 150) errors.fullName = 'Full name must not exceed 150 characters.';

  if (!form.email?.trim()) errors.email = 'Email address is required.';
  else if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address.';

  if (!form.phoneNumber?.trim()) errors.phoneNumber = 'Phone number is required.';
  else if (!PHONE_PATTERN.test(form.phoneNumber.trim())) errors.phoneNumber = 'Enter a valid phone number (7–20 digits).';

  if (!form.address?.trim()) errors.address = 'Address is required.';
  else if (form.address.trim().length > 500) errors.address = 'Address must not exceed 500 characters.';
  return errors;
}

export function validatePasswordChange(form) {
  const errors = {};
  if (!form.currentPassword) errors.currentPassword = 'Current password is required.';
  if (!form.newPassword) errors.newPassword = 'New password is required.';
  else if (!STRONG_PASSWORD_PATTERN.test(form.newPassword)) {
    errors.newPassword = 'Use 8+ characters with uppercase, lowercase, a number, and a special character.';
  } else if (form.currentPassword && form.newPassword === form.currentPassword) {
    errors.newPassword = 'New password must be different from your current password.';
  }
  if (!form.confirmPassword) errors.confirmPassword = 'Please confirm your new password.';
  else if (form.newPassword !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export function validateUser(form) {
  const errs = validateRegister({ ...form, confirmPassword: form.password });
  const first = Object.values(errs)[0];
  return first || '';
}
