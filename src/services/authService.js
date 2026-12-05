import { apiRequest, clearAuthToken, setAuthToken } from './api';

export const authService = {
  register: async ({ name, email, password, role, organization }) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password, role, organization },
      token: null,
    });
    if (res?.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  login: async ({ email, password }) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
      token: null,
    });
    if (res?.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  logout: async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      clearAuthToken();
    }
  },

  getMe: async () => {
    const res = await apiRequest('/auth/me');
    return res.user;
  },

  updateProfile: async (payload) => {
    const res = await apiRequest('/auth/profile', {
      method: 'PUT',
      body: payload,
    });
    return res.user;
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    const res = await apiRequest('/auth/password', {
      method: 'PUT',
      body: {
        current_password: currentPassword,
        new_password: newPassword,
      },
    });
    if (res?.token) {
      setAuthToken(res.token);
    }
    return res;
  },
};
