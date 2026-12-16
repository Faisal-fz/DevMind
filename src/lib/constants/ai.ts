// Characters of an item's content sent to the model, so one huge item can't make a costly request
export const AI_CONTENT_LIMIT = 2000;

// Explaining code needs more of it than tagging or describing does
export const AI_EXPLAIN_CONTENT_LIMIT = 8000;

// Longer prompts are refused, not cut: the answer replaces the whole prompt
export const AI_OPTIMIZE_CONTENT_LIMIT = 8000;

export const AI_MAX_TAGS = 5;
