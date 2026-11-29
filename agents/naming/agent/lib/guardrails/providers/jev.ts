// Jev by TypeSafe, through the AI SDK provider. Key: JEV_API_KEY (or TYPESAFE_AI_API_KEY).
import { decideWith, type DecisionProvider } from "./types.js";

export const jev: DecisionProvider = {
  name: "jev",
  apiKey: () => process.env.JEV_API_KEY ?? process.env.TYPESAFE_AI_API_KEY,
  async decide(req) {
    const { createTypeSafeAi } = await import("@ai-sdk/typesafe-ai");
    return decideWith(createTypeSafeAi({ apiKey: jev.apiKey() }).decisionModel(req.model), req);
  },
};
