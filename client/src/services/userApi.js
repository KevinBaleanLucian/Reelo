import api from './api.js';

export async function getProfile(username) {
  const { data } = await api.get(`/users/${encodeURIComponent(username)}`);
  return data.profile;
}

export async function getUserReviews(username, page = 1) {
  const { data } = await api.get(`/users/${encodeURIComponent(username)}/reviews`, { params: { page } });
  return data;
}

export async function updateMyProfile(values) {
  const { data } = await api.patch('/users/me', values);
  return data.user;
}

export async function searchUsers(query, page = 1, { signal } = {}) {
  const { data } = await api.get('/users/search', { params: { q: query, page }, signal });
  return data;
}