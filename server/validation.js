export function extractCitations(text) {
  return [...text.matchAll(/\[(S\d+)\]/g)].map((match) => match[1])
}

export function validateGeneratedArticle(markdown, evidence) {
  const allowed = new Set(evidence.map((item) => item.id))
  const citations = extractCitations(markdown)
  const unknown = [...new Set(citations.filter((id) => !allowed.has(id)))]
  if (unknown.length) {
    return { valid: false, reason: `模型使用了不存在的文献编号：${unknown.join('、')}，内容已拦截。` }
  }
  if (!citations.length) {
    return { valid: false, reason: '模型没有给出可核验的文献编号，内容已拦截。' }
  }

  const body = markdown.split(/\n##\s*(?:参考文献|References)\b/i)[0]
  const paragraphs = body.split(/\n\s*\n/).filter((block) => {
    const text = block.trim()
    return text.length >= 35 && !text.startsWith('#') && !/^(?:---|\*\*\*)\s*$/.test(text)
  })
  const uncited = paragraphs.filter((paragraph) => extractCitations(paragraph).length === 0)
  if (uncited.length) {
    return { valid: false, reason: `有 ${uncited.length} 个正文段落缺少引用，内容已拦截。` }
  }

  return { valid: true, citationCount: citations.length, usedSources: [...new Set(citations)] }
}

export function sanitizeEvidenceInput(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > 12) return null
  const ids = new Set()
  const clean = []
  for (const item of input) {
    if (!item || !/^S\d{1,2}$/.test(item.id) || ids.has(item.id)) return null
    if (!item.title || !item.excerpt || !item.location || !item.doi) return null
    ids.add(item.id)
    clean.push({
      id: item.id,
      title: String(item.title).slice(0, 600),
      authors: Array.isArray(item.authors) ? item.authors.slice(0, 8).map((name) => String(name).slice(0, 160)) : [],
      year: Number(item.year) || null,
      journal: String(item.journal || '未知期刊').slice(0, 300),
      doi: String(item.doi).slice(0, 300),
      url: String(item.url || `https://doi.org/${item.doi}`).slice(0, 800),
      location: String(item.location).slice(0, 100),
      excerpt: String(item.excerpt).slice(0, 2200),
    })
  }
  return clean
}
