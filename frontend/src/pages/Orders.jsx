import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useResource } from '../hooks/useResource';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { productService } from '../services/productService';
import { errorMessage } from '../services/api';
import { money, date, nextStatus, canCancel } from '../utils/format';
import { Resource, Empty, PageHeading, Badge, Dialog, ConfirmDialog } from '../components/UI';
import { CustomerPicker } from './Customers';

export function Checkout() {
  const { cart, clear, customer, setCustomer } = useShop(); const navigate = useNavigate();
  const [busy,setBusy] = useState(false), [error,setError] = useState('');
  const total = cart.reduce((n,i) => n+i.price*i.quantity,0);
  async function place() {
    if (!customer || !cart.length || busy) return;
    setBusy(true); setError('');
    try { const order = await orderService.create({ userId:customer.id, items:cart.map(i => ({productId:i.id,quantity:i.quantity})) });
      clear(); toast.success('Order placed'); navigate('/dashboard/orders/'+order.id);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return <div className="shell page"><PageHeading eyebrow="Shopping bag" title="Checkout">Confirm the customer and items to place your order.</PageHeading>
    {!cart.length ? <Empty title="Your cart is empty" to="/products" action="Browse products"/> : <div className="two-column">
      <section className="panel form-panel"><h2>Customer details</h2>{customer ? <><p>{customer.fullName} · #{customer.id}</p><button className="btn secondary" onClick={() => setCustomer(null)}>Change customer</button></> : <><p className="muted">Select a registered customer for this order.</p><CustomerPicker onSelect={setCustomer}/></>}</section>
      <aside className="panel summary"><h2>Order summary</h2>{cart.map(i => <div className="summary-line" key={i.id}><span>{i.name} × {i.quantity}</span><span>{money(i.price*i.quantity)}</span></div>)}
      <div className="summary-line total"><strong>Estimated total</strong><strong>{money(total)}</strong></div>
      <p className="muted">The order service calculates the final total.</p>{error && <p role="alert" className="form-error">{error}</p>}
      <button className="btn primary full" disabled={!customer || busy} onClick={place}>{busy ? 'Placing order…' : 'Place order'} <ArrowRight size={17}/></button></aside>
    </div>}</div>;
}
export function Orders() {
  const [params,setParams] = useSearchParams(); const userId = params.get('userId') || '';
  const [input,setInput] = useState(userId);
  const resource = useResource(() => userId ? orderService.forCustomer(userId) : orderService.all(),[userId]);
  return <><PageHeading eyebrow="Workspace" title="Orders">Review and manage customer orders.</PageHeading>
    <form className="filter-bar" onSubmit={e => { e.preventDefault(); setParams(input ? {userId:input} : {}); }}><input type="number" min="1" placeholder="Filter by customer ID" value={input} onChange={e => setInput(e.target.value)}/>
      <button className="btn secondary">Apply filter</button>{userId && <button type="button" className="btn secondary" onClick={() => {setInput('');setParams({});}}>Clear</button>}</form>
    <Resource resource={resource}>{list => list.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th></tr></thead>
      <tbody>{list.map(o => <tr key={o.id}><td><Link to={'/dashboard/orders/'+o.id}>#{o.id}</Link></td><td>#{o.userId}</td><td>{date(o.createdAt)}</td><td><Badge value={o.orderStatus}/></td><td>{money(o.totalAmount)}</td></tr>)}</tbody></table></div> : <Empty title="No orders found" to="/products" action="Browse products"/>}</Resource></>;
}
function OrderEdit({ order, onClose, onSaved }) {
  const [items,setItems] = useState(order.items.map(i => ({productId:i.productId, quantity:i.quantity})));
  const products = useResource(productService.all); const [busy,setBusy] = useState(false), [error,setError] = useState('');
  const update = (idx,key,value) => setItems(items.map((item,i) => i === idx ? {...item,[key]:Number(value)} : item));
  async function save(e) {
    e.preventDefault(); if (!items.length) { setError('Add at least one item.'); return; }
    setBusy(true); try { await orderService.update(order.id,{items}); toast.success('Order updated'); onSaved(); }
    catch (err) {setError(errorMessage(err));} finally {setBusy(false);}
  }
  return <Dialog title="Edit order items" onClose={onClose}><Resource resource={products}>{list => <form onSubmit={save} className="form-panel">
    {items.map((item,i) => <div className="edit-item" key={i}><select required value={item.productId} onChange={e => update(i,'productId',e.target.value)}>{list.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <input aria-label="Quantity" type="number" min="1" required value={item.quantity} onChange={e => update(i,'quantity',e.target.value)}/>
      <button type="button" className="icon-button" aria-label="Remove item" onClick={() => setItems(items.filter((_,j) => i !== j))}><Trash2 size={17}/></button></div>)}
    <button type="button" className="btn secondary" disabled={!list.length} onClick={() => setItems([...items,{productId:list[0].id,quantity:1}])}><Plus size={16}/> Add item</button>
    {error && <p className="form-error">{error}</p>}<button className="btn primary" disabled={busy}>Save order</button></form>}</Resource></Dialog>;
}
export function OrderDetails() {
  const { id } = useParams(); const resource = useResource(() => orderService.one(id),[id]);
  const [action,setAction] = useState(''), [busy,setBusy] = useState(false);
  async function confirm(order) {
    setBusy(true); try { if (action === 'cancel') await orderService.cancel(id); else await orderService.status(id,nextStatus[order.orderStatus]);
      toast.success('Order updated'); setAction(''); resource.reload();
    } catch (err) {toast.error(errorMessage(err));} finally {setBusy(false);}
  }
  return <><Link className="text-link back-link" to="/dashboard/orders">← All orders</Link><Resource resource={resource}>{o => <>
    <PageHeading eyebrow="Order details" title={'Order #'+o.id} action={<Badge value={o.orderStatus}/>}>Customer #{o.userId} · {date(o.createdAt)}</PageHeading>
    <div className="two-column"><div className="panel"><h2>Order items</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Subtotal</th></tr></thead>
    <tbody>{o.items.map(i => <tr key={i.id || i.productId}><td><Link to={'/products/'+i.productId}>{i.productName}</Link></td><td>{i.quantity}</td><td>{money(i.unitPrice)}</td><td>{money(i.subtotal)}</td></tr>)}</tbody></table></div></div>
    <aside className="panel summary"><h2>Order actions</h2><div className="summary-line total"><strong>Total</strong><strong>{money(o.totalAmount)}</strong></div>
      {nextStatus[o.orderStatus] && <button className="btn primary full" onClick={() => setAction('status')}>Mark {nextStatus[o.orderStatus].toLowerCase()}</button>}
      {o.orderStatus === 'PLACED' && <button className="btn secondary full" onClick={() => setAction('edit')}>Edit items</button>}
      {canCancel(o.orderStatus) && <button className="btn secondary full" onClick={() => setAction('cancel')}>Cancel order</button>}
      {['PLACED','CONFIRMED'].includes(o.orderStatus) && <Link className="btn secondary full" to={'/dashboard/payments?orderId='+o.id}>Process payment</Link>}
    </aside></div>
    {action === 'edit' && <OrderEdit order={o} onClose={() => setAction('')} onSaved={() => {setAction('');resource.reload();}}/>}
    {['cancel','status'].includes(action) && <ConfirmDialog title={action === 'cancel' ? 'Cancel order?' : 'Update order status?'} message={action === 'cancel' ? 'This will mark the order as cancelled.' : 'Move the order to '+nextStatus[o.orderStatus]+'?'} onClose={() => setAction('')} onConfirm={() => confirm(o)} busy={busy}/>}
  </>}</Resource></>;
}

