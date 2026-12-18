async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  me: () => request('/api/admin/me'),
  login: (username, password) =>
    request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request('/api/admin/logout', { method: 'POST' }),
  changePassword: (payload) =>
    request('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAnalytics: (days = 7) => request(`/api/admin/analytics?days=${days}`),
  clearBans: () => request('/api/admin/clear-bans', { method: 'POST' }),
  getSettings: () => request('/api/admin/settings'),
  saveSettings: (settings) =>
    request('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  getPages: () => request('/api/admin/pages'),
  createPage: (page) =>
    request('/api/admin/pages', {
      method: 'POST',
      body: JSON.stringify(page),
    }),
  updatePage: (id, page) =>
    request(`/api/admin/pages/${id}`, {
      method: 'PUT',
      body: JSON.stringify(page),
    }),
  deletePage: (id) => request(`/api/admin/pages/${id}`, { method: 'DELETE' }),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return request('/api/admin/upload', { method: 'POST', body: fd });
  },
  testMetaCapi: () => request('/api/admin/test-meta-capi', { method: 'POST' }),
  testTelegramBot: (chatId) =>
    request('/api/admin/test-telegram-bot', {
      method: 'POST',
      body: JSON.stringify({ chatId }),
    }),
  registerWebhook: () => request('/api/admin/register-telegram-webhook', { method: 'POST' }),
};
