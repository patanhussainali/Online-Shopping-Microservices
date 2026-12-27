import { api } from './api';
import { userService } from './userService';
import { customerOrders } from '../utils/customerOrders';
export const orderService = {
  all: () => api.get('/orders').then(r => r.data),
  one: id => api.get('/orders/' + id).then(r => r.data),
  byUser: id => api.get('/orders/user/' + id).then(r => r.data),
  forCustomer: async id => {
    const [user, orders] = await Promise.all([userService.one(id), api.get('/orders/user/' + id).then(r => r.data)]);
    return customerOrders(user, orders);
  },
  create: data => api.post('/orders', data).then(r => r.data),
  update: (id, data) => api.put('/orders/' + id, data).then(r => r.data),
  status: (id, status) => api.patch('/orders/' + id + '/status', { status }).then(r => r.data),
  cancel: id => api.delete('/orders/' + id).then(r => r.data),
};
