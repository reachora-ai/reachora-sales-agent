import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const example = fileURLToPath(new URL('../examples/review-queue.mjs', import.meta.url))

for (const [decision, status] of [[null, 'pending'], ['approve', 'approved'], ['reject', 'rejected']]) {
  test(`review queue pricing draft is ${status} and the other cases stay separate`, () => {
    const args = decision ? [example, '--decide', decision] : [example]
    const result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 0, result.stderr)
    const { reviewQueue, doNotContact, followUpRequests } = JSON.parse(result.stdout)
    assert.deepEqual(reviewQueue.map(({ id, action, status }) => [id, action, status]), [
      ['pricing', 'review_draft', status],
      ['discount', 'human_review', 'pending'],
    ])
    assert.match(reviewQueue[0].draft, /costs \$49 per workspace per month/)
    assert.deepEqual(doNotContact.map(({ id, action }) => [id, action]), [['stop', 'do_not_contact']])
    assert.deepEqual(followUpRequests.map(({ id, action, request }) => [id, action, request]), [
      ['timing', 'follow_up', 'Please check back next week.'],
    ])
  })
}

test('review queue refuses an unknown reviewer decision', () => {
  const result = spawnSync(process.execPath, [example, '--decide', 'send'], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /Use --decide approve or --decide reject/)
})
