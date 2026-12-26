import { ApiError } from "../utils/ApiError.js";

const MAX_TEXT_LENGTH = 500;
const VALID_AWAITING = ["budget", "broaden_budget", "category", "confirmation"];

export const validateAISearch = (req, res, next) => {
  const { query, page, limit } = req.body;

  if (typeof query !== "string" || !query.trim()) {
    throw new ApiError(400, "query is required and must be a non-empty string.");
  }
  if (query.length > MAX_TEXT_LENGTH) {
    throw new ApiError(400, `query must be under ${MAX_TEXT_LENGTH} characters.`);
  }

  if (page !== undefined) {
    const p = Number(page);
    if (!Number.isInteger(p) || p < 1) {
      throw new ApiError(400, "page must be a positive integer.");
    }
  }

  if (limit !== undefined) {
    const l = Number(limit);
    if (!Number.isInteger(l) || l < 1 || l > 50) {
      throw new ApiError(400, "limit must be an integer between 1 and 50.");
    }
  }

  next();
};

export const validateAIAssistant = (req, res, next) => {
  const { message, history, state } = req.body;

  if (typeof message !== "string" || !message.trim()) {
    throw new ApiError(400, "message is required and must be a non-empty string.");
  }
  if (message.length > MAX_TEXT_LENGTH) {
    throw new ApiError(400, `message must be under ${MAX_TEXT_LENGTH} characters.`);
  }

  if (history !== undefined) {
    if (!Array.isArray(history)) {
      throw new ApiError(400, "history must be an array.");
    }
    if (history.length > 20) {
      throw new ApiError(400, "history can hold at most 20 turns.");
    }
    for (const turn of history) {
      if (!turn || typeof turn !== "object") {
        throw new ApiError(400, "each history entry must be an object with role and content.");
      }
      if (turn.role !== undefined && !["user", "assistant"].includes(turn.role)) {
        throw new ApiError(400, "history[].role must be 'user' or 'assistant'.");
      }
      if (turn.content !== undefined) {
        if (typeof turn.content !== "string") {
          throw new ApiError(400, "history[].content must be a string.");
        }
        if (turn.content.length > MAX_TEXT_LENGTH) {
          throw new ApiError(400, `history[].content must be under ${MAX_TEXT_LENGTH} characters.`);
        }
      }
    }
  }

  if (state !== undefined) {
    if (typeof state !== "object" || state === null || Array.isArray(state)) {
      throw new ApiError(400, "state must be an object.");
    }
    if (state.category !== undefined && typeof state.category !== "string") {
      throw new ApiError(400, "state.category must be a string.");
    }
    if (state.minPrice !== undefined && (typeof state.minPrice !== "number" || state.minPrice < 0)) {
      throw new ApiError(400, "state.minPrice must be a non-negative number.");
    }
    if (state.maxPrice !== undefined && (typeof state.maxPrice !== "number" || state.maxPrice < 0)) {
      throw new ApiError(400, "state.maxPrice must be a non-negative number.");
    }
    if (state.features !== undefined && !Array.isArray(state.features)) {
      throw new ApiError(400, "state.features must be an array.");
    }
    if (state.awaiting !== undefined && state.awaiting !== null && !VALID_AWAITING.includes(state.awaiting)) {
      throw new ApiError(400, `state.awaiting must be one of: ${VALID_AWAITING.join(", ")}, or null.`);
    }
  }

  next();
};