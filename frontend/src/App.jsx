import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Layout, DashboardLayout, AdminLayout } from './components/Chrome';
import { Empty } from './components/UI';
import { Home, Products, ProductDetails, Cart } from './pages/Store';
import { Register, Login, Profile } from './pages/Customers';
import { Checkout, Orders, OrderDetails } from './pages/Orders';
import { Payments, PaymentHistory } from './pages/Payments';
import {
  AdminLogin, AdminDashboard, AdminProducts, AdminProductForm,
  AdminUsers, AdminOrders, AdminOrderDetails, AdminPayments
} from './pages/Admin';
import { useShop } from './context/ShopContext';

function RequireAuth({ children }) {
  const { customer, authLoading } = useShop();
  const location = useLocation();
  if (authLoading) {
    return <div className="shell page"><p className="muted">Checking session…</p></div>;
  }
  if (!customer) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}

function RequireAdmin({ children }) {
  const { customer, authLoading } = useShop();
  const location = useLocation();
  if (authLoading) {
    return <div className="shell page"><p className="muted">Verifying administrator session…</p></div>;
  }
  if (!customer) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }
  if (customer.role !== 'ADMIN') {
    return <Navigate to="/products" replace />;
  }
  return children;
}

function Settings() {
  const { theme, setTheme } = useShop();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Workspace</div>
          <h1>Settings</h1>
          <p>Choose your display preference.</p>
        </div>
      </div>
      <div className="panel form-panel">
        <h2>Appearance</h2>
        <label>
          Color theme
          <select value={theme} onChange={e => setTheme(e.target.value)}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </div>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:id" element={<ProductDetails />} />
        <Route path="register" element={<Register />} />
        <Route path="login" element={<Login />} />
        <Route path="admin/login" element={<AdminLogin />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="*" element={<div className="shell page"><Empty title="Page not found" to="/" action="Return home" /></div>} />
      </Route>

      <Route path="dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
        <Route index element={<Navigate to="/dashboard/profile" replace />} />
        <Route path="profile" element={<Profile />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:id" element={<OrderDetails />} />
        <Route path="payments" element={<Payments />} />
        <Route path="payments/history" element={<PaymentHistory />} />
        <Route path="payment-history" element={<PaymentHistory />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/dashboard/profile" replace />} />
      </Route>

      <Route path="admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/add" element={<AdminProductForm />} />
        <Route path="products/edit/:id" element={<AdminProductForm />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="orders/:id" element={<AdminOrderDetails />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
