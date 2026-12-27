import React, { useEffect, useRef } from 'react';
import { AlertCircle, LoaderCircle, X, PackageOpen } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Loading() {
  return <div className="state"><LoaderCircle className="spin" size={26}/><p>Loading…</p></div>;
}
export function ErrorState({ message, retry }) {
  return <div className="state error-state" role="alert"><AlertCircle size={25}/><p>{message}</p>{retry && <button className="btn secondary" onClick={retry}>Try again</button>}</div>;
}
export function Empty({ title = 'Nothing here yet', children, to, action }) {
  return <div className="state"><PackageOpen size={28}/><h3>{title}</h3>{children && <p>{children}</p>}{to && <Link className="btn primary" to={to}>{action}</Link>}</div>;
}
export function Resource({ resource, children }) {
  if (resource.loading) return <Loading/>;
  if (resource.error) return <ErrorState message={resource.error} retry={resource.reload}/>;
  return children(resource.data);
}
export function Dialog({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; el.showModal();
    return () => { if (el.open) el.close(); };
  }, []);
  return <dialog ref={ref} className="modal" onCancel={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
    <div className="modal-head"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19}/></button></div>
    {children}
  </dialog>;
}
export function ConfirmDialog({ title, message, onConfirm, onClose, busy }) {
  return <Dialog title={title} onClose={onClose}><p className="muted">{message}</p>
    <div className="modal-actions"><button className="btn secondary" onClick={onClose}>Cancel</button>
    <button className="btn danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : 'Confirm'}</button></div>
  </Dialog>;
}
export function PageHeading({ eyebrow, title, children, action }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{children && <p>{children}</p>}</div>{action}</div>;
}
export function Badge({ value }) {
  return <span className={'badge badge-' + String(value).toLowerCase()}>{String(value).replaceAll('_',' ')}</span>;
}
