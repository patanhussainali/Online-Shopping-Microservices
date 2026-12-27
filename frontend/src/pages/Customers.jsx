import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowRight, UserRound } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useResource } from '../hooks/useResource';
import { userService } from '../services/userService';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import { errorMessage } from '../services/api';
import { validateUser } from '../utils/validators';
import { money, date } from '../utils/format';
import { Resource, Empty, PageHeading, Badge } from '../components/UI';

export const blankUser = { fullName:'', email:'', password:'', phoneNumber:'', address:'' };
export function UserFields({ form, setForm, editing = false }) {
  const field = key => ({ value:form[key], onChange:e => setForm({ ...form, [key]:e.target.value }), required:true });
  return <div className="form-grid"><label>Full name<input {...field('fullName')} maxLength={150} placeholder="Your full name"/></label>
    <label>Email address<input {...field('email')} type="email" maxLength={255} placeholder="you@example.com"/></label>
    <label>{editing ? 'Password for this update' : 'Password'}<input {...field('password')} type="password" autoComplete="new-password"/></label>
    <label>Phone number<input {...field('phoneNumber')} type="tel" maxLength={20} placeholder="Phone number"/></label>
    <label className="span-all">Address<textarea {...field('address')} maxLength={500} rows={3} placeholder="Street, city, state"/></label></div>;
}
export function Register() {
  const [form,setForm] = useState(blankUser), [busy,setBusy] = useState(false), [error,setError] = useState('');
  const { setCustomer } = useShop(); const navigate = useNavigate();
  async function submit(e) {
    e.preventDefault(); const invalid = validateUser(form); if (invalid) { setError(invalid); return; }
    setBusy(true); setError('');
    try { const user = await userService.create(form); setCustomer({ id:user.id, fullName:user.fullName }); toast.success('Account created'); navigate('/dashboard/profile'); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return <div className="shell page narrow"><PageHeading eyebrow="Customer account" title="Create an account">Enter your details to register with the store.</PageHeading>
    <form className="panel form-panel" onSubmit={submit}><UserFields form={form} setForm={setForm}/>{error && <p role="alert" className="form-error">{error}</p>}
      <div className="form-actions"><button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'} <ArrowRight size={17}/></button><Link className="text-link" to="/login">Already registered?</Link></div></form></div>;
}
export function CustomerPicker({ onSelect }) {
  const users = useResource(userService.all); const [id,setId] = useState('');
  return <Resource resource={users}>{list => list.length ? <form className="picker" onSubmit={e => { e.preventDefault(); const u = list.find(x => String(x.id) === id); if (u) onSelect({id:u.id, fullName:u.fullName}); }}>
    <label>Existing customer<select required value={id} onChange={e => setId(e.target.value)}><option value="">Select a customer</option>{list.map(u => <option key={u.id} value={u.id}>{u.fullName} · #{u.id}</option>)}</select></label>
    <button className="btn secondary">Select customer</button></form> : <Empty title="No customers yet" to="/register" action="Register a customer"/>}</Resource>;
}
export function Login() {
  const { setCustomer } = useShop(); const navigate = useNavigate();
  return <div className="shell page narrow"><PageHeading eyebrow="Customer access" title="Sign-in unavailable">The current services do not provide an authentication endpoint. For local testing, select an existing customer below.</PageHeading>
    <div className="panel form-panel"><h2><UserRound size={20}/> Select a customer</h2><CustomerPicker onSelect={u => { setCustomer(u); navigate('/dashboard/profile'); }}/><p className="muted">New to the store? <Link className="text-link" to="/register">Create an account</Link></p></div></div>;
}
export function Profile() {
  const { customer, setCustomer } = useShop();
  const user = useResource(() => customer ? userService.one(customer.id) : Promise.resolve(null),[customer?.id]);
  const orders = useResource(() => customer ? orderService.forCustomer(customer.id) : Promise.resolve([]),[customer?.id]);
  const products = useResource(productService.all);
  return <><PageHeading eyebrow="Customer workspace" title="My profile">View the selected customer's details and orders.</PageHeading>
    {!customer ? <div className="panel form-panel"><h2>Select a customer</h2><CustomerPicker onSelect={setCustomer}/></div> : <>
      <Resource resource={user}>{u => <div className="panel form-panel"><div className="section-heading"><h2>{u.fullName}</h2><button className="btn secondary" onClick={() => setCustomer(null)}>Change customer</button></div>
      <dl className="details-list"><dt>Email</dt><dd>{u.email}</dd><dt>Phone</dt><dd>{u.phoneNumber}</dd><dt>Address</dt><dd>{u.address}</dd><dt>Joined</dt><dd>{date(u.createdAt)}</dd></dl>
      <div className="inline-actions"><Link className="text-link" to={'/dashboard/orders?userId='+customer.id}>My orders <ArrowRight size={16}/></Link>
      <Link className="text-link" to={'/dashboard/payment-history?userId='+customer.id}>My payment history <ArrowRight size={16}/></Link>
      <Link className="text-link" to="/cart">Shopping cart <ArrowRight size={16}/></Link></div></div>}</Resource>
      <section className="section"><Resource resource={orders}>{list => <div className="metric-grid customer-metrics">
        {[['Total orders',list.length],['Pending orders',list.filter(o => ['PLACED','CONFIRMED','PROCESSING','SHIPPED'].includes(o.orderStatus)).length],['Completed orders',list.filter(o => o.orderStatus === 'DELIVERED').length]].map(([label,count]) => <div className="metric" key={label}><span>{label}</span><strong>{count}</strong></div>)}
      </div>}</Resource></section>
      <section className="section"><Resource resource={products}>{list => <div className="metric"><span>Products available</span><strong>{list.filter(p => p.quantity > 0).length}</strong><Link className="text-link" to="/products">Browse products</Link></div>}</Resource></section>
      <section className="section"><h2>Order history</h2><Resource resource={orders}>{list => list.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>{list.map(o => <tr key={o.id}><td><Link to={'/dashboard/orders/'+o.id}>#{o.id}</Link></td><td>{date(o.createdAt)}</td><td><Badge value={o.orderStatus}/></td><td>{money(o.totalAmount)}</td></tr>)}</tbody></table></div> : <Empty title="No orders yet" to="/products" action="Shop products"/>}</Resource></section></>}
  </>;
}

