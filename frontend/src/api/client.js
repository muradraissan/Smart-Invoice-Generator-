/**
 * api/client.js
 * -------------
 * Centralized Axios instance for all API calls.
 *
 * Key features:
 *  1. Automatically attaches the JWT access token to every request header
 *  2. On 401 (expired token), silently refreshes and retries the original request
 *  3. On refresh failure, clears tokens and redirects to login
 *
 * This means every other API module just calls apiClient.get/post/patch/delete
 * without worrying about auth — it's all handled here transparently.
 */

import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

const apiClient = axios.create({
    baseURL: BASE_URL,
    headers: { 'Content-Type': 'application/json' },
})

// ── Request interceptor: attach access token ──────────────────────────────────
apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// ── Response interceptor: handle 401 with token refresh ──────────────────────
let isRefreshing = false
let refreshQueue = []  // Requests that came in while refresh was in progress

const processQueue = (error, token = null) => {
    refreshQueue.forEach((prom) => {
        if (error) prom.reject(error)
        else prom.resolve(token)
    })
    refreshQueue = []
}

apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config

        // Only attempt refresh on 401, and not if this is already a retry
        if (error.response?.status !== 401 || originalRequest._retry) {
            return Promise.reject(error)
        }

        // If a refresh is already in progress, queue this request
        if (isRefreshing) {
            return new Promise((resolve, reject) => {
                refreshQueue.push({ resolve, reject })
            }).then((token) => {
                originalRequest.headers.Authorization = `Bearer ${token}`
                return apiClient(originalRequest)
            })
        }

        originalRequest._retry = true
        isRefreshing = true

        const refreshToken = localStorage.getItem('refresh_token')
        if (!refreshToken) {
            // No refresh token — user needs to log in
            clearAuthAndRedirect()
            return Promise.reject(error)
        }

        try {
            const { data } = await axios.post(`${BASE_URL}/auth/refresh`, {
                refresh_token: refreshToken,
            })

            localStorage.setItem('access_token', data.access_token)
            localStorage.setItem('refresh_token', data.refresh_token)

            processQueue(null, data.access_token)
            originalRequest.headers.Authorization = `Bearer ${data.access_token}`
            return apiClient(originalRequest)
        } catch (refreshError) {
            processQueue(refreshError, null)
            clearAuthAndRedirect()
            return Promise.reject(refreshError)
        } finally {
            isRefreshing = false
        }
    }
)

function clearAuthAndRedirect() {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    window.location.href = '/login'
}

export default apiClient
