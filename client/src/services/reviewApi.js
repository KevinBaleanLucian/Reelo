import api from './api.js';


export async function getTitleReviews(type, id, { sort = 'recent', page = 1 } = {}) {
  const { data } = await api.get(`/titles/${type}/${id}/reviews`, { params: { sort, page } });
  return data;
}

export async function getMyReview(type, id) {
  const { data } = await api.get(`/titles/${type}/${id}/reviews/mine`);
  return data.review;
}

export async function saveMyReview(type, id, { rating, text, containsSpoilers }) {
  const { data } = await api.put(`/titles/${type}/${id}/reviews/mine`, { rating, text, containsSpoilers });
  return data;
}

export async function deleteMyReview(type, id) {
  await api.delete(`/titles/${type}/${id}/reviews/mine`);
}

export async function setHelpfulVote(reviewId, helpful) {
  const { data } = helpful
    ? await api.put(`/reviews/${reviewId}/helpful`)
    : await api.delete(`/reviews/${reviewId}/helpful`);
  return data;
}