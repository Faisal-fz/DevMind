import "server-only";
import OpenAI from "openai";

export const AI_MODEL = "gpt-6-luna";

let client: OpenAI | undefined;

export function getOpenAI(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  // The SDK waits 10 minutes by default, far too long for someone watching a button
  client ??= new OpenAI({ apiKey, timeout: 15_000, maxRetries: 1 });
  return client;
}
