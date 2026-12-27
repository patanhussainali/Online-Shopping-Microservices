import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  ArrowRight, Package, Users, ClipboardList, CreditCard, Plus, Pencil, Trash2,
  Eye, ShieldCheck, AlertTriangle, CheckCircle2, XCircle, DollarSign, UserPlus
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useResource } from '../hooks/useResource';
import { productService } from '../services/productService';
import { userService } from '../services/userService';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { errorMessage } from '../services/api';
import { money, date, nextStatus, canCancel } from '../utils/format';
import { validateProduct, validateLogin, validateRegister } from '../utils/validators';
import { Resource, Empty, PageHeading, Badge, Dialog, ConfirmDialog } from '../components/UI';

const PENDING_ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'PROCESSING', 'SHIPPED'];

export function AdminLogin() {
  const { customer, login, logout } = useShop();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', rememberMe: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (customer?.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [customer, navigate]);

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
      const user = await login({ email: form.email.trim(), password: form.password, rememberMe: form.rememberMe });
      if (user?.role !== 'ADMIN') {
        await logout();
        setFormError('Administrator access is required. Customer accounts cannot access the Admin Portal.');
        toast.error('Administrator access required');
        return;
      }
      toast.success('Welcome to KingMix Admin Portal');
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      const msg = errorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell page narrow">
      <PageHeading eyebrow="Administration" title="Admin Portal Sign In">
        Authorized administrators only. All actions are verified on the backend.
      </PageHeading>
      <form className="panel form-panel" onSubmit={submit} noValidate>
        <h2><ShieldCheck size={20} /> Administrator login</h2>
        <label>
          Admin email
          <input
            type="email"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            placeholder="admin@kingmix.local"
            autoComplete="email"
            aria-invalid={!!errors.email}
            required
          />
          {errors.email && <small className="field-error">{errors.email}</small>}
        </label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            placeholder="Enter administrator password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            required
          />
          {errors.password && <small className="field-error">{errors.password}</small>}
        </label>
        {formError && <p role="alert" className="form-error">{formError}</p>}
        <div className="form-actions">
          <button className="btn primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in to Admin Portal'} <ArrowRight size={17} />
          </button>
          <Link className="text-link" to="/login">Customer sign in</Link>
        </div>
      </form>
    </div>
  );
}

const loadAdminOverview = () => Promise.all([
  productService.all(),
  userService.all(),
  orderService.all(),
  paymentService.all()
]);

