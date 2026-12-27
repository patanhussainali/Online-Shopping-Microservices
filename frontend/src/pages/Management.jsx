import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye } from 'lucide-react';
import { toast } from 'react-toastify';
import { useResource } from '../hooks/useResource';
import { productService } from '../services/productService';
import { userService } from '../services/userService';
import { errorMessage } from '../services/api';
import { useShop } from '../context/ShopContext';
import { money, date } from '../utils/format';
import { validateProduct, validateUser } from '../utils/validators';
import { Resource, Empty, PageHeading, Dialog, ConfirmDialog } from '../components/UI';
import { UserFields, blankUser } from './Customers';

const blankProduct = {name:'',description:'',price:'',quantity:''};
function ProductForm({ product, onClose, onSaved }) {
  const [form,setForm] = useState(product ? {...product} : blankProduct);
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const field = key => ({value:form[key], onChange:e => setForm({...form,[key]:e.target.value}), required:true});
  async function save(e) {
    e.preventDefault(); const invalid = validateProduct(form); if (invalid) {setError(invalid);return;}
    setBusy(true); try {
      const data = {name:form.name.trim(), description:form.description.trim(),price:Number(form.price),quantity:Number(form.quantity)};
      if (product) await productService.update(product.id,data); else await productService.create(data);
      toast.success(product ? 'Product updated' : 'Product created'); onSaved();
    } catch (err) {setError(errorMessage(err));} finally {setBusy(false);}
  }
  return <Dialog title={product ? 'Edit product' : 'Add product'} onClose={onClose}><form className="form-panel" onSubmit={save}>
    <label>Product name<input {...field('name')}/></label><label>Description<textarea {...field('description')} rows={3}/></label>
    <div className="form-grid"><label>Price (INR)<input {...field('price')} type="number" min=".01" step=".01"/></label><label>Stock quantity<input {...field('quantity')} type="number" min="0" step="1"/></label></div>
    {error && <p role="alert" className="form-error">{error}</p>}<button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button></form></Dialog>;
}
function UserForm({ user, onClose, onSaved }) {
  const [form,setForm] = useState(user ? {...blankUser,...user,password:''} : blankUser);
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); const invalid = validateUser(form); if (invalid) {setError(invalid);return;}
    setBusy(true); try { const data = {fullName:form.fullName,email:form.email,password:form.password,phoneNumber:form.phoneNumber,address:form.address};
      if (user) await userService.update(user.id,data); else await userService.create(data);
      toast.success(user ? 'Customer updated' : 'Customer created'); onSaved();
    } catch (err) {setError(errorMessage(err));} finally {setBusy(false);}
  }
  return <Dialog title={user ? 'Edit customer' : 'Add customer'} onClose={onClose}><form className="form-panel" onSubmit={save}><UserFields form={form} setForm={setForm} editing={!!user}/>
    {user && <p className="muted">The user service requires a password for updates.</p>}{error && <p role="alert" className="form-error">{error}</p>}
    <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save customer'}</button></form></Dialog>;
}
export function ProductManager() {
  const resource = useResource(productService.all); const [edit,setEdit] = useState(null), [remove,setRemove] = useState(null), [busy,setBusy] = useState(false);
  const [query,setQuery] = useState('');
  async function confirm() {setBusy(true);try {await productService.remove(remove.id);toast.success('Product deleted');setRemove(null);resource.reload();} catch(err){toast.error(errorMessage(err));}finally{setBusy(false);}}
  return <><PageHeading eyebrow="Workspace" title="Products" action={<button className="btn primary" onClick={() => setEdit({})}><Plus size={17}/> Add product</button>}>Manage the product catalog and stock.</PageHeading>
    <div className="filter-bar"><input aria-label="Search managed products" placeholder="Search products…" value={query} onChange={e => setQuery(e.target.value)}/></div>
    <Resource resource={resource}>{data => {const list = data.filter(p => (p.name+' '+p.description).toLowerCase().includes(query.toLowerCase()));return list.length ? <div className="table-wrap"><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead><tbody>{list.map(p => <tr key={p.id}>
      <td><Link to={'/products/'+p.id}>{p.name}</Link><small className="table-sub">#{p.id}</small></td><td>{money(p.price)}</td><td>{p.quantity}</td><td><div className="row-actions"><button className="icon-button" aria-label={'Edit '+p.name} onClick={() => setEdit(p)}><Pencil size={16}/></button><button className="icon-button" aria-label={'Delete '+p.name} onClick={() => setRemove(p)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div> : <Empty title={query ? 'No matching products' : 'No products yet'}/>;}}</Resource>
    {edit && <ProductForm product={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => {setEdit(null);resource.reload();}}/>}
    {remove && <ConfirmDialog title="Delete product?" message={'Delete '+remove.name+' from the catalog?'} onClose={() => setRemove(null)} onConfirm={confirm} busy={busy}/>}</>;
}
export function UserManager() {
  const resource = useResource(userService.all); const {customer,setCustomer} = useShop();
  const [edit,setEdit] = useState(null), [remove,setRemove] = useState(null), [busy,setBusy] = useState(false);
  const [query,setQuery] = useState(''), [view,setView] = useState(null);
  async function confirm() {setBusy(true);try {await userService.remove(remove.id);if (customer?.id === remove.id) setCustomer(null);toast.success('Customer deleted');setRemove(null);resource.reload();}catch(err){toast.error(errorMessage(err));}finally{setBusy(false);}}
  return <><PageHeading eyebrow="Workspace" title="Customers" action={<button className="btn primary" onClick={() => setEdit({})}><Plus size={17}/> Add customer</button>}>Manage registered customer records.</PageHeading>
    <div className="filter-bar"><input aria-label="Search customers" placeholder="Search name or email…" value={query} onChange={e => setQuery(e.target.value)}/></div>
    <Resource resource={resource}>{data => {const list = data.filter(u => (u.fullName+' '+u.email).toLowerCase().includes(query.toLowerCase()));return list.length ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Actions</th></tr></thead><tbody>{list.map(u => <tr key={u.id}><td>{u.fullName}<small className="table-sub">#{u.id}</small></td><td>{u.email}</td><td>{u.phoneNumber}</td><td>{date(u.createdAt)}</td>
      <td><div className="row-actions"><button className="icon-button" aria-label={'View '+u.fullName} onClick={() => setView(u)}><Eye size={16}/></button><button className="icon-button" aria-label={'Edit '+u.fullName} onClick={() => setEdit(u)}><Pencil size={16}/></button><button className="icon-button" aria-label={'Delete '+u.fullName} onClick={() => setRemove(u)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div> : <Empty title={query ? 'No matching customers' : 'No customers yet'}/>;}}</Resource>
    {view && <Dialog title={'Customer #'+view.id} onClose={() => setView(null)}><dl className="details-list"><dt>Name</dt><dd>{view.fullName}</dd><dt>Email</dt><dd>{view.email}</dd><dt>Phone</dt><dd>{view.phoneNumber}</dd><dt>Address</dt><dd>{view.address}</dd><dt>Joined</dt><dd>{date(view.createdAt)}</dd></dl></Dialog>}
    {edit && <UserForm user={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => {setEdit(null);resource.reload();}}/>}
    {remove && <ConfirmDialog title="Delete customer?" message={'Delete '+remove.fullName+'? Related orders may prevent deletion.'} onClose={() => setRemove(null)} onConfirm={confirm} busy={busy}/>}</>;
}

