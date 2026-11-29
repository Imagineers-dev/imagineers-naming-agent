// OpenAI's Decisions API, through the AI SDK provider. Key: OPENAI_API_KEY.
import { decideWith, type DecisionProvider } from "./types.js";

export const openai: DecisionProvider = {
  name: "openai",
  apiKey: () => process.env.OPENAI_API_KEY,
  async decide(req) {
    const { createOpenAI } = await import("@ai-sdk/openai");
    return decideWith(createOpenAI({ apiKey: openai.apiKey() }).decisionModel(req.model), req);
  },
};