export function AdminDashboard() {
  const resource = useResource(loadAdminOverview);
  return (
    <>
      <PageHeading
        eyebrow="Administration"
        title="Admin Dashboard"
        action={<Link className="btn primary" to="/admin/products/add"><Plus size={16} /> Add product</Link>}
      >
        Live store metrics across products, customers, orders, and payments.
      </PageHeading>
      <Resource resource={resource}>
        {([products, users, orders, payments]) => {
          const customers = users.filter(u => u.role === 'CUSTOMER');
          const successfulPayments = payments.filter(p => p.paymentStatus === 'SUCCESS');
          const pendingOrders = orders.filter(o => PENDING_ORDER_STATUSES.includes(o.orderStatus));
          const cancelledOrders = orders.filter(o => o.orderStatus === 'CANCELLED');
          const revenue = successfulPayments.reduce((sum, p) => sum + Number(p.amount), 0);
          const lowStock = products.filter(p => p.quantity <= 5);

          const cards = [
            ['Total Products', products.length, Package, '/admin/products'],
            ['Registered Customers', customers.length, Users, '/admin/users'],
            ['Total Orders', orders.length, ClipboardList, '/admin/orders'],
            ['Total Payments', payments.length, CreditCard, '/admin/payments'],
            ['Successful Payments', successfulPayments.length, CheckCircle2, '/admin/payments'],
            ['Pending Orders', pendingOrders.length, AlertTriangle, '/admin/orders'],
            ['Cancelled Orders', cancelledOrders.length, XCircle, '/admin/orders'],
            ['Sales Revenue', money(revenue), DollarSign, '/admin/payments'],
          ];

          const orderStatuses = ['PLACED', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
          const paymentStatuses = ['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'];

          return (
            <>
              <div className="metric-grid">
                {cards.map(([label, val, Icon, path]) => (
                  <Link className="metric" key={label} to={path}>
                    <span className="metric-icon"><Icon size={20} /></span>
                    <span>{label}</span>
                    <strong>{val}</strong>
                    <ArrowRight size={15} />
                  </Link>
                ))}
              </div>

              {lowStock.length > 0 && (
                <section className="section panel">
                  <div className="section-heading">
                    <h2><AlertTriangle size={18} /> Low-stock alerts ({lowStock.length})</h2>
                    <Link className="text-link" to="/admin/products">Manage inventory <ArrowRight size={15} /></Link>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Product</th><th>Price</th><th>Remaining Stock</th><th>Action</th></tr></thead>
                      <tbody>
                        {lowStock.map(p => (
                          <tr key={p.id}>
                            <td>{p.name} <small className="table-sub">#{p.id}</small></td>
                            <td>{money(p.price)}</td>
                            <td><Badge value={p.quantity === 0 ? 'FAILED' : 'PENDING'} /> {p.quantity} left</td>
                            <td><Link className="text-link" to={'/admin/products/edit/' + p.id}>Restock</Link></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <div className="overview-grid">
                <section className="panel">
                  <h2>Order distribution</h2>
                  <div className="bars">
                    {orderStatuses.map(s => {
                      const count = orders.filter(o => o.orderStatus === s).length;
                      return (
                        <div className="bar-row" key={s}>
                          <span>{s}</span>
                          <div><i style={{ width: (orders.length ? (count / orders.length) * 100 : 0) + '%' }} /></div>
                          <strong>{count}</strong>
                        </div>
                      );
                    })}
                  </div>
                </section>
                <section className="panel">
                  <h2>Payment distribution</h2>
                  <div className="bars">
                    {paymentStatuses.map(s => {
                      const count = payments.filter(p => p.paymentStatus === s).length;
                      return (
                        <div className="bar-row" key={s}>
                          <span>{s}</span>
                          <div><i style={{ width: (payments.length ? (count / payments.length) * 100 : 0) + '%' }} /></div>
                          <strong>{count}</strong>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div className="overview-grid section">
                <section className="panel">
                  <div className="section-heading">
                    <h2>Recent orders</h2>
                    <Link className="text-link" to="/admin/orders">View all <ArrowRight size={15} /></Link>
                  </div>
                  {orders.length ? (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead>
                        <tbody>
                          {orders.slice(0, 5).map(o => (
                            <tr key={o.id}>
                              <td><Link to={'/admin/orders/' + o.id}>#{o.id}</Link></td>
                              <td>#{o.userId}</td>
                              <td><Badge value={o.orderStatus} /></td>
                              <td>{money(o.totalAmount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <Empty title="No orders yet" />}
                </section>

                <section className="panel">
                  <div className="section-heading">
                    <h2>Recent customers</h2>
                    <Link className="text-link" to="/admin/users">View all <ArrowRight size={15} /></Link>
                  </div>
                  {customers.length ? (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Name</th><th>Email</th><th>Joined</th></tr></thead>
                        <tbody>
                          {[...customers].sort((a, b) => b.id - a.id).slice(0, 5).map(c => (
                            <tr key={c.id}>
                              <td>{c.fullName}</td>
                              <td>{c.email}</td>
                              <td>{date(c.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <Empty title="No registered customers yet" />}
                </section>
              </div>

              <section className="section panel">
                <div className="section-heading">
                  <h2>Recent payment activity</h2>
                  <Link className="text-link" to="/admin/payments">View all <ArrowRight size={15} /></Link>
                </div>
                {payments.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Payment</th><th>Order</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                      <tbody>
                        {payments.slice(0, 5).map(p => (
                          <tr key={p.id}>
                            <td>#{p.id}</td>
                            <td><Link to={'/admin/orders/' + p.orderId}>#{p.orderId}</Link></td>
                            <td>{p.paymentMethod}</td>
                            <td>{money(p.amount)}</td>
                            <td><Badge value={p.paymentStatus} /></td>
                            <td>{date(p.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty title="No payment activity yet" />}
              </section>
            </>
          );
        }}
      </Resource>
    </>
  );
}

export function AdminProducts() {
  const resource = useResource(productService.all);
  const [query, setQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [remove, setRemove] = useState(null);
  const [busy, setBusy] = useState(false);

  async function confirmDelete() {
    setBusy(true);
    try {
      await productService.remove(remove.id);
      toast.success('Product deleted');
      setRemove(null);
      resource.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Administration"
        title="Product Management"
        action={<Link className="btn primary" to="/admin/products/add"><Plus size={17} /> Add product</Link>}
      >
        Create, update, and remove catalog products.
      </PageHeading>
      <div className="filter-bar">
        <input aria-label="Search products" placeholder="Search name or description…" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Filter by stock" value={stockFilter} onChange={e => setStockFilter(e.target.value)}>
          <option value="all">All stock levels</option>
          <option value="in">In stock (&gt; 0)</option>
          <option value="low">Low stock (≤ 5)</option>
          <option value="out">Out of stock (0)</option>
        </select>
      </div>
      <Resource resource={resource}>
        {data => {
          const list = data.filter(p => {
            const matchesQuery = (p.name + ' ' + p.description).toLowerCase().includes(query.toLowerCase());
            if (!matchesQuery) return false;
            if (stockFilter === 'in') return p.quantity > 0;
            if (stockFilter === 'low') return p.quantity > 0 && p.quantity <= 5;
            if (stockFilter === 'out') return p.quantity === 0;
            return true;
          });
          return list.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Availability</th><th>Actions</th></tr></thead>
                <tbody>
                  {list.map(p => (
                    <tr key={p.id}>
                      <td><Link to={'/products/' + p.id}>{p.name}</Link><small className="table-sub">#{p.id}</small></td>
                      <td>{money(p.price)}</td>
                      <td>{p.quantity}</td>
                      <td><Badge value={p.quantity > 0 ? 'SUCCESS' : 'FAILED'} /> {p.quantity > 0 ? 'Available' : 'Out of stock'}</td>
                      <td>
                        <div className="row-actions">
                          <Link className="icon-button" aria-label={'Edit ' + p.name} to={'/admin/products/edit/' + p.id}><Pencil size={16} /></Link>
                          <button className="icon-button" aria-label={'Delete ' + p.name} onClick={() => setRemove(p)}><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title={query ? 'No matching products' : 'No products yet'} to="/admin/products/add" action="Add product" />;
        }}
      </Resource>
      {remove && (
        <ConfirmDialog
          title="Delete product?"
          message={'Delete "' + remove.name + '" from the catalog?'}
          onClose={() => setRemove(null)}
          onConfirm={confirmDelete}
          busy={busy}
        />
      )}
    </>
  );
}

export function AdminProductForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', description: '', price: '', quantity: '' });
  const [loading, setLoading] = useState(isEdit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    productService.one(id)
      .then(p => { if (active) setForm({ name: p.name, description: p.description, price: String(p.price), quantity: String(p.quantity) }); })
      .catch(err => { if (active) setError(errorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, isEdit]);

  async function submit(e) {
    e.preventDefault();
    const invalid = validateProduct(form);
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        quantity: Number(form.quantity),
      };
      if (isEdit) {
        await productService.update(id, payload);
        toast.success('Product updated');
      } else {
        await productService.create(payload);
        toast.success('Product created');
      }
      navigate('/admin/products');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="text-link back-link" to="/admin/products">← Back to products</Link>
      <PageHeading eyebrow="Administration" title={isEdit ? 'Edit product' : 'Add product'}>
        {isEdit ? 'Update product pricing, description, or stock quantity.' : 'Add a new product to the store catalog.'}
      </PageHeading>
      {loading ? <p className="muted">Loading product…</p> : (
        <form className="panel form-panel" onSubmit={submit}>
          <label>
            Product name
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={150} required />
          </label>
          <label>
            Description
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} maxLength={2000} rows={4} required />
          </label>
          <div className="form-grid">
            <label>
              Price (INR)
              <input type="number" min="0.01" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
            </label>
            <label>
              Stock quantity
              <input type="number" min="0" step="1" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} required />
            </label>
          </div>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="form-actions">
            <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : isEdit ? 'Update product' : 'Create product'}</button>
            <Link className="btn secondary" to="/admin/products">Cancel</Link>
          </div>
        </form>
      )}
    </>
  );
}

function CreateAdminDialog({ onClose, onCreated }) {
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', phoneNumber: '', address: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const errs = validateRegister(form);
    const first = Object.values(errs)[0];
    if (first) { setError(first); return; }
    setBusy(true);
    setError('');
    try {
      await userService.createAdmin(form);
      toast.success('Administrator account created');
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Create administrator" onClose={onClose}>
      <form className="form-panel" onSubmit={submit}>
        <label>Full name<input value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} required /></label>
        <label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Password<input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required /></label>
        <label>Confirm password<input type="password" value={form.confirmPassword} onChange={e => setForm({ ...form, confirmPassword: e.target.value })} required /></label>
        <label>Phone number<input value={form.phoneNumber} onChange={e => setForm({ ...form, phoneNumber: e.target.value })} required /></label>
        <label>Address<input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} required /></label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create admin'}</button>
      </form>
    </Dialog>
  );
}

export function AdminUsers() {
  const { customer: currentAdmin } = useShop();
  const resource = useResource(userService.all);
  const [query, setQuery] = useState('');
  const [view, setView] = useState(null);
  const [viewOrders, setViewOrders] = useState([]);
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);

  async function inspectUser(u) {
    setView(u);
    setViewOrders([]);
    try {
      setViewOrders(await orderService.byUser(u.id));
    } catch {
      setViewOrders([]);
    }
  }

  async function toggleStatus(u) {
    try {
      await userService.setStatus(u.id, !u.active);
      toast.success(u.active ? 'Account deactivated' : 'Account activated');
      resource.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Administration"
        title="Customer & User Management"
        action={<button className="btn primary" onClick={() => setShowCreateAdmin(true)}><UserPlus size={16} /> New admin</button>}
      >
        View registered customers, order history, and account status.
      </PageHeading>
      <div className="filter-bar">
        <input aria-label="Search users" placeholder="Search name or email…" value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      <Resource resource={resource}>
        {data => {
          const list = data.filter(u => (u.fullName + ' ' + u.email).toLowerCase().includes(query.toLowerCase()));
          return list.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
                <tbody>
                  {list.map(u => (
                    <tr key={u.id}>
                      <td>{u.fullName}<small className="table-sub">#{u.id}</small></td>
                      <td>{u.email}</td>
                      <td><Badge value={u.role === 'ADMIN' ? 'CONFIRMED' : 'PLACED'} /> {u.role}</td>
                      <td><Badge value={u.active ? 'SUCCESS' : 'FAILED'} /> {u.active ? 'Active' : 'Disabled'}</td>
                      <td>{date(u.createdAt)}</td>
                      <td>
                        <div className="row-actions">
                          <button className="icon-button" aria-label={'View ' + u.fullName} onClick={() => inspectUser(u)}><Eye size={16} /></button>
                          {u.id !== currentAdmin?.id && (
                            <button className="btn secondary small" onClick={() => toggleStatus(u)}>
                              {u.active ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title={query ? 'No matching users' : 'No users yet'} />;
        }}
      </Resource>
      {view && (
        <Dialog title={view.fullName + ' (#' + view.id + ')'} onClose={() => setView(null)}>
          <dl className="details-list">
            <dt>Email</dt><dd>{view.email}</dd>
            <dt>Role</dt><dd>{view.role}</dd>
            <dt>Status</dt><dd>{view.active ? 'Active' : 'Disabled'}</dd>
            <dt>Phone</dt><dd>{view.phoneNumber}</dd>
            <dt>Address</dt><dd>{view.address}</dd>
            <dt>Joined</dt><dd>{date(view.createdAt)}</dd>
          </dl>
          <h3 style={{ marginTop: 18 }}>Order history ({viewOrders.length})</h3>
          {viewOrders.length ? (
            <div className="table-wrap" style={{ marginTop: 8 }}>
              <table>
                <thead><tr><th>Order</th><th>Status</th><th>Total</th><th>Date</th></tr></thead>
                <tbody>
                  {viewOrders.map(o => (
                    <tr key={o.id}>
                      <td><Link to={'/admin/orders/' + o.id} onClick={() => setView(null)}>#{o.id}</Link></td>
                      <td><Badge value={o.orderStatus} /></td>
                      <td>{money(o.totalAmount)}</td>
                      <td>{date(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">No orders placed by this user.</p>}
        </Dialog>
      )}
      {showCreateAdmin && <CreateAdminDialog onClose={() => setShowCreateAdmin(false)} onCreated={() => { setShowCreateAdmin(false); resource.reload(); }} />}
    </>
  );
}

export function AdminOrders() {
  const resource = useResource(orderService.all);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  return (
    <>
      <PageHeading eyebrow="Administration" title="Order Management">
        Review all customer orders and update fulfillment status.
      </PageHeading>
      <div className="filter-bar">
        <input aria-label="Search orders" placeholder="Search order ID or customer ID…" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Filter order status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="ALL">All statuses</option>
          {['PLACED', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <Resource resource={resource}>
        {data => {
          const list = data.filter(o => {
            const matchesStatus = statusFilter === 'ALL' || o.orderStatus === statusFilter;
            const matchesQuery = !query.trim() || String(o.id).includes(query.trim()) || String(o.userId).includes(query.trim());
            return matchesStatus && matchesQuery;
          });
          return list.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th><th>Action</th></tr></thead>
                <tbody>
                  {list.map(o => (
                    <tr key={o.id}>
                      <td><Link to={'/admin/orders/' + o.id}>#{o.id}</Link></td>
                      <td>#{o.userId}</td>
                      <td>{date(o.createdAt)}</td>
                      <td><Badge value={o.orderStatus} /></td>
                      <td>{money(o.totalAmount)}</td>
                      <td><Link className="text-link" to={'/admin/orders/' + o.id}>Manage</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title="No matching orders" />;
        }}
      </Resource>
    </>
  );
}

export function AdminOrderDetails() {
  const { id } = useParams();
  const resource = useResource(() => orderService.one(id), [id]);
  const [customerInfo, setCustomerInfo] = useState(null);
  const [action, setAction] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!resource.data?.userId) return;
    userService.one(resource.data.userId).then(setCustomerInfo).catch(() => setCustomerInfo(null));
  }, [resource.data?.userId]);

  async function confirm(order) {
    setBusy(true);
    try {
      if (action === 'cancel') await orderService.cancel(id);
      else await orderService.status(id, nextStatus[order.orderStatus]);
      toast.success('Order updated');
      setAction('');
      resource.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="text-link back-link" to="/admin/orders">← All orders</Link>
      <Resource resource={resource}>
        {o => (
          <>
            <PageHeading eyebrow="Administration" title={'Order #' + o.id} action={<Badge value={o.orderStatus} />}>
              Customer #{o.userId} {customerInfo ? `(${customerInfo.fullName} · ${customerInfo.email})` : ''} · {date(o.createdAt)}
            </PageHeading>
            <div className="two-column">
              <div className="panel">
                <h2>Order items</h2>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Subtotal</th></tr></thead>
                    <tbody>
                      {o.items.map(i => (
                        <tr key={i.id || i.productId}>
                          <td>{i.productName} <small className="table-sub">#{i.productId}</small></td>
                          <td>{i.quantity}</td>
                          <td>{money(i.unitPrice)}</td>
                          <td>{money(i.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <aside className="panel summary">
                <h2>Fulfillment actions</h2>
                <div className="summary-line total"><strong>Total</strong><strong>{money(o.totalAmount)}</strong></div>
                {nextStatus[o.orderStatus] && (
                  <button className="btn primary full" onClick={() => setAction('status')}>
                    Mark {nextStatus[o.orderStatus].toLowerCase()}
                  </button>
                )}
                {canCancel(o.orderStatus) && (
                  <button className="btn secondary full" onClick={() => setAction('cancel')}>
                    Cancel order
                  </button>
                )}
              </aside>
            </div>
            {['cancel', 'status'].includes(action) && (
              <ConfirmDialog
                title={action === 'cancel' ? 'Cancel order?' : 'Update order status?'}
                message={action === 'cancel' ? 'This will mark the order as cancelled.' : 'Move order #' + o.id + ' to ' + nextStatus[o.orderStatus] + '?'}
                onClose={() => setAction('')}
                onConfirm={() => confirm(o)}
                busy={busy}
              />
            )}
          </>
        )}
      </Resource>
    </>
  );
}

export function AdminPayments() {
  const resource = useResource(paymentService.all);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detail, setDetail] = useState(null);
  const [refund, setRefund] = useState(null);
  const [busy, setBusy] = useState(false);

  async function confirmRefund() {
    setBusy(true);
    try {
      await paymentService.refund(refund.id);
      toast.success('Payment refunded');
      setRefund(null);
      resource.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="Administration" title="Payment Management">
        Monitor all simulated payments and process refunds.
      </PageHeading>
      <div className="filter-bar">
        <input aria-label="Search payments" placeholder="Search payment ID or order ID…" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Filter payment status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="ALL">All statuses</option>
          {['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <Resource resource={resource}>
        {data => {
          const list = data.filter(p => {
            const matchesStatus = statusFilter === 'ALL' || p.paymentStatus === statusFilter;
            const q = query.trim();
            const matchesQuery = !q || String(p.id).includes(q) || String(p.orderId).includes(q);
            return matchesStatus && matchesQuery;
          });
          return list.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Payment</th><th>Order</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  {list.map(p => (
                    <tr key={p.id}>
                      <td><button className="text-link" onClick={() => setDetail(p)}>#{p.id}</button></td>
                      <td><Link to={'/admin/orders/' + p.orderId}>#{p.orderId}</Link></td>
                      <td>#{p.userId}</td>
                      <td>{p.paymentMethod}</td>
                      <td>{money(p.amount)}</td>
                      <td><Badge value={p.paymentStatus} /></td>
                      <td>{date(p.createdAt)}</td>
                      <td>
                        {p.paymentStatus === 'SUCCESS' && (
                          <button className="btn secondary small" onClick={() => setRefund(p)}>Refund</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title="No matching payments" />;
        }}
      </Resource>
      {detail && (
        <Dialog title={'Payment #' + detail.id} onClose={() => setDetail(null)}>
          <dl className="details-list">
            <dt>Status</dt><dd><Badge value={detail.paymentStatus} /></dd>
            <dt>Order</dt><dd>#{detail.orderId}</dd>
            <dt>Customer</dt><dd>#{detail.userId}</dd>
            <dt>Amount</dt><dd>{money(detail.amount)}</dd>
            <dt>Method</dt><dd>{detail.paymentMethod}</dd>
            <dt>Reference</dt><dd>{detail.paymentReference}</dd>
            <dt>Transaction</dt><dd>{detail.transactionId || '—'}</dd>
            <dt>Failure reason</dt><dd>{detail.failureReason || '—'}</dd>
            <dt>Refund reference</dt><dd>{detail.refundReference || '—'}</dd>
          </dl>
        </Dialog>
      )}
      {refund && (
        <ConfirmDialog
          title="Refund payment?"
          message={'Simulate refund for payment #' + refund.id + ' (' + money(refund.amount) + ')?'}
          onClose={() => setRefund(null)}
          onConfirm={confirmRefund}
          busy={busy}
        />
      )}
    </>
  );
}
