// ======================================================
// BACKEND URL
// ======================================================

const getBackendUrl = (): string => {
  const configured =
    import.meta.env.VITE_BACKEND_URL?.trim();

  // If a custom backend URL is configured, use it.
  if (configured) {
    return configured.replace(/\/$/, '');
  }

  // GitHub Pages frontend uses the Cloudflare Worker only for the
  // small set of API calls that are actually required.
  // SAFETY: in `npm run dev` never fall back to the LIVE worker.
  if (import.meta.env.DEV) {
  return 'http://localhost:3001';
  }
  
  return 'https://workmonitor.webtester976.workers.dev';
};

// ======================================================
// EXPORTED BACKEND URL
// ======================================================

export const BACKEND_URL =
  getBackendUrl();

// ======================================================
// API FETCH HELPER
// ======================================================

export const apiFetch = (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  const headers =
    new Headers(
      options.headers || {}
    );

  return fetch(
    `${BACKEND_URL}${endpoint}`,
    {
      ...options,
      headers,
    }
  );
};