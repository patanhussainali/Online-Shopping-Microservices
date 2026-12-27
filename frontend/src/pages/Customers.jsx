import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowRight, Eye, EyeOff, LogOut, KeyRound, Save, UserRound } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useResource } from '../hooks/useResource';
import { userService } from '../services/userService';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import { errorMessage, fieldErrors } from '../services/api';
import { validateRegister, validateLogin, validateProfile, validatePasswordChange } from '../utils/validators';
import { money, date } from '../utils/format';
import { Resource, Empty, PageHeading, Badge } from '../components/UI';

export const blankUser = { fullName: '', email: '', password: '', confirmPassword: '', phoneNumber: '', address: '' };

function PasswordInput({ value, onChange, placeholder, autoComplete, id, name, error }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        required
      />
      <button
        type="button"
        className="icon-button password-toggle"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

export function UserFields({ form, setForm, editing = false, errors = {} }) {
  const field = key => ({
    value: form[key] ?? '',
    onChange: e => setForm({ ...form, [key]: e.target.value }),
    'aria-invalid': !!errors[key],
    required: true
  });
  return (
    <div className="form-grid">
      <label>
        Full name
        <input {...field('fullName')} maxLength={150} placeholder="Your full name" autoComplete="name" />
        {errors.fullName && <small className="field-error">{errors.fullName}</small>}
      </label>
      <label>
        Email address
        <input {...field('email')} type="email" maxLength={255} placeholder="you@example.com" autoComplete="email" />
        {errors.email && <small className="field-error">{errors.email}</small>}
      </label>
      {!editing && (
        <>
          <label>
            Password
            <PasswordInput
              name="password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="Min 8 chars, Aa1@"
              autoComplete="new-password"
              error={errors.password}
            />
            {errors.password && <small className="field-error">{errors.password}</small>}
          </label>
          <label>
            Confirm password
            <PasswordInput
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
              placeholder="Re-enter password"
              autoComplete="new-password"
              error={errors.confirmPassword}
            />
            {errors.confirmPassword && <small className="field-error">{errors.confirmPassword}</small>}
          </label>
        </>
      )}
      <label className={editing ? 'span-all' : ''}>
        Phone number
        <input {...field('phoneNumber')} type="tel" maxLength={20} placeholder="9876543210" autoComplete="tel" />
        {errors.phoneNumber && <small className="field-error">{errors.phoneNumber}</small>}
      </label>
      <label className="span-all">
        Address
        <textarea {...field('address')} maxLength={500} rows={3} placeholder="Street, city, state" autoComplete="street-address" />
        {errors.address && <small className="field-error">{errors.address}</small>}
      </label>
    </div>
  );
}

export function Register() {
  const [form, setForm] = useState(blankUser);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    const validation = validateRegister(form);
    if (Object.keys(validation).length) {
      setErrors(validation);
      setFormError('Please fix the highlighted fields.');
      return;
    }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await userService.register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        phoneNumber: form.phoneNumber.trim(),
        address: form.address.trim(),
      });
      toast.success('Account created! Please sign in.');
      navigate('/login', { replace: true, state: { registeredEmail: form.email.trim() } });
    } catch (err) {
      const serverFields = fieldErrors(err);
      if (Object.keys(serverFields).length) setErrors(serverFields);
      const msg = errorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell page narrow">
      <PageHeading eyebrow="Customer account" title="Create an account">
        Register with your details to shop and manage your orders.
      </PageHeading>
      <form className="panel form-panel" onSubmit={submit} noValidate>
        <UserFields form={form} setForm={setForm} errors={errors} />
        {formError && <p role="alert" className="form-error">{formError}</p>}
        <div className="form-actions">
          <button className="btn primary" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'} <ArrowRight size={17} />
          </button>
          <Link className="text-link" to="/login">Already registered? Sign in</Link>
        </div>
      </form>
    </div>
  );
}

