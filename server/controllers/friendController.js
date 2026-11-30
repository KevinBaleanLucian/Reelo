import {acceptRequest,declineRequest,listRequests,removeRelation,sendRequest,} from '../services/friendService.js';

export async function requests(req, res) {
  res.json(await listRequests(req.user.id));
}

export async function send(req, res) {
  res.json({ status: await sendRequest(req.user.id, req.valid.params.username) });
}

export async function accept(req, res) {
  res.json({ status: await acceptRequest(req.user.id, req.valid.params.username) });
}

export async function decline(req, res) {
  res.json({ status: await declineRequest(req.user.id, req.valid.params.username) });
}

export async function remove(req, res) {
  res.json({ status: await removeRelation(req.user.id, req.valid.params.username) });
}