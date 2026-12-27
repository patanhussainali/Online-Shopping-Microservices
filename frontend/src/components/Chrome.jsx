import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Search, ShoppingBag, LayoutDashboard, Sun, Moon, Menu, X, ArrowUpRight, UserRound, Package, Users, ClipboardList, CreditCard, BarChart3, Settings, Store } from 'lucide-react';
import { useShop } from '../context/ShopContext';

export function Brand() {
  return <Link to="/" className="brand" aria-label="Fieldnote Market home"><span className="brand-mark"><i/><i/><i/><i/></span><span>Fieldnote<span className="brand-dot">.</span><small>MARKET</small></span></Link>;
}
export function Navbar() {
  const { cart, customer, theme, setTheme } = useShop();
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const search = e => { e.preventDefault(); navigate('/products' + (query.trim() ? '?q=' + encodeURIComponent(query.trim()) : '')); setMenu(false); };
  return <>
    <header className="header"><div className="shell nav-inner">
      <Brand/>
      <form className="search" onSubmit={search}><Search size={19}/><input aria-label="Search products" placeholder="Search the collection" value={query} onChange={e => setQuery(e.target.value)}/><button type="submit" aria-label="Submit search"><ArrowUpRight size={17}/></button></form>
      <nav className={'nav-links ' + (menu ? 'open' : '')}>
        <NavLink to="/products" onClick={() => setMenu(false)}><Store size={18}/> Shop</NavLink>
        <NavLink to={customer ? '/dashboard/profile' : '/login'} onClick={() => setMenu(false)}><UserRound size={18}/> {customer ? 'Account' : 'Sign in'}</NavLink>
        {!customer && <NavLink to="/register" onClick={() => setMenu(false)}>Register</NavLink>}
        <NavLink to="/dashboard" onClick={() => setMenu(false)}><LayoutDashboard size={18}/> Dashboard</NavLink>
      </nav>
      <div className="nav-tools"><button className="icon-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle color theme">{theme === 'light' ? <Moon size={19}/> : <Sun size={19}/>}</button>
        <Link className="cart-link" to="/cart" aria-label="Open shopping cart"><ShoppingBag size={20}/><span>{cart.reduce((a,i) => a+i.quantity,0)}</span></Link>
        <button className="icon-button mobile-menu" onClick={() => setMenu(!menu)} aria-label="Toggle menu">{menu ? <X/> : <Menu/>}</button></div>
    </div></header>
  </>;
}
export function Footer() {
  return <footer className="footer"><div className="shell footer-inner"><div><Brand/><p>Considered goods for daily life.</p></div><div className="footer-links"><Link to="/products">Browse collection</Link><Link to="/register">Create account</Link><Link to="/dashboard">Dashboard</Link></div><small>Fieldnote Market · Shopping platform</small></div></footer>;
}
export function Layout() { return <><Navbar/><main><Outlet/></main><Footer/></>; }
const links = [
  ['/dashboard','Overview',LayoutDashboard], ['/dashboard/products','Products',Package], ['/dashboard/users','Customers',Users],
  ['/dashboard/orders','Orders',ClipboardList], ['/dashboard/payments','Payments',CreditCard],
  ['/dashboard/reports','Reports',BarChart3], ['/dashboard/profile','My profile',UserRound], ['/dashboard/settings','Settings',Settings]
];
export function DashboardLayout() {
  return <><Navbar/><div className="shell dashboard-layout"><aside className="sidebar"><div className="eyebrow">Workspace</div><nav>{links.map(([to,label,Icon]) => <NavLink key={to} end={to === '/dashboard'} to={to}><Icon size={18}/>{label}</NavLink>)}</nav><p className="sidebar-note">Development workspace</p></aside><main className="dashboard-main"><div className="notice">Workspace controls are available for local development. Access control is not provided by the current services.</div><Outlet/></main></div></>;
}

