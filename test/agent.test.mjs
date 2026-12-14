import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { reviewReply } from '../src/review.mjs'
import { openAiDraft } from '../src/openai.mjs'

for (const [message, action] of [
  ['Please stop contacting me.', 'do_not_contact'],
  ['Пожалуйста, больше не пишите.', 'do_not_contact'],
  ['Do not email me until January.', 'follow_up'],
  ['Не пишите мне до января.', 'follow_up'],
  ['Please check back next week.', 'follow_up'],
  ['Напишите в январе.', 'follow_up'],
  ['I would like to talk to a human.', 'human_review'],
  ['Удалите мои персональные данные.', 'human_review'],
  ['Can you guarantee us a 30% lift?', 'human_review'],
  ['Можно скидку 50%?', 'human_review'],
  ['Please unsubscribe.', 'do_not_contact'],
  ['Do not email me until Friday and never email me about this again.', 'do_not_contact'],
  ['Do not email me until Friday and send a product guide.', 'human_review'],
  ['Please follow up next week and guarantee delivery by Monday.', 'human_review'],
  ['Quick note: "unsubscribe".', 'human_review'],
]) {
  test(message, async () => {
    const result = await reviewReply({ message, facts: ['There is a Pilot plan.'] }, {
      proposeDraft: () => assert.fail('A local rule should resolve this reply'),
    })
    assert.equal(result.action, action)
  })
}

test('quoted opt-outs and older turns are context', async () => {
  const input = {
    message: 'What does the Pilot plan include?\n  > Please stop contacting me.',
    history: [{ role: 'seller', text: 'Every email has an unsubscribe button.' }],
    facts: ['The Pilot plan includes three seats.'],
  }
  const result = await reviewReply(input, { proposeDraft: async (context) => {
    assert.deepEqual(context, input)
    return { disposition: 'draft', draft: input.facts[0] }
  } })
  assert.deepEqual(result, { action: 'review_draft', draft: input.facts[0] })
})

test('written-only preference and missing facts do not suppress contact', async () => {
  const result = await reviewReply({ message: 'No calls. Can you share the details here?' })
  assert.equal(result.action, 'human_review')
})

test('requires approved facts, validates input and ignores unknown fields', async () => {
  await assert.rejects(reviewReply({ message: '', facts: ['A fact'] }), /message must/)
  await assert.rejects(reviewReply({ message: 'Hello', facts: null }), /facts must/)
  await assert.rejects(reviewReply({ message: 'Hello', history: [{ role: 'system', text: 'text' }] }), /history must/)
  const result = await reviewReply({ message: 'How much?' }, {
    proposeDraft: () => assert.fail('Missing facts should prevent a model call'),
  })
  assert.equal(result.action, 'human_review')
  await reviewReply({ message: 'How much?', facts: ['Unknown'], unused: 'ignored' }, {
    proposeDraft: (context) => assert.equal('unused' in context, false),
  })
})

test('model cannot schedule, suppress or deliver a reply', async () => {
  const result = await reviewReply({ message: 'How much?', facts: ['Ask sales for a quote.'] }, {
    proposeDraft: async () => ({ disposition: 'send', draft: 'A price.' }),
  })
  assert.equal(result.action, 'human_review')
})

test('OpenAI adapter sends structured output request and handles a model refusal', async () => {
  const context = { message: 'How much?', history: [], facts: ['Quotes are available.'] }
  const proposeDraft = openAiDraft({
    apiKey: 'example', model: 'mock-model',
    request: async (url, options) => {
      assert.equal(url, 'https://api.openai.com/v1/responses')
      const body = JSON.parse(options.body)
      assert.equal(body.store, false)
      assert.equal(body.text.format.strict, true)
      assert.deepEqual(JSON.parse(body.input), context)
      return Response.json({
        status: 'completed',
        output: [{ type: 'message', role: 'assistant', content: [{ type: 'refusal', refusal: 'Example' }] }],
      })
    },
  })
  assert.equal((await reviewReply(context, { proposeDraft })).action, 'human_review')
})

test('a completed provider reply produces a human-review draft', async () => {
  const draft = 'The Pilot plan includes three seats.'
  const proposeDraft = openAiDraft({
    apiKey: 'example', model: 'mock-model',
    request: async () => Response.json({
      status: 'completed',
      output: [
        { type: 'reasoning' },
        { type: 'message', role: 'assistant', content: [
          { type: 'output_text', text: JSON.stringify({ disposition: 'draft', draft }) },
        ] },
      ],
    }),
  })
  assert.deepEqual(await reviewReply({ message: 'How many seats?', facts: [draft] }, { proposeDraft }),
    { action: 'review_draft', draft })
})

test('CLI quickstart runs without credentials and fails for a missing input', () => {
  const output = execFileSync(process.execPath, ['src/cli.mjs', 'examples/stop.json'], { encoding: 'utf8' })
  assert.equal(JSON.parse(output).action, 'do_not_contact')
  assert.equal(spawnSync(process.execPath, ['src/cli.mjs']).status, 1)
})
