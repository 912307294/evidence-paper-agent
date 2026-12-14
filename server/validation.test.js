import test from 'node:test'
import assert from 'node:assert/strict'
import { extractCitations, sanitizeEvidenceInput, validateGeneratedArticle } from './validation.js'

const evidence = [{ id: 'S1', title: 'Paper', excerpt: 'Evidence sentence.', location: '摘要 · 第 1 句', doi: '10.1000/test', authors: [], journal: 'Journal', year: 2024 }]

test('extracts only explicit source citations', () => {
  assert.deepEqual(extractCitations('结论 [S1]，另一个结论 [S2]。'), ['S1', 'S2'])
  assert.deepEqual(extractCitations('普通引用 [1] 不算证据编号。'), [])
})

test('accepts paragraphs with known citations and references', () => {
  const article = '# 标题\n\n这是一个足够长的正文段落，所有事实都来自提供的论文证据。[S1]\n\n## 参考文献\n\n[S1] Author. Paper. Journal, 2024. 10.1000/test'
  const result = validateGeneratedArticle(article, evidence)
  assert.equal(result.valid, true)
  assert.equal(result.citationCount, 2)
})

test('rejects invented source identifiers', () => {
  const article = '# 标题\n\n这是一个足够长的正文段落，但模型捏造了不存在的来源编号。[S9]'
  assert.equal(validateGeneratedArticle(article, evidence).valid, false)
})

test('rejects substantive paragraphs without citations', () => {
  const article = '# 标题\n\n这是一个足够长的正文段落，但是没有任何可以核验的论文依据。'
  assert.equal(validateGeneratedArticle(article, evidence).valid, false)
})

test('rejects empty or incomplete evidence instead of calling a model', () => {
  assert.equal(sanitizeEvidenceInput([]), null)
  assert.equal(sanitizeEvidenceInput([{ id: 'S1', title: 'Paper' }]), null)
  assert.equal(sanitizeEvidenceInput(evidence)?.[0].location, '摘要 · 第 1 句')
})
