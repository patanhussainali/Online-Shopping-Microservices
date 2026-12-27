// Opt-in integration test. Creates synthetic records in the running databases.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base = process.env.FRONTEND_URL || 'http://127.0.0.1:5173';
if (process.env.ALLOW_TEST_RECORDS !== 'yes') {
  console.error('Set ALLOW_TEST_RECORDS=yes to create test records. Cancelled orders and refunded payments remain in the database.');
  process.exit(1);
}
async function request(method, path, body) {
  const response = await fetch(base+'/api'+path, { method, headers: body ? {'Content-Type':'application/json'} : {}, body: body ? JSON.stringify(body) : undefined });
  const text = await response.text();
  if (!response.ok) throw new Error(method+' '+path+' returned '+response.status+': '+text.slice(0,300));
  return text ? JSON.parse(text) : null;
}
const run = randomUUID();
let product, user, order, payment, cancelled = false, refunded = false;
try {
  assert.ok(Array.isArray(await request('GET','/products')));
  product = await request('POST','/products',{name:'Frontend test '+run,description:'Temporary integration test item',price:10,quantity:5});
  await request('PUT','/products/'+product.id,{name:product.name,description:product.description,price:12,quantity:5});
  assert.equal(Number((await request('GET','/products/'+product.id)).price),12);
  user = await request('POST','/users',{fullName:'Frontend Test',email:'frontend-'+run+'@example.com',password:randomUUID(),phoneNumber:'9876543210',address:'Test address'});
  assert.ok(!('password' in user));
  assert.equal((await request('GET','/users/'+user.id)).id,user.id);
  order = await request('POST','/orders',{userId:user.id,items:[{productId:product.id,quantity:2}]});
  assert.equal(Number(order.totalAmount),24);
  await request('PUT','/orders/'+order.id,{items:[{productId:product.id,quantity:1}]});
  assert.equal(Number((await request('GET','/orders/'+order.id)).totalAmount),12);
  payment = await request('POST','/payments',{orderId:order.id,paymentMethod:'UPI',simulationOutcome:'SUCCESS'});
  assert.equal(payment.paymentStatus,'SUCCESS');
  assert.equal((await request('GET','/payments/'+payment.id+'/status')).paymentStatus,'SUCCESS');
  const history = await request('GET','/payments/order/'+order.id);
  assert.ok(history.some(p => p.id === payment.id));
  assert.equal((await request('POST','/payments/'+payment.id+'/refund')).paymentStatus,'REFUNDED'); refunded = true;
  assert.equal((await request('DELETE','/orders/'+order.id)).orderStatus,'CANCELLED'); cancelled = true;
  console.log('Gateway workflow passed: products, registration, order, simulated payment, history, refund and cancellation.');
} finally {
  // Only clean up records created by this invocation.
  if (payment && !refunded && payment.paymentStatus === 'SUCCESS') {
    try { await request('POST','/payments/'+payment.id+'/refund'); } catch (e) { console.error('Refund cleanup:',e.message); }
  }
  if (order && !cancelled) {
    try { await request('DELETE','/orders/'+order.id); } catch (e) { console.error('Order cleanup:',e.message); }
  }
  for (const [path,record] of [['/products',product],['/users',user]]) {
    if (record) try { await request('DELETE',path+'/'+record.id); } catch (e) { console.error('Record cleanup:',e.message); }
  }
}

