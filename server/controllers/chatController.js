import * as chatService from '../services/chatService.js';
import { emitToUsers } from '../socket/index.js';

export async function listConversations(req,res) {
    const conversations=await chatService.listConversations(req.user.id);
    res.json({conversations});
}

export async function getUnreadCount(req, res) {
  const count = await chatService.countUnread(req.user.id);
  res.json({ count });
}

export async function getConversationWith(req, res) {
  const conversation = await chatService.getConversationWith(req.user.id, req.valid.params.username);
  res.json(conversation);
}

export async function sendMessage(req, res) {
  const { message, participantIds } = await chatService.sendMessage(
    req.user.id,
    req.valid.params.username,
    req.body.body
  );
  emitToUsers(participantIds, 'chat:message', message);
  res.status(201).json({ message });
}


export async function listMessages(req, res) {
  const result = await chatService.listMessages(req.user.id, req.valid.params.id, {
    before: req.valid.query.before,
  });
  res.json(result);
}

export async function markRead(req, res) {
  const userId = Number(req.user.id);
  const conversationId = req.valid.params.id;
  const { changed, lastReadId, participantIds } = await chatService.markRead(
    userId,
    conversationId,
    req.body.messageId
  );

  if (changed) {
    emitToUsers(
      participantIds.filter((id) => id !== userId),
      'chat:seen',
      { conversationId, lastReadId }
    );
    emitToUsers([userId], 'chat:read', { conversationId, lastReadId });
  }

  res.json({ changed, lastReadId });
}

export async function deleteMessage(req, res) {
  const { conversationId, messageId, participantIds } = await chatService.deleteMessage(
    req.user.id,
    req.valid.params.id
  );
  emitToUsers(participantIds, 'chat:deleted', { conversationId, messageId });
  res.status(204).end();
}