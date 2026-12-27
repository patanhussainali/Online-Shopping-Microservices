import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout, DashboardLayout } from './components/Chrome';
import { Empty } from './components/UI';
import { Home, Products, ProductDetails, Cart } from './pages/Store';
import { Register, Login, Profile } from './pages/Customers';
import { Checkout, Orders, OrderDetails } from './pages/Orders';
import { ProductManager, UserManager } from './pages/Management';
import { Payments, PaymentHistory } from './pages/Payments';
import { Overview, Reports } from './pages/Overview';
import { useShop } from './context/ShopContext';

function Settings() {
  const { theme, setTheme } = useShop();
  return <><div className="page-heading"><div><div className="eyebrow">Workspace</div><h1>Settings</h1><p>Choose your display preference.</p></div></div>
    <div className="panel form-panel"><h2>Appearance</h2><label>Color theme<select value={theme} onChange={e => setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></label></div></>;
}
export default function App() {
  return <Routes><Route element={<Layout/>}>
    <Route index element={<Home/>}/><Route path="products" element={<Products/>}/><Route path="products/:id" element={<ProductDetails/>}/>
    <Route path="register" element={<Register/>}/><Route path="login" element={<Login/>}/><Route path="cart" element={<Cart/>}/><Route path="checkout" element={<Checkout/>}/>
    <Route path="*" element={<div className="shell page"><Empty title="Page not found" to="/" action="Return home"/></div>}/>
  </Route>
  <Route path="dashboard" element={<DashboardLayout/>}>
    <Route index element={<Overview/>}/><Route path="products" element={<ProductManager/>}/><Route path="users" element={<UserManager/>}/>
    <Route path="orders" element={<Orders/>}/><Route path="orders/:id" element={<OrderDetails/>}/>
    <Route path="payments" element={<Payments/>}/><Route path="payments/history" element={<PaymentHistory/>}/><Route path="payment-history" element={<PaymentHistory/>}/>
    <Route path="reports" element={<Reports/>}/><Route path="profile" element={<Profile/>}/><Route path="settings" element={<Settings/>}/>
    <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
  </Route></Routes>;
}
