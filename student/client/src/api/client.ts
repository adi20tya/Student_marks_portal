import axios, { AxiosError } from 'axios';
import { ApiErrorBody } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

type SlowServerListener = (isSlow: boolean) => void;
const slowListeners = new Set<SlowServerListener>();
let activeSlowRequests = 0;

export function subscribeSlowServer(listener: SlowServerListener): () => void {
  slowListeners.add(listener);
  return () => {
    slowListeners.delete(listener);
  };
}

function notifySlowListeners() {
  const isSlow = activeSlowRequests > 0;
  slowListeners.forEach((fn) => fn(isSlow));
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('smd_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  let markedSlow = false;
  const timer = window.setTimeout(() => {
    markedSlow = true;
    activeSlowRequests += 1;
    notifySlowListeners();
  }, 4000);

  (config as unknown as { __slowMeta?: { timer: number; isMarkedSlow: () => boolean } }).__slowMeta = {
    timer,
    isMarkedSlow: () => markedSlow,
  };

  return config;
});

function clearSlowTimer(config: unknown) {
  const meta = (config as { __slowMeta?: { timer: number; isMarkedSlow: () => boolean } })?.__slowMeta;
  if (!meta) return;
  window.clearTimeout(meta.timer);
  if (meta.isMarkedSlow()) {
    activeSlowRequests = Math.max(0, activeSlowRequests - 1);
    notifySlowListeners();
  }
}

api.interceptors.response.use(
  (response) => {
    clearSlowTimer(response.config);
    return response;
  },
  (error) => {
    clearSlowTimer(error.config);
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof AxiosError) {
    const data = err.response?.data as ApiErrorBody | undefined;
    if (data?.error?.message) {
      return data.error.message;
    }
    if (!err.response) {
      return 'Unable to reach the server. Please check your connection and try again.';
    }
  }
  return fallback;
}
