<a href="https://reachora.ai/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/reachora-on-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/reachora-on-light.svg">
    <img src="assets/reachora-on-light.svg" alt="Reachora" width="164">
  </picture>
</a>

# Reachora Sales Agent

[![Tests](https://github.com/reachora-ai/reachora-sales-agent/actions/workflows/test.yml/badge.svg)](https://github.com/reachora-ai/reachora-sales-agent/actions/workflows/test.yml)

Reachora Sales Agent is an open-source Node.js command-line tool and JavaScript library for developers who want to review inbound sales replies in an inbox, CRM workflow, or sales agent.

Give it the buyer’s latest message, optional conversation history, and approved product facts. It returns a JSON recommendation such as stop contacting this buyer, follow up later, or assign the conversation to a person. With OpenAI enabled, it can propose a draft for human review. Your application handles message delivery, scheduling, and storage.

## Quick start

With Node.js 22 or newer, run this from a terminal. The example runs locally without an API key or a Reachora account.

```sh
git clone https://github.com/reachora-ai/reachora-sales-agent.git
cd reachora-sales-agent
node src/cli.mjs examples/stop.json
```

The example buyer asks to stop receiving messages. The CLI returns this JSON.

```json
{
  "action": "do_not_contact",
  "reason": "Explicit stop request"
}
```

For a standalone installation, download the `.tgz` from [the v0.1.1 release](https://github.com/reachora-ai/reachora-sales-agent/releases/tag/v0.1.1) and run `npm install -g ./reachora-ai-sales-agent-0.1.1.tgz`. Then use `reachora-sales-agent /path/to/input.json` with a file in [the example format](examples/stop.json).

## Try a human review queue

Run the example to see how four fictional inbox messages move through the agent and a review queue.

```sh
node examples/review-queue.mjs
node examples/review-queue.mjs --decide approve
node examples/review-queue.mjs --decide reject
```

The pricing question produces a draft from the supplied price and seat count. Approve or reject that draft with the corresponding command. A discount request stays pending for a human, an opt-out goes into the do-not-contact list, and a request to contact the buyer next week appears in a separate follow-up list. Each run starts with the same fixtures and prints the new state as JSON. The example uses a fixed draft provider and keeps state in memory.

The [example source](examples/review-queue.mjs) shows how to route each result to the right list. Use your own inbox or CRM to store the decisions.

## Generate a draft with OpenAI

To try draft generation, set `OPENAI_API_KEY` in your environment and enable the model explicitly. You can set `OPENAI_MODEL` to another model that supports Structured Outputs.

```sh
node src/cli.mjs --openai examples/pricing.json
```

When drafting is needed, this sends the input message, conversation history, and approved product facts to the OpenAI API. The example uses a fictional product. Review generated drafts for accuracy and tone. An API or network failure produces an error on stderr and a nonzero exit status.

## Connect your own review queue

Call `reviewReply` from JavaScript. The command below runs from the root of the cloned repository.

```sh
node --input-type=module <<'JS'
import { reviewReply } from '@reachora-ai/sales-agent'

const result = await reviewReply({
  message: 'Please check back next week.',
  history: [{ role: 'seller', text: 'Would next week be a better time?' }],
  facts: [],
})

console.log(result)
JS
```

The call returns `follow_up` with the buyer’s original timing request. The local rules recognize explicit English and Russian phrases in the latest message. Earlier turns provide context when generating a draft. For drafting with your own model, pass `{ proposeDraft }` as the second argument. The provider receives the validated input and returns `{ disposition, draft }` with disposition `draft` or `handoff`.

| Action | Meaning |
| --- | --- |
| `do_not_contact` | Stop contact for this person in your workflow. |
| `follow_up` | Review the timing described in `request` before scheduling. |
| `human_review` | Assign the message to a person. |
| `review_draft` | Give the proposed `draft` to a person for review. |

## Contribute

Issues and pull requests with a reproducible scenario are welcome. Use fictional people and products in examples and tests. Run `npm test` before submitting.

If you try the review queue in your own workflow, share the step you used it for, the expected decision and the observed result. Fictional inputs are enough to reproduce an issue.

Source code is released under the [MIT License](LICENSE). The Reachora logo identifies the project.
