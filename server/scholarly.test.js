import test from 'node:test'
import assert from 'node:assert/strict'
import { reconstructAbstract, selectExcerpt, stripMarkup } from './scholarly.js'

test('reconstructs OpenAlex abstract in original word order', () => {
  const abstract = reconstructAbstract({ Evidence: [0], comes: [1], first: [2], again: [4], '.': [5], Test: [3] })
  assert.equal(abstract, 'Evidence comes first Test again .')
})

test('removes JATS markup and decodes common entities', () => {
  assert.equal(stripMarkup('<jats:p>A &amp; B</jats:p>'), 'A & B')
})

test('returns exact excerpt and a reproducible abstract sentence range', () => {
  const abstract = 'First background sentence. Sleep quality improved significantly in the treatment group. Final limitations sentence.'
  const result = selectExcerpt(abstract, 'sleep quality treatment')
  assert.equal(result.excerpt, 'First background sentence. Sleep quality improved significantly in the treatment group. Final limitations sentence.')
  assert.equal(result.location, '摘要 · 第 1–3 句')
})

test('keeps short abstracts intact', () => {
  const result = selectExcerpt('One sentence.', 'unrelated')
  assert.deepEqual(result, { excerpt: 'One sentence.', location: '摘要 · 第 1 句' })
})
