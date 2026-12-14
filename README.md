# Reachora Sales Agent

Review an inbound sales message before anyone replies. The agent flags explicit requests to stop, requests for a human, proposed follow-up dates, and commercial commitments that need review. It can also use OpenAI to propose a draft from product facts you supply.

## Run locally

Requires Node.js 22 or newer. Clone this repository, then run the examples from its root.

```sh
node src/cli.mjs examples/stop.json
npm test
```

The first command returns `do_not_contact`. Local mode runs without network access or credentials.

To install the CLI without cloning, download the `.tgz` from the [GitHub release](https://github.com/reachora-ai/reachora-sales-agent/releases/tag/v0.1.1) and run `npm install -g ./reachora-ai-sales-agent-0.1.1.tgz`.

## Try a human review queue

Run the example to see how four fictional inbox messages move through the agent and a review queue.

```sh
node examples/review-queue.mjs
node examples/review-queue.mjs --decide approve
node examples/review-queue.mjs --decide reject
```

The pricing question produces a draft from the supplied price and seat count. Approve or reject that draft with the corresponding command. A discount request stays pending for a human, an opt-out goes into the do-not-contact list, and a request to contact the buyer next week appears in a separate follow-up list. Each run starts with the same fixtures and prints the new state as JSON. The example uses a fixed draft provider and keeps state in memory.

Use [the example source](examples/review-queue.mjs) to connect `reviewReply` to your application's queue. Store decisions and contact preferences using your own inbox or CRM.

## Generate a draft with OpenAI

To try draft generation, set `OPENAI_API_KEY` in your environment and enable the model explicitly. You can set `OPENAI_MODEL` to another model that supports Structured Outputs.

```sh
node src/cli.mjs --openai examples/pricing.json
```

When drafting is needed, this sends the input message, conversation history and approved product facts to the OpenAI API. The example models a fictional product. The first release supports explicit English and Russian cues in local rules. Review generated drafts for accuracy and tone. An API or network failure produces an error on stderr and a nonzero exit status.

## Connect your own review queue

Pass an object containing the latest buyer `message`, optional prior `history` turns with a `seller` or `buyer` role, and optional approved product `facts` as strings. Earlier turns carry context. The latest message drives rules about what to do next.

`reviewReply(input, { proposeDraft })` is also available as a JavaScript module. A custom draft provider receives the same validated input and returns `{ disposition, draft }` with disposition `draft` or `handoff`.

| Action | Meaning |
| --- | --- |
| `do_not_contact` | Stop contact for this person in your workflow. |
| `follow_up` | Review and schedule the timing described in `request`. |
| `human_review` | Assign the message to a person. |
| `review_draft` | Give the proposed `draft` to a person for review. |

Each action is a recommendation for your application. The CLI reads a file and returns JSON. Connect message delivery, suppression storage and scheduling in your own application.

## Contribute

Issues and pull requests with a reproducible scenario are welcome. Use fictional people and products in examples and tests. Run `npm test` before submitting.

If you try the review queue in your own workflow, share the step you used it for, the expected decision and the observed result. Fictional inputs are enough to reproduce an issue.

Released under the [MIT License](LICENSE).
