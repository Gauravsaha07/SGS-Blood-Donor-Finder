import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { searchAndRankDonors } from "../services/rankingService.js";
import { generateDonorInsights } from "../services/geminiService.js";

export const searchDonors = asyncHandler(async (req, res) => {
  const { lat, lng, bloodGroup, includeCompatible } = req.validatedQuery;

  const result = await searchAndRankDonors({
    lat,
    lng,
    bloodGroup,
    includeCompatible,
    excludeUserId: req.user._id,
  });

  return sendSuccess(res, 200, "Donor search results fetched.", result);
});

export const getDonorAiInsights = asyncHandler(async (req, res) => {
  const { requestedBloodGroup, candidates } = req.body;

  const insights = await generateDonorInsights({
    requestedBloodGroup,
    candidates,
  });

  return sendSuccess(res, 200, "AI donor insights generated.", insights);
});
