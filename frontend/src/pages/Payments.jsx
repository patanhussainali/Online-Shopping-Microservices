import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useShop } from '../context/ShopContext';
import { useResource } from '../hooks/useResource';
import { paymentService } from '../services/paymentService';
import { orderService } from '../services/orderService';
import { errorMessage } from '../services/api';
import { money, date } from '../utils/format';
import { Resource, Empty, PageHeading, Badge, Dialog } from '../components/UI';

export function Payments() {
  const { customer } = useShop();
  const [params, setParams] = useSearchParams();
  const [orderId, setOrderId] = useState(params.get('orderId') || '');
  const [method, setMethod] = useState('UPI');
  const [outcome, setOutcome] = useState('SUCCESS');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const orders = useResource(() => customer ? orderService.byUser(customer.id) : Promise.resolve([]), [customer?.id]);
  const selected = orders.data?.find(o => String(o.id) === String(orderId));

  async function submit(e) {
    e.preventDefault();
    if (!orderId) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const p = await paymentService.create({ orderId: Number(orderId), paymentMethod: method, simulationOutcome: outcome });
      setResult(p);
      toast.success('Payment processed');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="SIMULATED PAYMENT" title="Payments">
        Process a simulated payment for one of your eligible orders. No real payment details are collected.
      </PageHeading>
      <div className="two-column">
        <section className="panel form-panel">
          <Resource resource={orders}>
            {list => (
              <form className="form-panel" onSubmit={submit}>
                <label>
                  Order
                  <select required value={orderId} onChange={e => { setOrderId(e.target.value); setParams(e.target.value ? { orderId: e.target.value } : {}); setResult(null); }}>
                    <option value="">Select an order</option>
                    {list.filter(o => ['PLACED', 'CONFIRMED'].includes(o.orderStatus)).map(o => (
                      <option key={o.id} value={o.id}>#{o.id} · {money(o.totalAmount)} · {o.orderStatus}</option>
                    ))}
                  </select>
                </label>
                {selected && <div className="notice">Order #{selected.id} · {selected.items.length} item lines · <strong>{money(selected.totalAmount)}</strong></div>}
                <label>
                  Payment method
                  <select value={method} onChange={e => setMethod(e.target.value)}>
                    {['UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'].map(m => <option key={m} value={m}>{m.replaceAll('_', ' ')}</option>)}
                  </select>
                </label>
                <label>
                  Simulation outcome
                  <select value={outcome} onChange={e => setOutcome(e.target.value)}>
                    <option value="SUCCESS">Success</option>
                    <option value="FAILED">Failed</option>
                  </select>
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="btn primary" disabled={busy || !orderId}>{busy ? 'Processing…' : 'Process payment'}</button>
              </form>
            )}
          </Resource>
        </section>
        <aside className="panel summary">
          <h2>Payment result</h2>
          {result ? (
            <>
              <Badge value={result.paymentStatus} />
              <p>Reference {result.paymentReference}</p>
              <p>Transaction {result.transactionId || '—'}</p>
              <p>{money(result.amount)}</p>
              <Link className="text-link" to="/dashboard/payments/history">View payment history</Link>
            </>
          ) : <p className="muted">The payment result will appear here. This service simulates payments.</p>}
          <Link className="btn secondary full" to="/dashboard/payments/history">Payment history</Link>
        </aside>
      </div>
    </>
  );
}

function PaymentDetail({ id, onClose }) {
  const resource = useResource(() => paymentService.one(id), [id]);
  const status = useResource(() => paymentService.status(id), [id]);
  return (
    <Dialog title={'Payment #' + id} onClose={onClose}>
      <Resource resource={resource}>
        {p => (
          <dl className="details-list">
            <dt>Status</dt><dd><Badge value={p.paymentStatus} /></dd>
            <dt>Order</dt><dd>#{p.orderId}</dd>
            <dt>Amount</dt><dd>{money(p.amount)}</dd>
            <dt>Method</dt><dd>{p.paymentMethod}</dd>
            <dt>Reference</dt><dd>{p.paymentReference}</dd>
            <dt>Transaction</dt><dd>{p.transactionId || '—'}</dd>
            <dt>Failure reason</dt><dd>{p.failureReason || '—'}</dd>
            <dt>Refund reference</dt><dd>{p.refundReference || '—'}</dd>
          </dl>
        )}
      </Resource>
      <Resource resource={status}>{s => <p className="muted">Current status: {s.paymentStatus}</p>}</Resource>
    </Dialog>
  );
}

export function PaymentHistory() {
  const resource = useResource(paymentService.mine);
  const [detail, setDetail] = useState(null);
  const [order, setOrder] = useState('');
  const [lookup, setLookup] = useState(null);
  const [lookupError, setLookupError] = useState('');

  async function find(e) {
    e.preventDefault();
    setLookup(null);
    setLookupError('');
    try {
      setLookup(await paymentService.byOrder(order));
    } catch (err) {
      setLookupError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeading eyebrow="Customer account" title="My payment history" action={<Link className="btn primary" to="/dashboard/payments">Process payment</Link>}>
        Review your simulated payment records.
      </PageHeading>
      <form className="filter-bar" onSubmit={find}>
        <input type="number" min="1" required placeholder="Find by order ID" value={order} onChange={e => setOrder(e.target.value)} />
        <button className="btn secondary">Find payment</button>
      </form>
      {lookupError && <p role="alert" className="form-error">{lookupError}</p>}
      {lookup && (lookup.length ? lookup.map(p => (
        <div className="notice" key={p.id}>
          Order #{p.orderId} · <Badge value={p.paymentStatus} /> · {money(p.amount)}{' '}
          <button className="text-link" onClick={() => setDetail(p.id)}>View details</button>
        </div>
      )) : <p className="notice">No payment found for this order.</p>)}
      <Resource resource={resource}>
        {list => list.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Payment</th><th>Order</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {list.map(p => (
                  <tr key={p.id}>
                    <td><button className="text-link" onClick={() => setDetail(p.id)}>#{p.id}</button></td>
                    <td><Link to={'/dashboard/orders/' + p.orderId}>#{p.orderId}</Link></td>
                    <td>{money(p.amount)}</td>
                    <td>{p.paymentMethod}</td>
                    <td><Badge value={p.paymentStatus} /></td>
                    <td>{date(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No payments yet" to="/dashboard/payments" action="Process payment" />}
      </Resource>
      {detail != null && <PaymentDetail id={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
