/**
 * api/index.js
 * ------------
 * All API functions, one section per resource.
 * Each function maps 1:1 to a backend endpoint.
 * Import what you need: import { invoiceApi } from '../api'
 */

import apiClient from './client'

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data) => apiClient.post('/auth/register', data),
  login: (data) => apiClient.post('/auth/login', data),
  refresh: (refreshToken) => apiClient.post('/auth/refresh', { refresh_token: refreshToken }),
  me: () => apiClient.get('/auth/me'),
}

// ── Company ───────────────────────────────────────────────────────────────────
export const companyApi = {
  get: () => apiClient.get('/companies/me'),
  create: (data) => apiClient.post('/companies', data),
  update: (data) => apiClient.patch('/companies/me', data),
}

// ── Clients ───────────────────────────────────────────────────────────────────
export const clientApi = {
  list: () => apiClient.get('/clients'),
  get: (id) => apiClient.get(`/clients/${id}`),
  create: (data) => apiClient.post('/clients', data),
  update: (id, data) => apiClient.patch(`/clients/${id}`, data),
  delete: (id) => apiClient.delete(`/clients/${id}`),
}

// ── Invoices ──────────────────────────────────────────────────────────────────
export const invoiceApi = {
  list: (params = {}) => apiClient.get('/invoices', { params }),
  get: (id) => apiClient.get(`/invoices/${id}`),
  create: (data) => apiClient.post('/invoices', data),
  update: (id, data) => apiClient.patch(`/invoices/${id}`, data),
  updateStatus: (id, status) => apiClient.patch(`/invoices/${id}/status`, { status }),
  delete: (id) => apiClient.delete(`/invoices/${id}`),
  pdfUrl: (id) => `/api/v1/invoices/${id}/pdf`,
  summary: () => apiClient.get('/invoices/dashboard/summary'),
}