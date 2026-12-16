# Agent experience

Browser agents (language-model agents that open a page, read it and click, type and submit for someone) are a second
kind of visitor. uxgauges measures whether a page works for them as well as for people, using rules it already
measures and five rules of its own. This page says what is measured, why, and what is not.

## What is measured

Five rules belong to the agent experience group (`A`):

| Rule | What it measures | Basis |
|---|---|---|
| `a.control-names` | Share of visible links, buttons, fields and other controls with no accessible name. Scores 0 at 10% or more. | WAI-ARIA 1.2; Accessible Name and Description Computation 1.2; WCAG 2.2 SC 4.1.2 |
| `a.semantic-controls` | Share of clickable-looking elements (pointer cursor) that are neither a native control nor carry a control role. Scores 0 at 10% or more. | WAI-ARIA 1.2 widget roles; HTML interactive content; WCAG 2.2 SC 4.1.2 |
| `a.structured-data` | The schema.org types the page declares in JSON-LD or microdata. Reported, not scored. | schema.org; JSON-LD 1.1 |
| `a.llms-txt` | Whether the site serves `/llms.txt`. Reported, not scored: it is a proposal, not a standard. | llms.txt proposal (Howard, 2024) |
| `a.robots-agents` | Which published AI crawler and agent user agents `robots.txt` disallows for the page. Reported, not scored: blocking them is a choice, not a fault. | RFC 9309; agent tokens published by their operators |

The two scored rules are the ones a page can fail for agents without failing anyone else visibly: an icon button with
no name looks fine on screen and is a blank in the accessibility tree; a `div` with a click handler looks like a button
and is text to an agent.

`--lens agents` reads the whole report through five questions, using these rules and 27 others that already
measure what an agent needs:

| Question | Rules it draws on (examples) |
|---|---|
| Can an agent read the page? | control names and roles, labelled fields, icon-only buttons, link purpose, page language and title |
| Can it act on it? | controls that work without a pointer, tab order, input types, autocomplete, constraints, error messages placed and kept |
| Can it see what happened? | busy state exposed in the DOM, current location, response to a click, focus returned after a dialog |
| Does anything stand in the way? | overlays, cookie walls without a reject button, pre-ticked consent, dialogs that cannot be closed, new windows |
| Does the site describe itself? | structured data, `llms.txt`, `robots.txt` |

Each question gets a score and its coverage (how much of it this version measured), as the other lenses do. The
grouping is ours.

```sh
npx -y uxgauges https://example.com --lens agents
```

## Why these

Most browser agents read a page through its accessibility tree, alone or beside a screenshot. What that tree says
about a control (its role and its name) is what the agent knows about it. Published work so far:

- **Agent-ready changes raise task success.** Elnaffar and Rashidi (2026) built two versions of the same shop: one as
  usually built, one with product data also in JSON-LD, more elements carrying labels and identifiers, and explicit
  stock and availability fields. Over 300 runs (5 tasks, 3 models, 10 runs each), strict success rose from 49.3% to
  89.3%, and average steps fell from 9.3 to 6.5. The study changed everything at once, so it does not say which change
  mattered most. It is a preprint.
- **Agents do better with the tree than with pixels alone.** A preregistered study of 5,272 agent runs on 60 public
  sites and three sandbox apps found tasks completed 90.9% of the time with the full accessibility tree and 62.8% with
  a screenshot (Bruno, 2026). The same study found that an instruction hidden in the tree was followed in 30 of 90 runs,
  so the tree is also a way in for prompt injection. It is a preprint and does not test markup quality itself.
- **The principles proposed for agent interfaces** (Lù et al., 2025) are standardised structure, efficient
  representations, safety and developer-friendliness: an interface defined by standards rather than guessed from
  pixels. WAI-ARIA roles and accessible names are the standard that exists today in every page.

The same markup serves screen reader users, which is why the scored rules rest on WAI-ARIA and WCAG rather than on
agent-specific conventions. Conventions that only agents use (`llms.txt`, agent tokens in `robots.txt`) are reported
without a score until there is evidence that they change what agents do.

## What is not measured

- **Whether an agent completes a task on the page.** uxgauges measures conditions that research links to agent
  success; it does not run an agent against the page. No study yet ties each rule to success on its own.
- **Tools a page offers agents directly.** Proposals such as WebMCP (a browser API by which a page registers tools for
  agents, drafted by Microsoft and Google engineers in the W3C Web Machine Learning Community Group) are not checked:
  they are drafts and not yet in browsers by default.
- **Prompt injection.** Hidden text addressed to agents is not looked for.
- **Agents that read only pixels.** Rules on contrast, clutter and layout still apply to them, but none is specific to
  them.

## Sources

- Elnaffar, S., and Rashidi, F. (2026). Designing Agent-Ready Websites for AI Web Agents: A Framework for Machine
  Readability, Actionability, and Decision Reliability. arXiv:2607.12056.
- Bruno, T. (2026). What should a web agent see: the tree, a screenshot, or both? Preregistered report, Zenodo,
  doi:10.5281/zenodo.24964532. https://github.com/tbrunoh/tree-or-screenshot
- Lù, X. H., Kamath, G., Mosbach, M., and Reddy, S. (2025). Build the web for agents, not agents for the web.
  arXiv:2506.10953.
- W3C. WAI-ARIA 1.2; Accessible Name and Description Computation 1.2; WCAG 2.2.
- Howard, J. (2024). The /llms.txt file. https://llmstxt.org
- IETF RFC 9309 (2022). Robots Exclusion Protocol.
- WebMCP proposal. https://github.com/webmachinelearning/webmcp
