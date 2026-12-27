import { api } from './api';
export const paymentService = {
  all: () => api.get('/payments').then(r => r.data),
  one: id => api.get('/payments/' + id).then(r => r.data),
  byOrder: id => api.get('/payments/order/' + id).then(r => r.data),
  status: id => api.get('/payments/' + id + '/status').then(r => r.data),
  create: data => api.post('/payments', data).then(r => r.data),
  refund: id => api.post('/payments/' + id + '/refund').then(r => r.data),
};
