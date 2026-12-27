import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { userService } from '../services/userService';

const ShopContext = createContext(null);

function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

export function ShopProvider({ children }) {
  const [cart, setCart] = useState(() => stored('fieldnote-cart', []));
  const [customer, setCustomer] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [theme, setTheme] = useState(() => stored('fieldnote-theme', 'light'));

  useEffect(() => {
    localStorage.setItem('fieldnote-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    // Clean up any legacy client-only customer entry from earlier local testing.
    localStorage.removeItem('fieldnote-customer');
  }, []);

  useEffect(() => {
    localStorage.setItem('fieldnote-theme', JSON.stringify(theme));
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await userService.me();
      setCustomer(profile);
      return profile;
    } catch {
      setCustomer(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  async function login(credentials) {
    const res = await userService.login(credentials);
    setCustomer(res.user);
    return res.user;
  }

  async function logout() {
    try {
      await userService.logout();
    } catch {
      // Clear local session state even if the server cookie already expired.
    } finally {
      setCustomer(null);
    }
  }

  function addToCart(product, quantity = 1) {
    if (quantity < 1 || quantity > product.quantity) { toast.error('Requested quantity is unavailable.'); return; }
    const existing = cart.find(i => i.id === product.id);
    if ((existing?.quantity || 0) + quantity > product.quantity) { toast.error('Cart exceeds available stock.'); return; }
    setCart(items => existing
      ? items.map(i => i.id === product.id ? { ...i, quantity: i.quantity + quantity, stock: product.quantity, price: product.price } : i)
      : [...items, { id: product.id, name: product.name, price: product.price, stock: product.quantity, quantity }]);
    toast.success('Added to cart');
    return true;
  }

  const changeQuantity = (id, quantity) => setCart(items => items.map(i => i.id === id
    ? { ...i, quantity: Math.max(1, Math.min(i.stock, Number(quantity) || 1)) } : i));
  const remove = id => setCart(items => items.filter(i => i.id !== id));
  const clear = () => setCart([]);

  return (
    <ShopContext.Provider value={{
      cart, addToCart, changeQuantity, remove, clear,
      customer, setCustomer, authLoading, login, logout, refreshUser,
      theme, setTheme
    }}>
      {children}
    </ShopContext.Provider>
  );
}

export const useShop = () => useContext(ShopContext);
