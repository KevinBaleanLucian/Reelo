import { countUnread, listNotifications, markAllRead } from '../services/notificationService.js';
import { emitToUsers } from '../socket/index.js';

export async function list(req, res) {
  res.json({ notifications: await listNotifications(req.user.id) });
}

export async function unread(req, res) {
  res.json({ count: await countUnread(req.user.id) });
}

export async function read(req, res) {
  const updated = await markAllRead(req.user.id);
  if (updated > 0) emitToUsers([req.user.id], 'notification:changed', {});
  res.json({ updated });
}