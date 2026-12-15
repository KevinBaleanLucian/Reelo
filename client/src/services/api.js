import axios from 'axios';
import { getToken } from './authStorage.js';
import { MAX_RETRY_TIME, retryDelay, shouldRetry } from './retry.js';
import { isConnected, markConnected, markGaveUp, markWaking } from '../utils/serverStatus.js';

const api=axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    timeout:10000,
});

let onUnauthorized=null;

export function setUnauthorizedHandler(handler){
    onUnauthorized=handler;
}

api.interceptors.request.use((config) => {
    const token=getToken();
    if(token) {
        config.headers.Authorization=`Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const url=error.config?.url ?? '';
        const isAuthForm=url.startsWith('/auth/login') || url.startsWith('/auth.register');

        if (error.response?.status === 401 && !isAuthForm && getToken()) {
            onUnauthorized?.();
        }

        return Promise.reject(error);
    }
);

const SLOW_MS = 3000;
const SERVER_DOWN = new Set([502, 503, 504]);
let slowTimer = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function serverAnswered() {
  clearTimeout(slowTimer);
  slowTimer = null;
  markConnected();
}

api.interceptors.request.use((config) => {
  if (!isConnected() && !slowTimer) {
    slowTimer = setTimeout(markWaking, SLOW_MS);
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    serverAnswered();
    return response;
  },
  async (error) => {
    const status = error.response?.status;
    if (status && !SERVER_DOWN.has(status)) serverAnswered();

    if (!shouldRetry(error)) {
      if (!status) markGaveUp();
      return Promise.reject(error);
    }

    const config = error.config;
    config.retryStartedAt ??= Date.now();
    config.retryCount ??= 0;

    const delay = retryDelay(config.retryCount);
    if (Date.now() - config.retryStartedAt + delay > MAX_RETRY_TIME) {
      markGaveUp();
      return Promise.reject(error);
    }

    markWaking();
    await wait(delay);
    if (config.signal?.aborted) return Promise.reject(error);

    config.retryCount += 1;
    return api.request(config);
  }
);

export default api;