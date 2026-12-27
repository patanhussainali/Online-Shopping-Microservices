import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Users, ClipboardList, CreditCard, ArrowRight, Download } from 'lucide-react';
import { useResource } from '../hooks/useResource';
import { productService } from '../services/productService';
import { userService } from '../services/userService';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { money, date } from '../utils/format';
import { Resource, PageHeading, Badge, Empty } from '../components/UI';

const loadAll = () => Promise.all([productService.all(),userService.all(),orderService.all(),paymentService.all()]);
export function Overview() {
  const resource = useResource(loadAll);
  return <><PageHeading eyebrow="Workspace" title="Dashboard overview">A live view of your shopping platform.</PageHeading>
    <Resource resource={resource}>{([products,users,orders,payments]) => {
      const metrics = [['Products',products.length,Package,'products'],['Customers',users.length,Users,'users'],['Orders',orders.length,ClipboardList,'orders'],['Payments',payments.length,CreditCard,'payments/history']];
      const statuses = ['PLACED','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED'];
      const paymentStatuses = ['SUCCESS','FAILED','REFUNDED','PENDING'];
      const stockGroups = [['In stock',products.filter(p => p.quantity > 0).length],['Out of stock',products.filter(p => p.quantity === 0).length]];
      return <><div className="metric-grid">{metrics.map(([label,n,Icon,path]) => <Link className="metric" key={label} to={'/dashboard/'+path}><span className="metric-icon"><Icon size={21}/></span><span>{label}</span><strong>{n}</strong><ArrowRight size={16}/></Link>)}</div>
        <div className="overview-grid"><section className="panel"><div className="section-heading"><h2>Order distribution</h2></div><div className="bars">{statuses.map(s => {const count = orders.filter(o => o.orderStatus === s).length;return <div className="bar-row" key={s}><span>{s}</span><div><i style={{width:(orders.length ? count/orders.length*100 : 0)+'%'}}/></div><strong>{count}</strong></div>;})}</div></section>
        <section className="panel"><h2>Payment distribution</h2><div className="bars">{paymentStatuses.map(s => {const count = payments.filter(p => p.paymentStatus === s).length;return <div className="bar-row" key={s}><span>{s}</span><div><i style={{width:(payments.length ? count/payments.length*100 : 0)+'%'}}/></div><strong>{count}</strong></div>;})}</div>
          <p className="big-number">{money(payments.filter(p => p.paymentStatus === 'SUCCESS').reduce((n,p) => n+Number(p.amount),0))}</p><p className="muted">Total successful payments</p><Link className="text-link" to="/dashboard/reports">Open reports <ArrowRight size={16}/></Link></section></div>
        <section className="section panel"><h2>Product inventory</h2><div className="bars">{stockGroups.map(([label,count]) => <div className="bar-row" key={label}><span>{label}</span><div><i style={{width:(products.length ? count/products.length*100 : 0)+'%'}}/></div><strong>{count}</strong></div>)}</div></section>
        <section className="section"><div className="section-heading"><h2>Recent orders</h2><Link className="text-link" to="/dashboard/orders">All orders <ArrowRight size={16}/></Link></div>
          {orders.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>{[...orders].sort((a,b) => b.id-a.id).slice(0,5).map(o => <tr key={o.id}><td><Link to={'/dashboard/orders/'+o.id}>#{o.id}</Link></td><td>{date(o.createdAt)}</td><td><Badge value={o.orderStatus}/></td><td>{money(o.totalAmount)}</td></tr>)}</tbody></table></div> : <Empty title="No orders yet" to="/products" action="Browse products"/>}</section></>;
    }}</Resource></>;
}
const reportColumns = {
  Orders: ['id','userId','orderStatus','totalAmount','createdAt'],
  Payments: ['id','orderId','paymentMethod','paymentStatus','amount','createdAt'],
  Products: ['id','name','price','quantity','createdDate'],
  Customers: ['id','fullName','email','createdAt']
};
function csvCell(value) { const text = String(value ?? ''); const safe = /^[=+@-]/.test(text) ? "'"+text : text; return '"'+safe.replaceAll('"','""')+'"'; }
export function Reports() {
  const resource = useResource(loadAll); const [type,setType] = useState('Orders'), [from,setFrom] = useState(''), [to,setTo] = useState(''), [query,setQuery] = useState('');
  return <><PageHeading eyebrow="Workspace" title="Reports">Filter records by date and export the current report.</PageHeading>
    <div className="filter-bar"><input aria-label="Search report" placeholder="Search report…" value={query} onChange={e => setQuery(e.target.value)}/><select aria-label="Report type" value={type} onChange={e => setType(e.target.value)}>{Object.keys(reportColumns).map(t => <option key={t}>{t}</option>)}</select>
    <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label></div>
    <Resource resource={resource}>{([products,users,orders,payments]) => {
      const source = {Products:products,Customers:users,Orders:orders,Payments:payments}[type], columns = reportColumns[type];
      const rows = source.filter(row => {const d = String(row.createdAt || row.createdDate || '').slice(0,10);return (!from || d >= from) && (!to || d <= to) && columns.some(k => String(row[k] ?? '').toLowerCase().includes(query.toLowerCase()));});
      function exportCsv() {const content = [columns.map(csvCell).join(','),...rows.map(row => columns.map(k => csvCell(row[k])).join(','))].join('\n');
        const url = URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})); const a = document.createElement('a');a.href=url;a.download=type.toLowerCase()+'-report.csv';a.click();URL.revokeObjectURL(url);}
      return <><div className="section-heading"><p className="muted">{rows.length} records</p><button className="btn secondary" disabled={!rows.length} onClick={exportCsv}><Download size={16}/> Export CSV</button></div>
      {rows.length ? <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id}>{columns.map(c => <td key={c}>{c.toLowerCase().includes('date') || c === 'createdAt' ? date(row[c]) : String(row[c] ?? '—')}</td>)}</tr>)}</tbody></table></div> : <Empty title="No records in this range"/>}</>;
    }}</Resource></>;
}

