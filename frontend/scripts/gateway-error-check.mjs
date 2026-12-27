import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Isolated proxy pointing to an unavailable local endpoint. The running gateway is untouched.
const server = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { host: '127.0.0.1', port: 0, proxy: { '/api': { target: 'http://127.0.0.1:1' } } }
});
try {
  await server.listen();
  const address = server.httpServer.address();
  const response = await fetch('http://127.0.0.1:'+address.port+'/api/products');
  assert.ok(response.status >= 500);
  const { errorMessage } = await server.ssrLoadModule('/src/services/api.js');
  assert.match(errorMessage({response:{status:response.status,data:await response.text()}}), /unavailable/i);
  assert.match(errorMessage({}), /gateway/i);
  console.log('Unavailable gateway returns a clear error message.');
} finally { await server.close(); }
