import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { reviewReply } from '@reachora-ai/sales-agent'

const decision = parseArgs({ options: { decide: { type: 'string' } } }).values.decide
if (decision !== undefined && !['approve', 'reject'].includes(decision)) {
  throw new Error('Use --decide approve or --decide reject.')
}

const demoCases = [
  { id: 'pricing', input: JSON.parse(await readFile(new URL('./pricing.json', import.meta.url), 'utf8')) },
  { id: 'stop', input: JSON.parse(await readFile(new URL('./stop.json', import.meta.url), 'utf8')) },
  { id: 'discount', input: { message: 'Can you approve a 50% discount today?' } },
  { id: 'timing', input: { message: 'Please check back next week.' } },
]

// A fixed provider makes the example reproducible without an API key.
const proposeDraft = async ({ facts }) => ({ disposition: 'draft', draft: facts.join(' ') })
const outcomes = await Promise.all(demoCases.map(async ({ id, input }) => ({
  id,
  buyerMessage: input.message,
  ...await reviewReply(input, { proposeDraft }),
})))
const reviewQueue = outcomes.filter(({ action }) => ['human_review', 'review_draft'].includes(action))
  .map((item) => {
    if (item.id === 'pricing' && item.action === 'review_draft') {
      const status = { approve: 'approved', reject: 'rejected' }[decision] ?? 'pending'
      return { ...item, status }
    }
    return { ...item, status: 'pending' }
  })
const doNotContact = outcomes.filter(({ action }) => action === 'do_not_contact')
const followUpRequests = outcomes.filter(({ action }) => action === 'follow_up')

process.stdout.write(JSON.stringify({ reviewQueue, doNotContact, followUpRequests }, null, 2) + '\n')
