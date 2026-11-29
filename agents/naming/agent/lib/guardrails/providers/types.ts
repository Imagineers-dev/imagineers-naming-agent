// One interface for every decision model: a question, fixed answers and a message in; one answer
// with its confidence out. Adding a provider is one small module that implements this.
export interface Decision {
  readonly answer: string;
  readonly confidence: number;
  readonly model: string;
}

export interface DecisionRequest {
  readonly question: string;
  readonly answers: Readonly<Record<string, string>>;
  readonly message: string;
  readonly model: string;
  readonly signal?: AbortSignal;
}

export interface DecisionProvider {
  readonly name: string;
  readonly apiKey: () => string | undefined;
  decide(req: DecisionRequest): Promise<Decision>;
}

// Both providers are AI SDK decision models, so eve's decide() calls either one the same way.
export async function decideWith(model: unknown, req: DecisionRequest): Promise<Decision> {
  const { decide } = await import("eve/ai");
  const result = await decide({
    model: model as any,
    state: req.message,
    questions: { verdict: { type: "choice", instructions: req.question, criteria: req.answers } },
    maxRetries: 0,
    ...(req.signal ? { signal: req.signal } : {}),
  });
  const a = result.answers.verdict as { choice: string; probabilities?: Record<string, number> };
  return { answer: a.choice, confidence: a.probabilities?.[a.choice] ?? 0, model: req.model };
}
