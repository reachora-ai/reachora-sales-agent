# Reachora Sales Agent

Review an inbound sales message before anyone replies. The agent flags explicit requests to stop, requests for a human, proposed follow-up dates, and commercial commitments that need review. It can also use OpenAI to propose a draft from product facts you supply.

## Run locally

Requires Node.js 22 or newer. Clone this repository, then run the examples from its root.

```sh
node src/cli.mjs examples/stop.json
npm test
```

The first command returns `do_not_contact`. Local mode runs without network access or credentials.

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

Released under the [MIT License](LICENSE).
