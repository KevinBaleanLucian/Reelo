import { deleteMyReview,getMyReview,listReviews,saveMyReview,setHelpful } from "../services/reviewService.js";
import { afterHelpfulChange } from "../services/notificationService.js";
import { emitToUsers } from "../socket/index.js";

export async function list(req,res) {
    const {type,id}=req.valid.params;
    const {sort,page}=req.valid.query;

    res.json(await listReviews(type,id,{sort,page,viewerId: req.user?.id ?? null}));
}

export async function mine(req,res){
    const {type,id}=req.valid.params;

    res.json({review: await getMyReview(req.user.id,type,id)});
}

export async function save(req,res) {
    const {type,id} =req.valid.params;
    const {rating,text,containsSpoilers}=req.body;

    const {created,review,watchlist}=await saveMyReview(req.user.id,type,id, {
        rating,
        text,
        containsSpoilers,
    });

    res.status(created ? 201 : 200).json({review,watchlist});
}

export async function remove(req, res) {
  const { type, id } = req.valid.params;

  await deleteMyReview(req.user.id, type, id);
  res.status(204).end();
}

export async function voteHelpful(req, res) {
  const { reviewId } = req.valid.params;
  const result = await setHelpful(req.user.id, reviewId, true);
  const affected = await afterHelpfulChange(true, req.user.id, reviewId);
  emitToUsers(affected, 'notification:changed', {});
  res.json(result);
}

export async function unvoteHelpful(req, res) {
  const { reviewId } = req.valid.params;
  const result = await setHelpful(req.user.id, reviewId, false);
  const affected = await afterHelpfulChange(false, req.user.id, reviewId);
  emitToUsers(affected, 'notification:changed', {});
  res.json(result);
}