import api from './api.js';

export async function getNotifications() {
  const { data } = await api.get('/notifications');
  return data.notifications;
}

export async function getUnreadNotifications() {
  const { data } = await api.get('/notifications/unread');
  return data.count;
}

export async function markNotificationsRead() {
  const { data } = await api.post('/notifications/read');
  return data.updated;
}