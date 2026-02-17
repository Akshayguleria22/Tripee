import toast from 'react-hot-toast';

/**
 * Extract the payload from a backend response.
 *
 * Backend contract:
 *   Success → { success: true,  data: <payload> }
 *   Error   → { success: false, error: "..." }
 *   Validation → { success: false, errors: [{ field, message }] }
 *
 * Axios wraps the body in `response.data`, so the payload lives at
 * `response.data.data`.
 *
 * @param {import('axios').AxiosResponse} response
 * @returns {*} The unwrapped payload (response.data.data)
 * @throws {Error} If the backend signalled failure
 */
export function handleApiResponse(response) {
  const body = response?.data;

  if (!body || body.success === false) {
    const message = extractErrorMessage(body);
    throw new Error(message);
  }

  return body.data;
}

/**
 * Extract a human-readable error message from an Axios error or a raw
 * backend response body.
 *
 * Handles:
 *   - Axios error with `error.response.data`
 *   - Raw body object `{ error, errors, message }`
 *   - Network / timeout errors
 *
 * @param {Error|Object} errorOrBody
 * @returns {string}
 */
export function extractErrorMessage(errorOrBody) {
  // Axios error object
  if (errorOrBody?.response?.data) {
    const d = errorOrBody.response.data;
    if (d.error) return d.error;
    if (Array.isArray(d.errors)) {
      return d.errors.map((e) => e.message || e.msg).join(', ');
    }
    if (d.message) return d.message;
  }

  // Raw body (when called from handleApiResponse)
  if (errorOrBody && typeof errorOrBody === 'object') {
    if (errorOrBody.error) return errorOrBody.error;
    if (Array.isArray(errorOrBody.errors)) {
      return errorOrBody.errors.map((e) => e.message || e.msg).join(', ');
    }
    if (errorOrBody.message) return errorOrBody.message;
  }

  // Plain Error or string
  if (errorOrBody instanceof Error) return errorOrBody.message;
  if (typeof errorOrBody === 'string') return errorOrBody;

  return 'Something went wrong';
}

/**
 * Convenience wrapper: show an error toast with the extracted message.
 *
 * @param {Error|Object} error
 * @param {string} [fallback] Optional fallback message
 */
export function toastError(error, fallback) {
  const msg = extractErrorMessage(error) || fallback || 'Something went wrong';
  toast.error(msg);
}

/**
 * Run an async API call, unwrap it, and toast on error.
 *
 * Usage:
 *   const trips = await safeApiCall(() => tripAPI.getAll());
 *   // trips is the unwrapped payload, or null on failure
 *
 * @template T
 * @param {() => Promise<import('axios').AxiosResponse>} fn
 * @param {string} [errorFallback]
 * @returns {Promise<T|null>}
 */
export async function safeApiCall(fn, errorFallback) {
  try {
    const response = await fn();
    return handleApiResponse(response);
  } catch (error) {
    toastError(error, errorFallback);
    return null;
  }
}
