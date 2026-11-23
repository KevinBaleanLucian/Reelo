import api from './api.js';

export async function getRecommendations() {
  const { data } = await api.get('/recommendations');
  return data;
}