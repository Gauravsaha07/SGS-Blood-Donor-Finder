import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "../config/env.js";

const ai = env.GEMINI_ENABLED ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;

const insightResponseSchema = z.object({
  summary: z.string().min(5).max(260),
  insights: z
    .array(
      z.object({
        id: z.string().min(1),
        reason: z.string().min(5).max(200),
      })
    )
    .max(5),
});

// Simple bounded in-memory cache (5 minute TTL)
const insightsCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const getCached = (key) => {
  const entry = insightsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    insightsCache.delete(key);
    return null;
  }
  return entry.value;
};

const setCached = (key, value) => {
  if (insightsCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = insightsCache.keys().next().value;
    insightsCache.delete(firstKey);
  }
  insightsCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

const buildTemplateFallback = (requestedBloodGroup, candidates) => {
  if (!candidates || candidates.length === 0) {
    return {
      source: "fallback",
      summary: `No verified available donors found for ${requestedBloodGroup} right now.`,
      insights: [],
    };
  }

  const insights = candidates.map((c, idx) => {
    const matchText = c.exactMatch
      ? `Exact ${c.bloodGroup} match`
      : `Compatible ${c.bloodGroup} match`;
    const distText = `${c.distanceKm} km away (~${c.etaMinutes} min)`;
    const historyText =
      c.totalDonations > 0
        ? `${c.totalDonations} confirmed donation${c.totalDonations > 1 ? "s" : ""}`
        : "verified and eligible to donate";
    return {
      id: c.id,
      reason: `Rank #${idx + 1}: ${matchText}, ${distText}, ${historyText}.`,
    };
  });

  const best = candidates[0];
  return {
    source: "fallback",
    summary: `Top match is ${best.distanceKm} km away with ${best.exactMatch ? "an exact" : "a compatible"} ${best.bloodGroup} blood group and verified eligibility.`,
    insights,
  };
};

export const generateDonorInsights = async ({ requestedBloodGroup, candidates }) => {
  if (!candidates || candidates.length === 0) {
    return buildTemplateFallback(requestedBloodGroup, []);
  }

  const sanitizedCandidates = candidates.slice(0, 3).map((c) => ({
    id: String(c.id),
    bloodGroup: c.bloodGroup,
    exactMatch: Boolean(c.exactMatch),
    distanceKm: Number(c.distanceKm),
    etaMinutes: Number(c.etaMinutes || 10),
    isEligible: Boolean(c.isEligible),
    isAvailable: Boolean(c.isAvailable),
    daysSinceLastDonation:
      typeof c.daysSinceLastDonation === "number" ? c.daysSinceLastDonation : null,
    totalDonations: Number(c.totalDonations || 0),
    responsivenessRate:
      typeof c.responsivenessRate === "number" ? c.responsivenessRate : null,
  }));

  const cacheKey = JSON.stringify({
    requestedBloodGroup,
    candidates: sanitizedCandidates.map((c) => `${c.id}:${c.distanceKm}:${c.exactMatch}`),
  });

  const cached = getCached(cacheKey);
  if (cached) {
    return cached;
  }

  if (!ai) {
    const fallback = buildTemplateFallback(requestedBloodGroup, sanitizedCandidates);
    setCached(cacheKey, fallback);
    return fallback;
  }

  const allowedIds = new Set(sanitizedCandidates.map((c) => c.id));
  const prompt = [
    `You are assisting an emergency blood donor coordinator.`,
    `Requested blood group: ${requestedBloodGroup}.`,
    `Below are the top pre-ranked anonymized donor candidates (NO personal data).`,
    `Write a concise 1-sentence overall summary and a short 1-sentence factual reason for each candidate id explaining why they are a strong match (based only on match type, distance, ETA, eligibility, donation history, and responsiveness).`,
    `Do NOT invent distances, names, or medical claims. Only use candidate ids from this JSON:`,
    JSON.stringify(sanitizedCandidates),
  ].join("\n");

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error("Gemini insights timeout")), 8000)
  );

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              summary: { type: "STRING" },
              insights: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    id: { type: "STRING" },
                    reason: { type: "STRING" },
                  },
                  required: ["id", "reason"],
                },
              },
            },
            required: ["summary", "insights"],
          },
        },
      }),
      timeoutPromise,
    ]);

    const rawText = response?.text;
    if (!rawText) {
      throw new Error("Empty Gemini response");
    }

    const parsedJson = JSON.parse(rawText);
    const validated = insightResponseSchema.parse(parsedJson);

    const filteredInsights = validated.insights.filter((item) => allowedIds.has(item.id));
    if (filteredInsights.length === 0) {
      throw new Error("No valid candidate IDs returned");
    }

    // Ensure every candidate gets an insight
    const fallback = buildTemplateFallback(requestedBloodGroup, sanitizedCandidates);
    const insightMap = new Map(filteredInsights.map((i) => [i.id, i.reason]));
    const mergedInsights = sanitizedCandidates.map((c, idx) => ({
      id: c.id,
      reason: insightMap.get(c.id) || fallback.insights[idx].reason,
    }));

    const result = {
      source: "gemini",
      model: env.GEMINI_MODEL,
      summary: validated.summary,
      insights: mergedInsights,
    };
    setCached(cacheKey, result);
    return result;
  } catch {
    const fallback = buildTemplateFallback(requestedBloodGroup, sanitizedCandidates);
    setCached(cacheKey, fallback);
    return fallback;
  }
};
