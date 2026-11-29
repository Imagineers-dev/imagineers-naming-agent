// Stateless view pieces for the results: the five name cards, the loading cards and the
// "for evals" drawer. They only draw what App hands them.
import type { Html } from "@effect/ui/html";
import type { NameIdea } from "./reply.ts";

const pad = (i: number) => String(i + 1).padStart(2, "0");

export const NameCards = <M>(h: Html.H<M>, ideas: ReadonlyArray<NameIdea>) =>
  h.ol.class("cards").children(
    ...ideas.map((idea, i) =>
      h.li.class("card").style({ "--i": String(i) }).children(
        h.span.class("card-index").children(pad(i)),
        h.h3.class("card-name").children(idea.name),
        idea.why !== "" && h.p.class("card-why").children(idea.why),
        h.div.class("card-foot").children(
          h.span.class("chip chip-muted").children("Domain check · coming soon"),
        ),
      ),
    ),
  );

export const LoadingCards = <M>(h: Html.H<M>) =>
  h.div.class("loading").children(
    h.p.class("loading-line").children(
      "Thinking up names",
      h.span.class("dots").children(h.span("."), h.span("."), h.span(".")),
    ),
    h.ol.class("cards").children(
      ...[0, 1, 2, 3, 4].map((i) =>
        h.li.class("card card-ghost").style({ "--i": String(i) }).children(
          h.span.class("ghost ghost-sm"),
          h.span.class("ghost ghost-lg"),
          h.span.class("ghost ghost-md"),
        ),
      ),
    ),
  );

export const EvalDrawer = <M>(
  h: Html.H<M>,
  debug: { readonly sent: string; readonly reply: string; readonly found: number },
) =>
  h.details.class("drawer").children(
    h.summary.children(
      "For evals",
      h.span.class("chip").children(`parser found ${debug.found} names`),
    ),
    h.h4.children("Message sent to the agent"),
    h.pre.children(debug.sent),
    debug.reply !== "" && h.h4.children("Raw reply"),
    debug.reply !== "" && h.pre.children(debug.reply),
  );
