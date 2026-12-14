import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { searchLiterature } from './scholarly.js'
import { sanitizeEvidenceInput } from './validation.js'
import { writeWithEvidence } from './llm.js'

const app = express()
const devMode = process.argv.includes('--dev')
const port = Number(process.env.PORT) || (devMode ? 3001 : 3000)
const host = devMode ? '127.0.0.1' : '0.0.0.0'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(__dirname, '../dist')

app.disable('x-powered-by')
app.use(express.json({ limit: '100kb' }))

app.get('/api/health', (_request, response) => {
  response.json({
    ok: true,
    serverModelConfigured: Boolean(process.env.LLM_API_KEY),
    defaultBaseUrl: process.env.LLM_BASE_URL || 'https://api.openai.com/v1',
    defaultModel: process.env.LLM_MODEL || 'gpt-4o-mini',
  })
})

app.post('/api/search', async (request, response) => {
  const query = String(request.body.query || '').trim()
  const fromYear = Number(request.body.fromYear) || 2016
  const toYear = Number(request.body.toYear) || new Date().getFullYear()
  const limit = Math.min(12, Math.max(4, Number(request.body.limit) || 8))
  if (query.length < 4 || query.length > 800) {
    return response.status(400).json({ error: '研究问题长度应为 4–800 个字符。' })
  }
  if (fromYear < 1900 || toYear > new Date().getFullYear() + 1 || fromYear > toYear) {
    return response.status(400).json({ error: '请检查论文发表年份范围。' })
  }
  try {
    const result = await searchLiterature({ query, fromYear, toYear, limit })
    return response.json(result)
  } catch (error) {
    return response.status(error.code === 'SOURCES_UNAVAILABLE' ? 502 : 500).json({
      error: error.message || '检索失败，请稍后重试。',
      sourceStatus: error.sourceStatus,
    })
  }
})

app.post('/api/write', async (request, response) => {
  const question = String(request.body.question || '').trim()
  const evidence = sanitizeEvidenceInput(request.body.evidence)
  if (question.length < 4 || question.length > 800) {
    return response.status(400).json({ error: '研究问题无效，请重新输入。' })
  }
  if (!evidence) {
    return response.status(422).json({ error: '没有可用的论文证据，本次不会调用大模型作答。', code: 'NO_EVIDENCE' })
  }

  const apiKey = request.body.apiKey || process.env.LLM_API_KEY
  const baseUrl = request.body.baseUrl || process.env.LLM_BASE_URL || 'https://api.openai.com/v1'
  const model = String(request.body.model || process.env.LLM_MODEL || 'gpt-4o-mini').slice(0, 160)
  try {
    const result = await writeWithEvidence({
      question,
      mode: request.body.mode || 'review',
      language: request.body.language || 'zh',
      length: Number(request.body.length) || 1200,
      evidence,
      apiKey,
      baseUrl,
      model,
    })
    return response.json(result)
  } catch (error) {
    const clientCodes = ['NO_EVIDENCE', 'MODEL_NOT_CONFIGURED', 'CITATION_VALIDATION_FAILED']
    const status = clientCodes.includes(error.code) ? 422 : 502
    return response.status(status).json({ error: error.message, code: error.code })
  }
})

app.use('/api', (_request, response) => response.status(404).json({ error: '接口不存在。' }))

if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get('*splat', (_request, response) => response.sendFile(path.join(dist, 'index.html')))
}

app.use((error, _request, response, _next) => {
  if (error instanceof SyntaxError) return response.status(400).json({ error: '请求格式无效。' })
  console.error(error.message)
  return response.status(500).json({ error: '服务暂时不可用。' })
})

app.listen(port, host, () => {
  console.log(`Evidence Paper Agent listening on http://${host}:${port}`)
})
