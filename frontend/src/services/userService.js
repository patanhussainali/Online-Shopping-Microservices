import { api } from './api';
export const userService = {
  all: () => api.get('/users').then(r => r.data),
  one: id => api.get('/users/' + id).then(r => r.data),
  create: data => api.post('/users', data).then(r => r.data),
  update: (id, data) => api.put('/users/' + id, data).then(r => r.data),
  remove: id => api.delete('/users/' + id),
};
