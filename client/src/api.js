const TOKEN_KEY = 'meditrack_token';
const USER_KEY = 'meditrack_user';

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const authToken = token !== undefined ? token : getStoredToken();
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const message = payload?.error?.message || payload?.message || `Request failed (${res.status})`;
    const details = payload?.error?.details;
    const err = new Error(
      Array.isArray(details) && details.length
        ? `${message}: ${details.map((d) => `${d.field} - ${d.message}`).join(', ')}`
        : message
    );
    err.status = res.status;
    err.details = details;
    throw err;
  }

  return payload;
}

export const api = {
  login: (email, password) =>
    apiRequest('/auth/login', { method: 'POST', body: { email, password }, token: '' }),
  me: () => apiRequest('/auth/me'),
  listDoctors: () => apiRequest('/users?role=doctor&limit=100'),

  getDashboardBeds: () => apiRequest('/dashboard/beds'),
  getDashboardStats: () => apiRequest('/dashboard/stats'),

  listPatients: (params = '') => apiRequest(`/patients${params ? `?${params}` : ''}`),
  createPatient: (data) => apiRequest('/patients', { method: 'POST', body: data }),
  updatePatient: (id, data) => apiRequest(`/patients/${id}`, { method: 'PUT', body: data }),
  deletePatient: (id) => apiRequest(`/patients/${id}`, { method: 'DELETE' }),

  listWards: () => apiRequest('/wards?limit=100'),
  listBeds: (params = '') => apiRequest(`/beds?limit=100${params ? `&${params}` : ''}`),
  updateBedStatus: (id, status) =>
    apiRequest(`/beds/${id}/status`, { method: 'PATCH', body: { status } }),

  listAdmissions: (params = '') => apiRequest(`/admissions?limit=100${params ? `&${params}` : ''}`),
  admit: (data) => apiRequest('/admissions', { method: 'POST', body: data }),
  transfer: (id, newBedId) =>
    apiRequest(`/admissions/${id}/transfer`, { method: 'PATCH', body: { newBedId } }),
  discharge: (id, dischargeSummary) =>
    apiRequest(`/admissions/${id}/discharge`, { method: 'PATCH', body: { dischargeSummary } }),

  listPatientRecords: (patientId) => apiRequest(`/patients/${patientId}/records?limit=100`),
  createRecord: (patientId, data) =>
    apiRequest(`/patients/${patientId}/records`, { method: 'POST', body: data }),
  updateRecord: (recordId, data) =>
    apiRequest(`/records/${recordId}`, { method: 'PUT', body: data }),
};
