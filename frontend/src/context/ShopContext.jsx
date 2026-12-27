import React, { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'react-toastify';

const ShopContext = createContext(null);
function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function ShopProvider({ children }) {
  const [cart, setCart] = useState(() => stored('fieldnote-cart', []));
  const [customer, setCustomer] = useState(() => stored('fieldnote-customer', null));
  const [theme, setTheme] = useState(() => stored('fieldnote-theme', 'light'));
  useEffect(() => { localStorage.setItem('fieldnote-cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem('fieldnote-customer', JSON.stringify(customer)); }, [customer]);
  useEffect(() => {
    localStorage.setItem('fieldnote-theme', JSON.stringify(theme));
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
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
  return <ShopContext.Provider value={{ cart, addToCart, changeQuantity, remove, clear, customer, setCustomer, theme, setTheme }}>{children}</ShopContext.Provider>;
}
export const useShop = () => useContext(ShopContext);
