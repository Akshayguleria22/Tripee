/* ─────────────────────────────────────────────────────────
 * API Service — centralised Axios instance + domain helpers
 *
 * Backend response contract:
 *   Success → { success: true,  data: <payload> }
 *   Error   → { success: false, error: "..." }
 *   Validation → { success: false, errors: [{ field, message }] }
 * ───────────────────────────────────────────────────────── */

/**
 * @typedef {Object} BackendBody
 * @property {boolean} success
 * @property {*} [data]
 * @property {string} [error]
 * @property {Array<{field: string, message: string}>} [errors]
 */

/**
 * @template T
 * @typedef {import('axios').AxiosResponse<BackendBody & {data: T}>} ApiResponse
 */

/**
 * @typedef {'sculpture'|'painting'|'artifact'|'architecture'|'manuscript'|'textile'|'ceramic'|'jewelry'|'weapon'|'tool'|'other'} ArtifactCategory
 * @typedef {'museum'|'gallery'|'monument'|'historical_site'|'park'|'landmark'|'other'} PlaceType
 * @typedef {'planning'|'upcoming'|'ongoing'|'completed'|'cancelled'} TripStatus
 * @typedef {'artifact'|'place'|'accommodation'|'transportation'|'activity'|'meal'|'other'} TripItemType
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:4000/api/v1';

const isUsableStoredValue = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed === 'undefined' || trimmed === 'null') return false;
  return true;
};

/** Clear all auth-related localStorage keys */
const clearAuthStorage = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
};

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (isUsableStoredValue(token)) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Track whether a refresh is already in progress to avoid race conditions
let refreshPromise = null;

