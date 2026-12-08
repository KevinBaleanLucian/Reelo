import api from './api.js';

const user = (username) => encodeURIComponent(username);

export async function getConversations() {
  const { data } = await api.get('/chat/conversations');
  return data.conversations;
}

export async function getUnreadCount() {
  const { data } = await api.get('/chat/unread');
  return data.count;
}

export async function getConversationWith(username) {
  const { data } = await api.get(`/chat/with/${user(username)}`);
  return data;
}

export async function getMessages(conversationId, before) {
  const { data } = await api.get(`/chat/conversations/${conversationId}/messages`, {
    params: before ? { before } : undefined,
  });
  return data;
}

export async function sendMessage(username, body) {
  const { data } = await api.post(`/chat/with/${user(username)}/messages`, { body });
  return data.message;
}

export async function markRead(conversationId, messageId) {
  const { data } = await api.post(`/chat/conversations/${conversationId}/read`, { messageId });
  return data;
}

export async function deleteMessage(messageId) {
  await api.delete(`/chat/messages/${messageId}`);
}