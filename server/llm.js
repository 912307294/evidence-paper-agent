import { validateGeneratedArticle } from './validation.js'

const MODE_NAMES = {
  review: '文献综述',
  argument: '研究论证',
  background: '研究背景',
  frontier: '研究现状与前沿',
}

function buildPrompt({ question, mode, language, length, evidence }) {
  const evidenceText = evidence.map((item) => [
    `[${item.id}] ${item.title}`,
    `作者：${item.authors.join(', ') || '未提供'}；期刊：${item.journal}；年份：${item.year || '未知'}；DOI：${item.doi}`,
    `原文位置：${item.location}`,
    `唯一可用证据片段："""${item.excerpt}"""`,
  ].join('\n')).join('\n\n')

  return {
    system: `你是一个严格受证据约束的学术写作 Agent。你只能使用用户提供的证据片段，禁止使用模型记忆、常识或外部知识补充事实。
硬性规则：
1. 每个正文段落都必须有至少一个形如 [S1] 的引用；引用只能使用给定编号，不得创造新编号。
2. 不得虚构论文的作者、年份、实验、方法、样本、数据或结论；证据未提到的内容不能写。
3. 不得把相关性写成因果，不得夸大片段中的结论。证据存在分歧时应如实区分。
4. 如果证据偏离主题或不足以回答核心问题，不要写正文，也不要罗列无关论文。只输出一行 INSUFFICIENT_EVIDENCE: 后接 JSON，格式严格为 {"summary":"80字内的缺口摘要","missing":["还缺少的证据类型","还缺少的证据类型"],"queries":["英文论文检索式1","英文论文检索式2"]}。summary 和 missing 使用中文；queries 必须是可检索的英文学术关键词组合，不得包含解释、DOI 或虚构文献。
5. 使用${language === 'zh' ? '中文学术语体' : '英文学术语体'}，写“${MODE_NAMES[mode] || '文献综述'}”，目标约 ${length} 字/词。
6. 输出 Markdown：一级标题、正文、最后“## 参考文献”。参考文献只列实际引用的资料，格式为 [S编号] 作者. 题名. 期刊, 年份. DOI。
7. 不要输出思考过程，不要声称完成了事实核查；引用编号必须逐字保留。`,
    user: `研究问题：${question}\n\n以下是本次写作允许使用的全部证据：\n\n${evidenceText}`,
  }
}

function safeBaseUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('模型接口地址无效，请输入完整的 OpenAI 兼容 API 地址。')
  }
  const blocked = /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url.hostname)
  if (url.protocol !== 'https:' || blocked) {
    throw new Error('模型接口仅允许公网 HTTPS 地址。')
  }
  return url.toString().replace(/\/$/, '')
}

export function parseInsufficientEvidence(raw) {
  const text = String(raw || '').trim()
  try {
    const parsed = JSON.parse(text.replace(/^```(?:json)?|```$/g, '').trim())
    const cleanList = (value, maxItems, maxLength) => Array.isArray(value)
      ? value.filter((item) => typeof item === 'string' && item.trim()).slice(0, maxItems).map((item) => item.trim().slice(0, maxLength))
      : []
    return {
      summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim().slice(0, 180) : '当前论文片段没有覆盖问题的核心部分。',
      missing: cleanList(parsed.missing, 4, 120),
      queries: cleanList(parsed.queries, 3, 240),
    }
  } catch {
    return { summary: text.slice(0, 180) || '当前论文片段没有覆盖问题的核心部分。', missing: [], queries: [] }
  }
}

export async function writeWithEvidence({ question, mode, language, length, evidence, apiKey, baseUrl, model }) {
  if (!evidence.length) {
    const error = new Error('未检索到可用论文依据，本次不会调用大模型作答。')
    error.code = 'NO_EVIDENCE'
    throw error
  }
  if (!apiKey) {
    const error = new Error('请先配置大模型 API Key。')
    error.code = 'MODEL_NOT_CONFIGURED'
    throw error
  }

  const root = safeBaseUrl(baseUrl)
  const endpoint = root.endsWith('/chat/completions') ? root : `${root}/chat/completions`
  const prompt = buildPrompt({ question, mode, language, length, evidence })
  let response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
        temperature: 0.2,
        max_tokens: Math.min(8000, Math.max(1600, Number(length) * 2)),
      }),
      signal: AbortSignal.timeout(90000),
    })
  } catch (cause) {
    const error = new Error(cause.name === 'TimeoutError' ? '大模型响应超时，请重试。' : '无法连接大模型接口，请检查接口地址与网络。')
    error.code = 'MODEL_NETWORK_ERROR'
    throw error
  }

  if (!response.ok) {
    let providerMessage = ''
    try {
      const body = await response.json()
      providerMessage = body.error?.message || body.message || ''
    } catch { /* Provider did not return JSON. */ }
    const error = new Error(`大模型请求失败（HTTP ${response.status}）${providerMessage ? `：${String(providerMessage).slice(0, 240)}` : '。'}`)
    error.code = response.status === 429 ? 'MODEL_QUOTA_ERROR' : 'MODEL_PROVIDER_ERROR'
    throw error
  }

  const data = await response.json()
  const markdown = data.choices?.[0]?.message?.content?.trim()
  if (!markdown) {
    const error = new Error('大模型没有返回可显示的内容。')
    error.code = 'EMPTY_MODEL_RESPONSE'
    throw error
  }
  if (markdown.startsWith('INSUFFICIENT_EVIDENCE:')) {
    return { status: 'insufficient', analysis: parseInsufficientEvidence(markdown.replace('INSUFFICIENT_EVIDENCE:', '').trim()) }
  }

  const validation = validateGeneratedArticle(markdown, evidence)
  if (!validation.valid) {
    const error = new Error(validation.reason)
    error.code = 'CITATION_VALIDATION_FAILED'
    throw error
  }
  return { status: 'complete', markdown, validation }
}
