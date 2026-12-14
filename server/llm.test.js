import test from 'node:test'
import assert from 'node:assert/strict'
import { parseInsufficientEvidence, writeWithEvidence } from './llm.js'

const evidence = [{ id: 'S1', title: 'Paper', excerpt: 'The exact evidence sentence.', location: '摘要 · 第 1 句', doi: '10.1000/test', url: 'https://doi.org/10.1000/test', authors: ['A. Author'], journal: 'Journal', year: 2024 }]
const input = { question: 'What does the evidence show?', mode: 'review', language: 'en', length: 800, evidence, apiKey: 'test-key', baseUrl: 'https://api.example.com/v1', model: 'test-model' }

test('model receives only the selected evidence and valid output passes', async () => {
  const originalFetch = globalThis.fetch
  let requestBody
  globalThis.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body)
    return new Response(JSON.stringify({ choices: [{ message: { content: '# Evidence review\n\nThis paragraph is long enough and only reports the supplied evidence.[S1]\n\n## References\n\n[S1] A. Author. Paper. Journal, 2024. 10.1000/test' } }] }), { status: 200 })
  }
  try {
    const result = await writeWithEvidence(input)
    assert.equal(result.status, 'complete')
    assert.equal(requestBody.model, 'test-model')
    assert.match(requestBody.messages[1].content, /The exact evidence sentence\./)
    assert.equal(requestBody.messages[0].content.includes('禁止使用模型记忆'), true)
  } finally { globalThis.fetch = originalFetch }
})

test('an invented model citation is intercepted before delivery', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: '# Review\n\nThis paragraph cites a source that was never retrieved.[S99]' } }] }), { status: 200 })
  try {
    await assert.rejects(writeWithEvidence(input), /不存在的文献编号/)
  } finally { globalThis.fetch = originalFetch }
})

test('an insufficient-evidence response returns structured recovery actions, not an article', async () => {
  const originalFetch = globalThis.fetch
  const analysis = { summary: '缺少科学发现场景的直接证据。', missing: ['实验验证研究', '失败与局限报告'], queries: ['large language models scientific discovery validation', 'LLM scientific discovery limitations'] }
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: `INSUFFICIENT_EVIDENCE: ${JSON.stringify(analysis)}` } }] }), { status: 200 })
  try {
    const result = await writeWithEvidence(input)
    assert.equal(result.status, 'insufficient')
    assert.deepEqual(result.analysis, analysis)
    assert.equal(result.markdown, undefined)
  } finally { globalThis.fetch = originalFetch }
})

test('legacy or malformed evidence-gap responses degrade to a short safe summary', () => {
  const result = parseInsufficientEvidence('The snippets do not address outcomes.')
  assert.equal(result.summary, 'The snippets do not address outcomes.')
  assert.deepEqual(result.queries, [])
  assert.deepEqual(parseInsufficientEvidence('{bad json').missing, [])
})

test('no evidence means no model network request', async () => {
  const originalFetch = globalThis.fetch
  let called = false
  globalThis.fetch = async () => { called = true; throw new Error('must not call') }
  try {
    await assert.rejects(writeWithEvidence({ ...input, evidence: [] }), /不会调用大模型/)
    assert.equal(called, false)
  } finally { globalThis.fetch = originalFetch }
})
