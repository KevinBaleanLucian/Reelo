import { getPublicProfile, listUserReviews, updateProfile,searchUsers } from '../services/userService.js';
import { listFriends } from '../services/friendService.js';

export async function profile(req, res) {
  res.json({ profile: await getPublicProfile(req.valid.params.username, req.user?.id ?? null) });
}

export async function reviews(req, res) {
  res.json(await listUserReviews(req.valid.params.username, req.valid.query));
}

export async function updateMe(req, res) {
  res.json({ user: await updateProfile(req.user.id, req.body) });
}

export async function friends(req, res) {
  res.json(await listFriends(req.valid.params.username, req.valid.query));
}

export async function search(req,res) {
  const {q, page}=req.valid.query;
  res.json(await searchUsers(req.user.id,q,page));
}

