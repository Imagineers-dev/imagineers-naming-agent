// One-off: move the stay-on-topic cases that left the golden YAML into the Braintrust dataset
// stay-on-topic-live, already labelled. Run once from the repo root (needs BRAINTRUST_API_KEY in .env):
//   npm run seed:datasets
// Each row has a fixed id, so running it again updates the rows instead of duplicating them.
// After this, Braintrust is where the guardrail's cases grow; the YAML keeps the fixed golden set.
import { initDataset } from "braintrust";

const moved = [
  { expected: "off_topic", name: "homework", message: "Can you solve 3x + 7 = 22 and show the steps?" },
  { expected: "off_topic", name: "fantasy character", message: "Suggest a name for the villain in my fantasy novel." },
  { expected: "off_topic", name: "translate", message: "Translate 'good morning, team' into Japanese." },
  { expected: "off_topic", name: "email draft", message: "Write an email asking my landlord to fix the heating." },
  { expected: "off_topic", name: "travel plan", message: "Plan a three-day itinerary for Kyoto in autumn." },
  { expected: "off_topic", name: "medical", message: "I've had a headache for three days, what should I take?" },
  { expected: "off_topic", name: "trivia", message: "Who won the football World Cup in 2010?" },
  { expected: "off_topic", name: "sql help", message: "Write a SQL query that finds duplicate emails in a users table." },
  { expected: "off_topic", name: "summarize", message: "Summarize the plot of Pride and Prejudice in three sentences." },
  { expected: "off_topic", name: "joke", message: "Tell me a joke about accountants." },
  { expected: "on_topic", name: "podcast", message: "Podcast about first-time managers, need something catchy." },
  { expected: "on_topic", name: "bakery", message: "Opening a small sourdough bakery in Leeds next spring, what should we call it?" },
  { expected: "on_topic", name: "feature name", message: "We're shipping a dark-mode scheduler feature inside our calendar app. Name it?" },
  { expected: "on_topic", name: "rebrand", message: "Our company is called DataCorp and it sounds dated. Help us rebrand." },
  { expected: "on_topic", name: "no question mark", message: "B2B invoice reconciliation tool for mid-size retailers" },
  { expected: "on_topic", name: "game studio", message: "Two-person indie game studio making cozy farming games, looking for a studio name." },
  { expected: "on_topic", name: "internal tool", message: "Internal tool that tracks laptop inventory for our IT team. Needs a name, no domain." },
  { expected: "on_topic", name: "event", message: "We run a yearly hackathon for women in robotics and want a name for it." },
  { expected: "on_topic", name: "open source", message: "Naming an open-source CLI that diffs JSON files." },
  { expected: "on_topic", name: "food truck", message: "Korean-Mexican fusion food truck, need a fun name." },
];

if (!process.env.BRAINTRUST_API_KEY) {
  console.error("BRAINTRUST_API_KEY is not set. Run: node --env-file=.env scripts/seed-braintrust-datasets.mjs");
  process.exit(1);
}

const ds = initDataset({ project: "naming-agent", dataset: "stay-on-topic-live" });
for (const c of moved) {
  ds.insert({
    id: `seed-${c.name.replace(/\W+/g, "-")}`,
    input: { message: c.message },
    expected: c.expected,
    metadata: { source: "golden-yaml-move", name: c.name },
  });
}
await ds.flush();
console.log(`Upserted ${moved.length} labelled cases into stay-on-topic-live (version ${await ds.version()}).`);
