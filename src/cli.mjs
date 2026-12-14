#!/usr/bin/env node
import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { reviewReply } from './review.mjs'
import { openAiDraft } from './openai.mjs'

const help = 'Usage: reachora-sales-agent [--openai] <input.json>\n'

try {
  const { values, positionals } = parseArgs({
    options: { openai: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    allowPositionals: true,
  })
  if (values.help) {
    process.stdout.write(help)
  } else {
    if (positionals.length !== 1) throw new Error(help.trim())
    const file = await open(positionals[0], constants.O_RDONLY | constants.O_NONBLOCK)
    let input
    try {
      const maxBytes = 256 * 1024
      const stat = await file.stat()
      if (!stat.isFile()) throw new Error('Input must be a regular JSON file')
      if (stat.size > maxBytes) throw new Error('Input must be at most 256 KiB')
      const readable = file.createReadStream({ end: maxBytes, autoClose: false })
      const chunks = []
      for await (const chunk of readable) chunks.push(chunk)
      const buffer = Buffer.concat(chunks)
      if (buffer.length > maxBytes) throw new Error('Input must be at most 256 KiB')
      try {
        input = JSON.parse(buffer.toString('utf8'))
      } catch {
        throw new Error('Input must be valid JSON')
      }
    } finally {
      await file.close()
    }
    const proposeDraft = values.openai ? openAiDraft({
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-5-mini',
    }) : undefined
    const result = await reviewReply(input, { proposeDraft })
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
  }
} catch (error) {
  process.stderr.write(`reachora-sales-agent: ${error.message}\n`)
  process.exitCode = 1
}
