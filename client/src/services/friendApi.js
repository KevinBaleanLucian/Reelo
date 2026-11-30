import api from './api.js';

const path = (username) => `/friends/${encodeURIComponent(username)}`;

export async function getFriendRequests() {
  const { data } = await api.get('/friends/requests');
  return data;
}

export async function sendFriendRequest(username) {
  const { data } = await api.put(path(username));
  return data.status;
}

export async function acceptFriendRequest(username) {
  const { data } = await api.post(`${path(username)}/accept`);
  return data.status;
}

export async function declineFriendRequest(username) {
  const { data } = await api.post(`${path(username)}/decline`);
  return data.status;
}

export async function removeFriend(username) {
  const { data } = await api.delete(path(username));
  return data.status;
}

export async function getFriends(username, page = 1) {
  const { data } = await api.get(`/users/${encodeURIComponent(username)}/friends`, { params: { page } });
  return data;
}
