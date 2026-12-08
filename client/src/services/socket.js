import { io } from 'socket.io-client';
import { getToken } from './authStorage.js';

const API_URL = import.meta.env.VITE_API_URL;
const SOCKET_URL = new URL(API_URL, window.location.origin).origin;

export function createSocket() {
  return io(SOCKET_URL, {
    auth: (send) => send({ token: getToken() }),
    transports: ['websocket'],
  });
}