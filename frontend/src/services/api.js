import axios from 'axios';

// Vite forwards /api to the configured Gateway in development and preview.
export const api = axios.create({
  baseURL: '/api',
  timeout: 12000,
  withCredentials: true,
});

export function errorMessage(error) {
  if (!error.response) return 'Cannot reach the gateway. Check that it is running.';
  const { status, data } = error.response;
  if ([502, 503, 504].includes(status) || (status === 500 && !data)) {
    return 'The gateway or a service is unavailable. Check that the backend services are running and try again.';
  }
  const fields = data?.errors && Object.entries(data.errors).map(([key, value]) => key + ': ' + value).join(' · ');
  return fields || data?.message || (status === 503 ? 'A service is unavailable. Try again shortly.' : 'Request failed (' + status + ').');
}

export function fieldErrors(error) {
  return error?.response?.data?.errors || {};
}
