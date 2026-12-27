import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Search, ShoppingBag, LayoutDashboard, Sun, Moon, Menu, X, ArrowUpRight, UserRound, Package, Users, ClipboardList, CreditCard, Settings, Store, LogOut, ShieldCheck } from 'lucide-react';
import { useShop } from '../context/ShopContext';

export function Brand() {
  return <Link to="/" className="brand" aria-label="Fieldnote Market home"><span className="brand-mark"><i/><i/><i/><i/></span><span>Fieldnote<span className="brand-dot">.</span><small>MARKET</small></span></Link>;
}

export function Navbar() {
  const { cart, customer, logout, theme, setTheme } = useShop();
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const search = e => { e.preventDefault(); navigate('/products' + (query.trim() ? '?q=' + encodeURIComponent(query.trim()) : '')); setMenu(false); };
  async function handleLogout() {
    await logout();
    setMenu(false);
    toast.success('Signed out');
    navigate('/login', { replace: true });
  }
  const isAdmin = customer?.role === 'ADMIN';
  return <>
    <header className="header"><div className="shell nav-inner">
      <Brand/>
      <form className="search" onSubmit={search}><Search size={19}/><input aria-label="Search products" placeholder="Search the collection" value={query} onChange={e => setQuery(e.target.value)}/><button type="submit" aria-label="Submit search"><ArrowUpRight size={17}/></button></form>
      <nav className={'nav-links ' + (menu ? 'open' : '')}>
        <NavLink to="/products" onClick={() => setMenu(false)}><Store size={18}/> Shop</NavLink>
        <NavLink to={customer ? '/dashboard/profile' : '/login'} onClick={() => setMenu(false)}><UserRound size={18}/> {customer ? customer.fullName.split(' ')[0] : 'Sign in'}</NavLink>
        {!customer && <NavLink to="/register" onClick={() => setMenu(false)}>Register</NavLink>}
        {customer && <NavLink to="/dashboard/orders" onClick={() => setMenu(false)}><ClipboardList size={18}/> My orders</NavLink>}
        {isAdmin && <NavLink to="/admin/dashboard" onClick={() => setMenu(false)}><ShieldCheck size={18}/> Admin</NavLink>}
        {customer && <button type="button" className="nav-logout" onClick={handleLogout}><LogOut size={16}/> Sign out</button>}
      </nav>
      <div className="nav-tools"><button className="icon-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle color theme">{theme === 'light' ? <Moon size={19}/> : <Sun size={19}/>}</button>
        <Link className="cart-link" to="/cart" aria-label="Open shopping cart"><ShoppingBag size={20}/><span>{cart.reduce((a,i) => a+i.quantity,0)}</span></Link>
        <button className="icon-button mobile-menu" onClick={() => setMenu(!menu)} aria-label="Toggle menu">{menu ? <X/> : <Menu/>}</button></div>
    </div></header>
  </>;
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer-inner">
        <div><Brand/><p>Considered goods for daily life.</p></div>
        <div className="footer-links">
          <Link to="/products">Browse collection</Link>
          <Link to="/register">Create account</Link>
          <Link to="/dashboard/profile">My account</Link>
          <Link to="/admin/login">Admin portal</Link>
        </div>
        <small>Fieldnote Market · KingMix shopping platform</small>
      </div>
    </footer>
  );
}

export function Layout() { return <><Navbar/><main><Outlet/></main><Footer/></>; }

const customerLinks = [
  ['/dashboard/profile', 'My profile', UserRound],
  ['/dashboard/orders', 'My orders', ClipboardList],
  ['/dashboard/payments', 'Make payment', CreditCard],
  ['/dashboard/payment-history', 'Payment history', CreditCard],
  ['/dashboard/settings', 'Settings', Settings],
];

export function DashboardLayout() {
  return (
    <>
      <Navbar/>
      <div className="shell dashboard-layout">
        <aside className="sidebar">
          <div className="eyebrow">Customer account</div>
          <nav>{customerLinks.map(([to, label, Icon]) => <NavLink key={to} to={to}><Icon size={18}/>{label}</NavLink>)}</nav>
          <p className="sidebar-note">KingMix Customer Portal</p>
        </aside>
        <main className="dashboard-main"><Outlet/></main>
      </div>
    </>
  );
}

const adminLinks = [
  ['/admin/dashboard', 'Dashboard', LayoutDashboard],
  ['/admin/products', 'Products', Package],
  ['/admin/users', 'Customers', Users],
  ['/admin/orders', 'Orders', ClipboardList],
  ['/admin/payments', 'Payments', CreditCard],
  ['/admin/settings', 'Settings', Settings],
];

export function AdminLayout() {
  const { customer, logout, theme, setTheme } = useShop();
  const navigate = useNavigate();
  async function handleLogout() {
    await logout();
    toast.success('Admin signed out');
    navigate('/admin/login', { replace: true });
  }
  return (
    <>
      <header className="header admin-header">
        <div className="shell nav-inner">
          <Link to="/admin/dashboard" className="brand">
            <span className="brand-mark"><i/><i/><i/><i/></span>
            <span>Fieldnote<span className="brand-dot">.</span><small>ADMIN PORTAL</small></span>
          </Link>
          <span className="admin-pill"><ShieldCheck size={15}/> Administrator</span>
          <div className="nav-tools" style={{ marginLeft: 'auto' }}>
            <Link className="btn secondary small" to="/products"><Store size={15}/> View store</Link>
            <button className="icon-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle color theme">
              {theme === 'light' ? <Moon size={19}/> : <Sun size={19}/>}
            </button>
            {customer && (
              <button type="button" className="nav-logout" onClick={handleLogout}>
                <LogOut size={16}/> Sign out
              </button>
            )}
          </div>
        </div>
      </header>
      <div className="shell dashboard-layout">
        <aside className="sidebar admin-sidebar">
          <div className="eyebrow">Administration</div>
          <nav>{adminLinks.map(([to, label, Icon]) => <NavLink key={to} to={to}><Icon size={18}/>{label}</NavLink>)}</nav>
          <p className="sidebar-note">{customer?.email}</p>
        </aside>
        <main className="dashboard-main"><Outlet/></main>
      </div>
    </>
  );
}
