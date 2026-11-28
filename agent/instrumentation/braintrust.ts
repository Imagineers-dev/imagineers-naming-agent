// STEP 14: trace every agent session in Braintrust. eve's official registry item
// (`eve add instrumentation/braintrust`). Each session becomes a trace in the project's
// Logs: the brief, every model call with its tokens and cost, latency, and the answer.
// It goes to the same Braintrust project as the eval results ("naming-agent"), so an
// eval row and the trace behind it sit side by side.
// No BRAINTRUST_API_KEY (e.g. a teammate's laptop) → tracing switches off instead of
// failing startup.
// Evals lesson: scores tell you WHAT happened; traces tell you WHY, and what it cost.
import { disableInstrumentation } from "eve/instrumentation";
import { braintrustEveInstrumentation, initLogger } from "braintrust";

export default process.env.BRAINTRUST_API_KEY
  ? braintrustEveInstrumentation({
      metadata: { app: "naming-agent" },
      setup: () => {
        initLogger({
          projectName: "naming-agent",
          apiKey: process.env.BRAINTRUST_API_KEY,
        });
      },
    })
  : disableInstrumentation();
