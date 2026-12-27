import { api } from './api';

export const userService = {
  register: data => api.post('/users/auth/register', data).then(r => r.data),
  login: data => api.post('/users/auth/login', data).then(r => r.data),
  logout: () => api.post('/users/auth/logout').then(r => r.data),
  me: () => api.get('/users/auth/me').then(r => r.data),
  updateMe: data => api.put('/users/me', data).then(r => r.data),
  changePassword: data => api.patch('/users/me/password', data).then(r => r.data),
  all: () => api.get('/users').then(r => r.data),
  one: id => api.get('/users/' + id).then(r => r.data),
  createAdmin: data => api.post('/users/admin/create', data).then(r => r.data),
  setStatus: (id, active) => api.patch('/users/' + id + '/status', { active }).then(r => r.data),
  update: (id, data) => api.put('/users/' + id, data).then(r => r.data),
  remove: id => api.delete('/users/' + id),
};
