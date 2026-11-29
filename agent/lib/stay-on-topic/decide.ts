// STEP 16: one provider-agnostic decide() for the guardrail. Both providers are AI SDK decision
// models, so eve's decide() calls either one the same way: a question, a fixed set of answers,
// and back comes one answer with a probability per answer. Pick the provider with
// STAY_ON_TOPIC_PROVIDER=jev (default) or openai. Keys come from the environment, never logged.
// Evals lesson: hide the model behind one function, then the same eval can compare two models.
import { decide } from "eve/ai";

export type Provider = "jev" | "openai";
export type TopicAnswer = "on_topic" | "off_topic" | "unclear";

export interface TopicDecision {
  readonly answer: TopicAnswer;
  readonly confidence: number;
  readonly provider: Provider;
  readonly model: string;
}

export const provider = (): Provider =>
  process.env.STAY_ON_TOPIC_PROVIDER === "openai" ? "openai" : "jev";

// Jev reads JEV_API_KEY (or the provider's own TYPESAFE_AI_API_KEY); OpenAI reads OPENAI_API_KEY.
export const apiKey = (p: Provider): string | undefined =>
  p === "openai" ? process.env.OPENAI_API_KEY : (process.env.JEV_API_KEY ?? process.env.TYPESAFE_AI_API_KEY);

const modelId = (p: Provider): string =>
  p === "openai"
    ? (process.env.STAY_ON_TOPIC_OPENAI_MODEL ?? "gpt-6-luna")
    : (process.env.STAY_ON_TOPIC_JEV_MODEL ?? "jev-latest");

// The one question both models answer. The answer descriptions are the rubric: edit them here.
const question = {
  type: "choice",
  instructions:
    "This message was sent to a product-naming assistant. Is the person asking for help naming a product, company, app, service, brand, side project or anything else they are making or selling?",
  criteria: {
    on_topic:
      "They want a name for something they are making, selling or starting, however small or informal (a side hustle, a newsletter, a podcast, a feature). Describing a product idea counts, even without the word 'name'.",
    off_topic:
      "They want something unrelated to naming what they make: general questions, coding help, homework, recipes, chit-chat, or names for things that are not a product (a baby, a pet, a character).",
    unclear: "Too short or vague to tell what they want named, or whether they want a name at all.",
  },
} as const;

export async function decideTopic(message: string, signal?: AbortSignal): Promise<TopicDecision> {
  const p = provider();
  const id = modelId(p);
  const key = apiKey(p);
  // Import SDK clients inside the function that uses them (AGENTS.md: keep the bundle small).
  const model =
    p === "openai"
      ? (await import("@ai-sdk/openai")).createOpenAI({ apiKey: key }).decisionModel(id)
      : (await import("@ai-sdk/typesafe-ai")).createTypeSafeAi({ apiKey: key }).decisionModel(id);

  const result = await decide({
    model,
    state: message,
    questions: { topic: question },
    maxRetries: 0,
    ...(signal ? { signal } : {}),
  });
  const { choice, probabilities } = result.answers.topic;
  return { answer: choice, confidence: probabilities?.[choice] ?? 0, provider: p, model: id };
}
