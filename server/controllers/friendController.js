import {acceptRequest,declineRequest,listRequests,removeRelation,sendRequest,} from '../services/friendService.js';
import { afterFriendChange } from '../services/notificationService.js';
import { emitToUsers } from '../socket/index.js';

async function notify(action, userId, username, status) {
  const affected = await afterFriendChange(action, userId, username, status);
  emitToUsers(affected, 'notification:changed', {});
}

export async function requests(req, res) {
  res.json(await listRequests(req.user.id));
}

export async function send(req, res) {
  const { username } = req.valid.params;
  const status = await sendRequest(req.user.id, username);
  await notify('send', req.user.id, username, status);
  res.json({ status });
}

export async function accept(req, res) {
  const { username } = req.valid.params;
  const status = await acceptRequest(req.user.id, username);
  await notify('accept', req.user.id, username, status);
  res.json({ status });
}

export async function decline(req, res) {
  const { username } = req.valid.params;
  const status = await declineRequest(req.user.id, username);
  await notify('decline', req.user.id, username, status);
  res.json({ status });
}

export async function remove(req, res) {
  const { username } = req.valid.params;
  const status = await removeRelation(req.user.id, username);
  await notify('remove', req.user.id, username, status);
  res.json({ status });
}