// Response interceptor to handle token refresh + normalise errors
api.interceptors.response.use(
  (response) => {
    // Guard: if the server returned success:false with a 2xx, treat it as an error
    if (response.data && response.data.success === false) {
      const err = new Error(response.data.error || 'Request failed');
      err.response = response;
      return Promise.reject(err);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // If 401 and not already retried, try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (isUsableStoredValue(refreshToken)) {
        try {
          // De-duplicate concurrent refresh calls
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
              .finally(() => { refreshPromise = null; });
          }

          const response = await refreshPromise;

          const accessToken = response.data?.data?.tokens?.accessToken;
          const newRefreshToken = response.data?.data?.tokens?.refreshToken;

          if (isUsableStoredValue(accessToken)) {
            localStorage.setItem('accessToken', accessToken);
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          }

          if (isUsableStoredValue(newRefreshToken)) {
            localStorage.setItem('refreshToken', newRefreshToken);
          }

          if (!isUsableStoredValue(accessToken)) {
            throw new Error('Invalid refresh response');
          }

          return api(originalRequest);
        } catch (refreshError) {
          // Refresh failed, clear storage and redirect to login
          clearAuthStorage();
          window.location.href = '/login';
          return Promise.reject(refreshError);
        }
      } else {
        // No refresh token available — force login
        clearAuthStorage();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

// ── Auth APIs ───────────────────────────────────────────
/** @type {Record<string, (...args: any[]) => Promise<import('axios').AxiosResponse>>} */
export const authAPI = {
  /** @param {{name: string, email: string, password: string}} data */
  register: (data) => api.post('/auth/register', data),
  /** @param {{email: string, password: string}} data */
  login: (data) => api.post('/auth/login', data),
  /** @param {string} refreshToken */
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  /** @param {string} email */
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  /** @param {string} token  @param {string} password */
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
  /** @param {string} token — Google id_token */
  googleAuth: (token) => api.post('/auth/google', { token }),
  getMe: () => api.get('/auth/me'),
  /** @param {{name?: string, email?: string}} data */
  updateMe: (data) => api.put('/auth/me', data),
  /** @param {{language?: string, currency?: string, notifications?: {email?: boolean, push?: boolean}}} data */
  updatePreferences: (data) => api.put('/auth/preferences', data),
};

// ── Artifact APIs ───────────────────────────────────────
export const artifactAPI = {
  /** @param {{page?: number, limit?: number, search?: string, category?: ArtifactCategory, sort?: string}} [params] */
  getAll: (params) => api.get('/artifacts', { params }),
  /** @param {string} id */
  getById: (id) => api.get(`/artifacts/${id}`),
  /** @param {{q?: string, category?: string}} [params] */
  search: (params) => api.get('/artifacts/search', { params }),
  /** @param {string} id */
  getRelated: (id) => api.get(`/artifacts/${id}/related`),
  /** Get trending artifacts (most viewed + highest rated) */
  getTrending: (params) => api.get('/artifacts/trending', { params }),
  /** Metadata-based fallback search */
  searchFallback: (params) => api.get('/artifacts/search-fallback', { params }),
};

// ── Image APIs ──────────────────────────────────────────
export const imageAPI = {
  /** @param {FormData} formData  @param {import('axios').AxiosRequestConfig} [config] */
  upload: (formData, config) => api.post('/images/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    ...config,
  }),
  /** @param {FormData} formData — must include an `image` file field */
  search: (formData) => api.post('/images/search', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  /** Back-compat alias for search */
  visualSearch: (formData) => imageAPI.search(formData),
  /** @param {string} imageId */
  checkStatus: (imageId) => api.get(`/images/${imageId}/status`),
  /** @param {string} imageId */
  delete: (imageId) => api.delete(`/images/${imageId}`),
};

// ── Trip APIs ───────────────────────────────────────────
export const tripAPI = {
  /** @param {{page?: number, limit?: number, status?: TripStatus}} [params] */
  getAll: (params) => api.get('/trips', { params }),
  /** @param {string} id */
  getById: (id) => api.get(`/trips/${id}`),
  /** @param {{title: string, destination?: {city?: string, country?: string}, startDate?: string, endDate?: string, budget?: {total?: {amount: number, currency?: string}}}} data */
  create: (data) => api.post('/trips', data),
  /** @param {string} id  @param {Object} data */
  update: (id, data) => api.put(`/trips/${id}`, data),
  /** @param {string} id */
  delete: (id) => api.delete(`/trips/${id}`),
  /** @param {string} id  @param {{type: TripItemType, name: string, cost?: {amount: number, currency?: string}}} item */
  addItem: (id, item) => api.post(`/trips/${id}/items`, item),
  /** @param {string} id  @param {string} itemId  @param {Object} item */
  updateItem: (id, itemId, item) => api.put(`/trips/${id}/items/${itemId}`, item),
  /** @param {string} id  @param {string} itemId */
  deleteItem: (id, itemId) => api.delete(`/trips/${id}/items/${itemId}`),
  /** @param {string} id  @param {{email: string, permission?: string}} data */
  share: (id, data) => api.post(`/trips/${id}/share`, data),
  /** @param {string} id  @param {string} status */
  updateStatus: (id, status) => api.patch(`/trips/${id}/status`, { status }),
  /** @param {string} id  @param {{title: string, amount: number, category?: string, notes?: string, date?: string}} data */
  addExpense: (id, data) => api.post(`/trips/${id}/expenses`, data),
  /** @param {string} id */
  getBudget: (id) => api.get(`/trips/${id}/budget`),
  /** @param {string} id */
  getSummary: (id) => api.get(`/trips/${id}/summary`),
  /** Get the user's active trip context (ongoing or nearest upcoming) */
  getContext: () => api.get('/trips/context'),
};

// ── Place APIs ──────────────────────────────────────────
export const placeAPI = {
  /** @param {{page?: number, limit?: number, search?: string, type?: PlaceType}} [params] */
  getAll: (params) => api.get('/places', { params }),
  /** @param {string} id */
  getById: (id) => api.get(`/places/${id}`),
  /** @param {{lat: number, lng: number, radius?: number}} params */
  getNearby: (params) => api.get('/places/nearby', { params }),
  /** Get trending places (highest rated/most popular) */
  getTrending: (params) => api.get('/places/trending', { params }),
  /** Get public stats for landing page */
  getPublicStats: () => api.get('/places/public-stats'),
};

// ── Review APIs ─────────────────────────────────────────
export const reviewAPI = {
  /** @param {{artifactId: string, rating: number, text?: string}} data */
  create: (data) => api.post('/reviews', data),
  /** @param {string} id  @param {{rating?: number, text?: string}} data */
  update: (id, data) => api.put(`/reviews/${id}`, data),
  /** @param {string} id */
  delete: (id) => api.delete(`/reviews/${id}`),
  /** @param {string} artifactId */
  getByArtifact: (artifactId) => api.get('/reviews', { params: { artifactId } }),
  /** @param {string} id */
  markHelpful: (id) => api.post(`/reviews/${id}/helpful`),
  /** @param {string} id  @param {string} reason */
  report: (id, reason) => api.post(`/reviews/${id}/report`, { reason }),
};

// ── AI APIs ─────────────────────────────────────────────
export const aiAPI = {
  /** @param {{ destination: string, days: number, budget: number, interests?: string[] }} data */
  generateItinerary: (data) => api.post('/ai/trip-itinerary', data),
  /** @param {{ name: string, type?: 'artifact'|'place', description?: string }} data */
  getCulturalContext: (data) => api.post('/ai/cultural-context', data),
  /** @param {{ destination: string, existingItems?: string[], interests?: string[] }} data */
  getTripSuggestions: (data) => api.post('/ai/trip-suggestions', data),
  /** Check if AI service is available */
  getStatus: () => api.get('/ai/status'),
  /** @param {{ interests: string[], city?: string, country?: string, lat?: number, lon?: number, limit?: number }} data */
  getRecommendedPlaces: (data) => api.post('/ai/recommendations/places', data),
  /** @param {{ interests: string[], limit?: number }} data */
  getRecommendedArtifacts: (data) => api.post('/ai/recommendations/artifacts', data),
  /** @param {string} artifactId  @param {{ limit?: number }} [params] */
  getSimilarArtifacts: (artifactId, params) => api.get(`/ai/recommendations/similar/${artifactId}`, { params }),
};

// ── External Data APIs ──────────────────────────────────
export const externalAPI = {
  /** @param {{ city?: string, lat?: number, lon?: number }} params */
  getWeather: (params) => api.get('/external/weather', { params }),
  /** @param {{ lat: number, lon: number, radius?: number, limit?: number }} params */
  getNearbyAttractions: (params) => api.get('/external/nearby-attractions', { params }),
  /** @param {{ q: string }} params — Wikipedia article title or search query */
  getWikiSummary: (q) => api.get('/external/wiki-summary', { params: { q } }),
  /** @param {{ to_lat: number, to_lon: number, to_name?: string, from_lat?: number, from_lon?: number, mode?: string }} params */
  getDirections: (params) => api.get('/external/directions', { params }),
  /** @param {{ lat: number, lon: number, radius?: number, destination?: string }} params — nearby hotels & restaurants */
  getNearbyServices: (params) => api.get('/external/nearby-services', { params }),
};

// ── Admin APIs ──────────────────────────────────────────
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  /** @param {{page?: number, limit?: number}} [params] */
  getUsers: (params) => api.get('/admin/users', { params }),
  /** @param {string} userId  @param {string} role */
  updateUserRole: (userId, role) => api.put(`/admin/users/${userId}/role`, { role }),
  /** @param {string} userId */
  deleteUser: (userId) => api.delete(`/admin/users/${userId}`),
  getReviewsForModeration: () => api.get('/admin/reviews/moderation'),
  /** @param {string} reviewId  @param {string} action */
  moderateReview: (reviewId, action) => api.post(`/admin/reviews/${reviewId}/moderate`, { action }),
  getPendingArtifacts: () => api.get('/admin/artifacts/pending'),
  /** @param {string} artifactId */
  approveArtifact: (artifactId) => api.post(`/admin/artifacts/${artifactId}/approve`),
};

export default api;
