import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useResource } from '../hooks/useResource';
import { paymentService } from '../services/paymentService';
import { orderService } from '../services/orderService';
import { errorMessage } from '../services/api';
import { money, date } from '../utils/format';
import { Resource, Empty, PageHeading, Badge, Dialog, ConfirmDialog } from '../components/UI';

export function Payments() {
  const [params,setParams] = useSearchParams(); const [orderId,setOrderId] = useState(params.get('orderId') || '');
  const [method,setMethod] = useState('UPI'), [outcome,setOutcome] = useState('SUCCESS'), [result,setResult] = useState(null), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const orders = useResource(orderService.all);
  const selected = orders.data?.find(o => String(o.id) === String(orderId));
  async function submit(e) {
    e.preventDefault(); if (!orderId) return; setBusy(true); setError(''); setResult(null);
    try { const p = await paymentService.create({orderId:Number(orderId),paymentMethod:method,simulationOutcome:outcome}); setResult(p); toast.success('Payment processed'); }
    catch(err) {setError(errorMessage(err));} finally {setBusy(false);}
  }
  return <><PageHeading eyebrow="SIMULATED PAYMENT" title="Payments">Process a simulated payment for an eligible order. No real payment details are collected.</PageHeading>
    <div className="two-column"><section className="panel form-panel"><Resource resource={orders}>{list => <form className="form-panel" onSubmit={submit}>
      <label>Order<select required value={orderId} onChange={e => {setOrderId(e.target.value);setParams(e.target.value ? {orderId:e.target.value} : {});setResult(null);}}><option value="">Select an order</option>
      {list.filter(o => ['PLACED','CONFIRMED'].includes(o.orderStatus)).map(o => <option key={o.id} value={o.id}>#{o.id} · {money(o.totalAmount)} · {o.orderStatus}</option>)}</select></label>
      {selected && <div className="notice">Order #{selected.id} · Customer #{selected.userId} · {selected.items.length} item lines · <strong>{money(selected.totalAmount)}</strong></div>}
      <label>Payment method<select value={method} onChange={e => setMethod(e.target.value)}>{['UPI','CREDIT_CARD','DEBIT_CARD','NET_BANKING'].map(m => <option key={m} value={m}>{m.replaceAll('_',' ')}</option>)}</select></label>
      <label>Simulation outcome<select value={outcome} onChange={e => setOutcome(e.target.value)}><option value="SUCCESS">Success</option><option value="FAILED">Failed</option></select></label>
      {error && <p className="form-error" role="alert">{error}</p>}<button className="btn primary" disabled={busy || !orderId}>{busy ? 'Processing…' : 'Process payment'}</button>
    </form>}</Resource></section>
    <aside className="panel summary"><h2>Payment result</h2>{result ? <><Badge value={result.paymentStatus}/><p>Reference {result.paymentReference}</p><p>Transaction {result.transactionId || '—'}</p><p>{money(result.amount)}</p><Link className="text-link" to="/dashboard/payments/history">View payment history</Link></> : <p className="muted">The payment result will appear here. This service simulates payments.</p>}
      <Link className="btn secondary full" to="/dashboard/payments/history">Payment history</Link></aside></div></>;
}
function PaymentDetail({ id, onClose }) {
  const resource = useResource(() => paymentService.one(id),[id]);
  const status = useResource(() => paymentService.status(id),[id]);
  return <Dialog title={'Payment #'+id} onClose={onClose}><Resource resource={resource}>{p => <dl className="details-list"><dt>Status</dt><dd><Badge value={p.paymentStatus}/></dd><dt>Order</dt><dd>#{p.orderId}</dd><dt>Amount</dt><dd>{money(p.amount)}</dd><dt>Method</dt><dd>{p.paymentMethod}</dd><dt>Reference</dt><dd>{p.paymentReference}</dd><dt>Transaction</dt><dd>{p.transactionId || '—'}</dd><dt>Failure reason</dt><dd>{p.failureReason || '—'}</dd><dt>Refund reference</dt><dd>{p.refundReference || '—'}</dd></dl>}</Resource>
    <Resource resource={status}>{s => <p className="muted">Current status: {s.paymentStatus}</p>}</Resource></Dialog>;
}
export function PaymentHistory() {
  const resource = useResource(paymentService.all); const [refund,setRefund] = useState(null), [detail,setDetail] = useState(null), [busy,setBusy] = useState(false);
  const [params,setParams] = useSearchParams(); const userId = params.get('userId');
  const [order,setOrder] = useState(''), [lookup,setLookup] = useState(null), [lookupError,setLookupError] = useState('');
  async function find(e) {e.preventDefault();setLookup(null);setLookupError('');try {setLookup(await paymentService.byOrder(order));}catch(err){setLookupError(errorMessage(err));}}
  async function confirm() {setBusy(true);try {await paymentService.refund(refund.id);toast.success('Payment refunded');setRefund(null);setLookup(null);resource.reload();}catch(err){toast.error(errorMessage(err));}finally{setBusy(false);}}
  return <><PageHeading eyebrow="Workspace" title="Payment history" action={<Link className="btn primary" to="/dashboard/payments">Process payment</Link>}>Review payment records and refunds.</PageHeading>
    {userId && <div className="notice">Showing customer #{userId} <button className="text-link" onClick={() => setParams({})}>Show all</button></div>}
    <form className="filter-bar" onSubmit={find}><input type="number" min="1" required placeholder="Find by order ID" value={order} onChange={e => setOrder(e.target.value)}/><button className="btn secondary">Find payment</button></form>
    {lookupError && <p role="alert" className="form-error">{lookupError}</p>}{lookup && (lookup.length ? lookup.map(p => <div className="notice" key={p.id}>Order #{p.orderId} · <Badge value={p.paymentStatus}/> · {money(p.amount)} <button className="text-link" onClick={() => setDetail(p.id)}>View details</button></div>) : <p className="notice">No payment found for this order.</p>)}
    <Resource resource={resource}>{data => {const list = userId ? data.filter(p => String(p.userId) === userId) : data;return list.length ? <div className="table-wrap"><table><thead><tr><th>Payment</th><th>Order</th><th>Amount</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>{list.map(p => <tr key={p.id}>
      <td><button className="text-link" onClick={() => setDetail(p.id)}>#{p.id}</button></td><td><Link to={'/dashboard/orders/'+p.orderId}>#{p.orderId}</Link></td><td>{money(p.amount)}</td><td><Badge value={p.paymentStatus}/></td><td>{date(p.createdAt)}</td>
      <td>{p.paymentStatus === 'SUCCESS' && <button className="btn secondary small" onClick={() => setRefund(p)}>Refund</button>}</td></tr>)}</tbody></table></div> : <Empty title="No payments yet" to="/dashboard/payments" action="Process payment"/>;}}</Resource>
    {detail != null && <PaymentDetail id={detail} onClose={() => setDetail(null)}/>}
    {refund && <ConfirmDialog title="Refund payment?" message={'Refund payment #'+refund.id+' for '+money(refund.amount)+'?'} onClose={() => setRefund(null)} onConfirm={confirm} busy={busy}/>}</>;
}

