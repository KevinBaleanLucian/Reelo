import { getRecommendations } from "../services/recommendationService.js";

export async function list(req,res){
    res.json(await getRecommendations(req.user.id));
}