export function Login() {
  const { customer, login } = useShop();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    email: location.state?.registeredEmail || '',
    password: '',
    rememberMe: false,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const destination = location.state?.from?.pathname || '/dashboard/profile';

  useEffect(() => {
    if (customer) {
      navigate(destination, { replace: true });
    }
  }, [customer, destination, navigate]);

  async function submit(e) {
    e.preventDefault();
    const validation = validateLogin(form);
    if (Object.keys(validation).length) {
      setErrors(validation);
      setFormError('Please fix the highlighted fields.');
      return;
    }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await login({
        email: form.email.trim(),
        password: form.password,
        rememberMe: form.rememberMe,
      });
      toast.success('Signed in successfully');
      navigate(destination, { replace: true });
    } catch (err) {
      const serverFields = fieldErrors(err);
      if (Object.keys(serverFields).length) setErrors(serverFields);
      const msg = errorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell page narrow">
      <PageHeading eyebrow="Customer access" title="Sign in">
        Access your profile, orders, and payment history with your registered account.
      </PageHeading>
      <form className="panel form-panel" onSubmit={submit} noValidate>
        <h2><UserRound size={20} /> Account login</h2>
        <label>
          Email address
          <input
            type="email"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={!!errors.email}
            required
          />
          {errors.email && <small className="field-error">{errors.email}</small>}
        </label>
        <label>
          Password
          <PasswordInput
            name="password"
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            placeholder="Enter your password"
            autoComplete="current-password"
            error={errors.password}
          />
          {errors.password && <small className="field-error">{errors.password}</small>}
        </label>
        <label className="checkbox-line">
          <input
            type="checkbox"
            checked={form.rememberMe}
            onChange={e => setForm({ ...form, rememberMe: e.target.checked })}
          />
          <span>Remember me on this device (7 days)</span>
        </label>
        {formError && <p role="alert" className="form-error">{formError}</p>}
        <div className="form-actions">
          <button className="btn primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} />
          </button>
          <Link className="text-link" to="/register">New to the store? Create an account</Link>
        </div>
      </form>
    </div>
  );
}

