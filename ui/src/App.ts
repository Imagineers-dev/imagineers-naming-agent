// The test bench: one Effect UI component. Type an idea, optionally pick a domain mode, press
// Find names (or Cmd/Ctrl+Enter). The page sends one plain message to the agent in a fresh
// session, the same way an eval does (t.send(brief)), and shows the names as cards.
import { Command, Component, UiSchema } from "@effect/ui";
import { Button } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Effect, Schema } from "effect";
import { Client } from "eve/client";
import { buildBrief, domainModes } from "./brief.ts";
import { EvalDrawer, LoadingCards, NameCards, Nudge } from "./Cards.ts";
import { readIdeas } from "./reply.ts";
import { fetchVerdict, Verdict } from "./verdict.ts";

export const AppMessage = UiSchema.TaggedEnum({
  UpdatedIdea: { value: Schema.String },
  PickedDomainMode: { value: Schema.String },
  SubmittedBrief: {},
  SucceededAskForNames: { reply: Schema.String, verdict: Schema.NullOr(Verdict) },
  FailedAskForNames: { error: Schema.String },
});
export type AppMessage = typeof AppMessage.Type;

const Status = Schema.Literals(["Idle", "Running", "Done", "Failed"]);

export const AppModel = Schema.Struct({
  idea: Schema.String,
  domainMode: Schema.String,
  status: Status,
  sent: Schema.String,
  reply: Schema.String,
  error: Schema.String,
  verdict: Schema.NullOr(Verdict),
});
export type AppModel = typeof AppModel.Type;

// The only I/O on the page. eve's own client posts the brief to /eve/v1 on this origin
// (Vite forwards it to the agent) and waits for the turn to settle.
export class AskForNames extends Command.Service<AskForNames>()("bench/AskForNames", {
  args: { brief: Schema.String },
  success: AppMessage,
}) {
  static readonly layer = this.toLayer(
    Effect.fn("bench/AskForNames")(function* ({ brief }) {
      // The agent is "naming" in an eve workspace, so its routes live under /eve/naming/v1.
      const client = new Client({ baseUrl: `${window.location.origin}/eve/naming` });
      return yield* Effect.tryPromise({
        try: async () => {
          const { delivery } = await client.sessions.create({ message: brief });
          const result = await delivery.result();
          // The stay-on-topic verdict the agent logged for this session (null if none).
          const verdict = await fetchVerdict(result.sessionId).catch(() => null);
          return { result, verdict };
        },
        catch: (cause) => String(cause),
      }).pipe(
        Effect.match({
          onFailure: (error) =>
            AppMessage.FailedAskForNames({
              error: `Couldn't reach the agent. Is \`npm run dev\` running in the repo root? (${error})`,
            }),
          onSuccess: ({ result, verdict }) =>
            result.status === "completed"
              ? AppMessage.SucceededAskForNames({ reply: result.reply ?? "", verdict })
              : AppMessage.FailedAskForNames({
                  error: `The turn ended as "${result.status}". ${result.error?.message ?? ""}`.trim(),
                }),
        }),
      );
    }),
  );
}

const AppNoDeps = Html.component({
  name: "App",
  model: AppModel,
  message: AppMessage,
}).make({
  init: () => ({ idea: "", domainMode: "", status: "Idle", sent: "", reply: "", error: "", verdict: null }),

  update: {
    UpdatedIdea: ($, { value }) => $.evolve({ idea: value }),
    PickedDomainMode: ($, { value }) => $.evolve({ domainMode: value }),
    SubmittedBrief: ($) => {
      if ($.model.status === "Running" || $.model.idea.trim() === "") return $.model;
      const brief = buildBrief($.model.idea, $.model.domainMode);
      return $.evolve({ status: "Running", sent: brief, reply: "", error: "", verdict: null }).run(
        AskForNames.make({ brief }),
      );
    },
    SucceededAskForNames: ($, { reply, verdict }) => $.evolve({ status: "Done", reply, verdict }),
    FailedAskForNames: ($, { error }) => $.evolve({ status: "Failed", error }),
  },

  view: (h, model) => {
    const running = model.status === "Running";
    const ideas = readIdeas(model.reply);
    return h.main.class("page").children(
      h.header.class("hero").children(
        h.p.class("eyebrow").children("Naming studio · test bench"),
        h.h1.children("Name your ", h.em.children("idea"), "."),
        h.p.class("lede").children(
          "Tell me what you're building and who it's for. I'll come back with five names worth saying out loud.",
        ),
      ),
      h.form.class("composer").attr("novalidate", "").on("submit", AppMessage.SubmittedBrief()).children(
        h.textarea
          .class("idea")
          .attr("aria-label", "Your idea")
          .attr("rows", "4")
          .attr("placeholder", "A meal-planning app for parents of picky eaters. It suggests weekly dinners the whole family will actually eat.")
          .value(model.idea)
          .on("input", ({ value }) => AppMessage.UpdatedIdea({ value }))
          .on(
            "keydown",
            ({ key, meta, ctrl }) => (key === "Enter" && (meta || ctrl) ? AppMessage.SubmittedBrief() : undefined),
            { preventDefault: true },
          ),
        h.div.class("composer-bar").children(
          h.div.class("pills").attr("role", "group").attr("aria-label", "Domain").children(
            ...domainModes.map((m) =>
              h.button
                .class("pill")
                .attr("type", "button")
                .attr("aria-pressed", String(model.domainMode === m.value))
                .on("click", AppMessage.PickedDomainMode({ value: m.value }))
                .children(m.label),
            ),
          ),
          Button(h, { props: { type: "submit", disabled: running || model.idea.trim() === "" } })
            .class("go")
            .children(running ? "Naming…" : "Find names", h.kbd.children("⌘↵")),
        ),
      ),
      running && LoadingCards(h),
      model.status === "Failed" && h.p.class("error").children(model.error),
      model.status === "Done" && model.verdict !== null && model.verdict.action !== "allow"
        ? Nudge(h, model.reply)
        : model.status === "Done" &&
        (ideas.length === 0
          ? // No names: show what the agent said (often the stay-on-topic nudge, whose verdict
            // isn't readable when the page talks to the deployed agent).
            Nudge(h, model.reply)
          : NameCards(h, ideas)),
      model.sent !== "" && EvalDrawer(h, { sent: model.sent, reply: model.reply, found: ideas.length, verdict: model.verdict }),
    );
  },
});

export const App = AppNoDeps.pipe(Component.provide(AskForNames.layer));
