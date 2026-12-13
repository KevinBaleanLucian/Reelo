import { getToken } from './authStorage.js';

const API_URL = import.meta.env.VITE_API_URL;
const SOCKET_URL = new URL(API_URL, window.location.origin).origin;

export async function createSocket() {
  const { io } = await import('socket.io-client');
  return io(SOCKET_URL, {
    auth: (send) => send({ token: getToken() }),
    transports: ['websocket'],
  });
}