export function Profile() {
  const { customer, setCustomer, logout } = useShop();
  const navigate = useNavigate();
  const userRes = useResource(() => customer ? userService.me() : Promise.resolve(null), [customer?.id]);
  const orders = useResource(() => customer ? orderService.forCustomer(customer.id) : Promise.resolve([]), [customer?.id]);
  const products = useResource(productService.all);

  const [profileForm, setProfileForm] = useState({ fullName: '', email: '', phoneNumber: '', address: '' });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (userRes.data) {
      setProfileForm({
        fullName: userRes.data.fullName || '',
        email: userRes.data.email || '',
        phoneNumber: userRes.data.phoneNumber || '',
        address: userRes.data.address || '',
      });
    }
  }, [userRes.data]);

  async function saveProfile(e) {
    e.preventDefault();
    const validation = validateProfile(profileForm);
    if (Object.keys(validation).length) {
      setProfileErrors(validation);
      setProfileError('Please fix the highlighted fields.');
      return;
    }
    setSavingProfile(true);
    setProfileErrors({});
    setProfileError('');
    try {
      const updated = await userService.updateMe({
        fullName: profileForm.fullName.trim(),
        email: profileForm.email.trim(),
        phoneNumber: profileForm.phoneNumber.trim(),
        address: profileForm.address.trim(),
      });
      setCustomer(updated);
      userRes.reload();
      toast.success('Profile updated');
    } catch (err) {
      const serverFields = fieldErrors(err);
      if (Object.keys(serverFields).length) setProfileErrors(serverFields);
      const msg = errorMessage(err);
      setProfileError(msg);
      toast.error(msg);
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    const validation = validatePasswordChange(pwForm);
    if (Object.keys(validation).length) {
      setPwErrors(validation);
      setPwError('Please fix the highlighted fields.');
      return;
    }
    setSavingPw(true);
    setPwErrors({});
    setPwError('');
    try {
      const res = await userService.changePassword(pwForm);
      if (res?.user) setCustomer(res.user);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated');
    } catch (err) {
      const serverFields = fieldErrors(err);
      if (Object.keys(serverFields).length) setPwErrors(serverFields);
      const msg = errorMessage(err);
      setPwError(msg);
      toast.error(msg);
    } finally {
      setSavingPw(false);
    }
  }

  async function handleLogout() {
    await logout();
    toast.success('Signed out');
    navigate('/login', { replace: true });
  }

  return (
    <>
      <PageHeading
        eyebrow="Customer workspace"
        title="My profile"
        action={
          <button className="btn secondary" onClick={handleLogout}>
            <LogOut size={16} /> Sign out
          </button>
        }
      >
        Manage your account details, password, and order history.
      </PageHeading>

      <Resource resource={userRes}>
        {u => u && (
          <div className="two-column">
            <form className="panel form-panel" onSubmit={saveProfile} noValidate>
              <div className="section-heading">
                <h2>Profile details</h2>
                <span className="muted">Joined {date(u.createdAt)}</span>
              </div>
              <UserFields form={profileForm} setForm={setProfileForm} editing errors={profileErrors} />
              {profileError && <p role="alert" className="form-error">{profileError}</p>}
              <div className="form-actions">
                <button className="btn primary" disabled={savingProfile}>
                  <Save size={16} /> {savingProfile ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>

            <form className="panel form-panel" onSubmit={savePassword} noValidate>
              <h2><KeyRound size={18} /> Change password</h2>
              <label>
                Current password
                <PasswordInput
                  name="currentPassword"
                  value={pwForm.currentPassword}
                  onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  error={pwErrors.currentPassword}
                />
                {pwErrors.currentPassword && <small className="field-error">{pwErrors.currentPassword}</small>}
              </label>
              <label>
                New password
                <PasswordInput
                  name="newPassword"
                  value={pwForm.newPassword}
                  onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  placeholder="Min 8 chars, Aa1@"
                  autoComplete="new-password"
                  error={pwErrors.newPassword}
                />
                {pwErrors.newPassword && <small className="field-error">{pwErrors.newPassword}</small>}
              </label>
              <label>
                Confirm new password
                <PasswordInput
                  name="confirmPassword"
                  value={pwForm.confirmPassword}
                  onChange={e => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  error={pwErrors.confirmPassword}
                />
                {pwErrors.confirmPassword && <small className="field-error">{pwErrors.confirmPassword}</small>}
              </label>
              {pwError && <p role="alert" className="form-error">{pwError}</p>}
              <div className="form-actions">
                <button className="btn primary" disabled={savingPw}>
                  {savingPw ? 'Updating…' : 'Update password'}
                </button>
              </div>
            </form>
          </div>
        )}
      </Resource>

      <section className="section">
        <div className="inline-actions">
          <Link className="text-link" to={'/dashboard/orders?userId=' + customer.id}>My orders <ArrowRight size={16} /></Link>
          <Link className="text-link" to={'/dashboard/payment-history?userId=' + customer.id}>My payment history <ArrowRight size={16} /></Link>
          <Link className="text-link" to="/cart">Shopping cart <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="section">
        <Resource resource={orders}>
          {list => (
            <div className="metric-grid customer-metrics">
              {[
                ['Total orders', list.length],
                ['Pending orders', list.filter(o => ['PLACED', 'CONFIRMED', 'PROCESSING', 'SHIPPED'].includes(o.orderStatus)).length],
                ['Completed orders', list.filter(o => o.orderStatus === 'DELIVERED').length]
              ].map(([label, count]) => (
                <div className="metric" key={label}><span>{label}</span><strong>{count}</strong></div>
              ))}
            </div>
          )}
        </Resource>
      </section>

      <section className="section">
        <Resource resource={products}>
          {list => (
            <div className="metric">
              <span>Products available</span>
              <strong>{list.filter(p => p.quantity > 0).length}</strong>
              <Link className="text-link" to="/products">Browse products</Link>
            </div>
          )}
        </Resource>
      </section>

      <section className="section">
        <h2>Order history</h2>
        <Resource resource={orders}>
          {list => list.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr></thead>
                <tbody>
                  {list.map(o => (
                    <tr key={o.id}>
                      <td><Link to={'/dashboard/orders/' + o.id}>#{o.id}</Link></td>
                      <td>{date(o.createdAt)}</td>
                      <td><Badge value={o.orderStatus} /></td>
                      <td>{money(o.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title="No orders yet" to="/products" action="Shop products" />}
        </Resource>
      </section>
    </>
  );
}
