// The whole test bench: one Effect UI component. Type an idea, optionally pick a domain mode,
// press Get names. The page sends one plain message to the agent in a fresh session, the same
// way an eval does (t.send(brief)), then shows the names the evals' parser finds and the reply.
import { Command, Component, UiSchema } from "@effect/ui";
import { Button } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Effect, Schema } from "effect";
import { Client } from "eve/client";
import { extractNames } from "../../evals/lib/names.ts";
import { buildBrief, domainModes } from "./brief.ts";

export const AppMessage = UiSchema.TaggedEnum({
  UpdatedIdea: { value: Schema.String },
  PickedDomainMode: { value: Schema.String },
  SubmittedBrief: {},
  SucceededAskForNames: { reply: Schema.String },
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
      const client = new Client({ baseUrl: window.location.origin });
      return yield* Effect.tryPromise({
        try: async () => {
          const { delivery } = await client.sessions.create({ message: brief });
          return await delivery.result();
        },
        catch: (cause) => String(cause),
      }).pipe(
        Effect.match({
          onFailure: (error) =>
            AppMessage.FailedAskForNames({
              error: `Couldn't reach the agent. Is \`npm run dev\` running in the repo root? (${error})`,
            }),
          onSuccess: (result) =>
            result.status === "completed"
              ? AppMessage.SucceededAskForNames({ reply: result.reply ?? "" })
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
  init: () => ({ idea: "", domainMode: "", status: "Idle", sent: "", reply: "", error: "" }),

  update: {
    UpdatedIdea: ($, { value }) => $.evolve({ idea: value }),
    PickedDomainMode: ($, { value }) => $.evolve({ domainMode: value }),
    SubmittedBrief: ($) => {
      if ($.model.status === "Running" || $.model.idea.trim() === "") return $.model;
      const brief = buildBrief($.model.idea, $.model.domainMode);
      return $.evolve({ status: "Running", sent: brief, reply: "", error: "" }).run(
        AskForNames.make({ brief }),
      );
    },
    SucceededAskForNames: ($, { reply }) => $.evolve({ status: "Done", reply }),
    FailedAskForNames: ($, { error }) => $.evolve({ status: "Failed", error }),
  },

  view: (h, model) => {
    const running = model.status === "Running";
    const names = extractNames(model.reply);
    return h.main.children(
      h.h1.children("Tell me about your product"),
      h.p.class("hint").children("Naming agent test bench. Each press starts a new session."),
      h.form.attr("novalidate", "").on("submit", AppMessage.SubmittedBrief()).children(
        h.label.attr("for", "idea").children("Your idea"),
        h.textarea
          .attr("id", "idea")
          .attr("rows", "5")
          .attr("placeholder", "A meal-planning app for parents of picky eaters…")
          .value(model.idea)
          .on("input", ({ value }) => AppMessage.UpdatedIdea({ value })),
        h.label.attr("for", "domain").children("Domain mode (optional)"),
        h.select
          .attr("id", "domain")
          .value(model.domainMode)
          .on("change", ({ value }) => AppMessage.PickedDomainMode({ value }))
          .children(...domainModes.map((m) => h.option.attr("value", m.value).children(m.label))),
        Button(h, { props: { type: "submit", disabled: running || model.idea.trim() === "" } })
          .children(running ? "Asking the agent…" : "Get names"),
      ),
      model.status === "Failed" && h.p.class("error").children(model.error),
      model.status === "Done" &&
        h.section.children(
          h.h2.children(`Names (${names.length} found by the evals' parser)`),
          names.length === 0
            ? h.p.class("error").children("The parser found no names. The core eval would fail this reply.")
            : h.ol.children(...names.map((name) => h.li.children(name))),
          h.h2.children("Full reply"),
          h.pre.children(model.reply),
        ),
      model.sent !== "" &&
        h.details.children(h.summary.children("Message sent to the agent"), h.pre.children(model.sent)),
    );
  },
});

export const App = AppNoDeps.pipe(Component.provide(AskForNames.layer));
