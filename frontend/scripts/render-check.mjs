import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const { ShopProvider } = await vite.ssrLoadModule('/src/context/ShopContext.jsx');
  const routes = ['/', '/products', '/products/1', '/register', '/login', '/cart', '/checkout', '/dashboard', '/dashboard/products', '/dashboard/users', '/dashboard/orders', '/dashboard/orders/1', '/dashboard/payments', '/dashboard/payment-history', '/dashboard/reports', '/dashboard/profile', '/dashboard/settings', '/missing'];
  for (const route of routes) {
    const html = renderToString(React.createElement(MemoryRouter, { initialEntries:[route] },
      React.createElement(ShopProvider, null, React.createElement(App))));
    assert.ok(html.includes('Fieldnote'), 'Missing application chrome on '+route);
    assert.ok(html.length > 500, 'Unexpectedly empty page: '+route);
    console.log('Rendered', route);
  }
} finally { await vite.close(); }

