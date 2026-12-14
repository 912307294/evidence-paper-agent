const OPENALEX_URL = 'https://api.openalex.org/works'
const CROSSREF_URL = 'https://api.crossref.org/works'

export function stripMarkup(value = '') {
  return value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export function reconstructAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return ''
  const words = []
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue
    for (const position of positions) words[position] = word
  }
  return words.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}

function splitSentences(text) {
  const matches = text.match(/[^.!?。！？]+[.!?。！？]+(?:["'”’])?|[^.!?。！？]+$/g)
  return (matches || [text]).map((sentence) => sentence.trim()).filter(Boolean)
}

function queryTerms(query) {
  const latin = query.toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) || []
  const chinese = query.match(/[\u4e00-\u9fff]{2,}/g) || []
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', '研究', '分析', '探讨', '基于', '论文', '写作', '什么', '如何', '影响'])
  return [...new Set([...latin, ...chinese])].filter((term) => !stop.has(term))
}

export function selectExcerpt(abstract, query) {
  const sentences = splitSentences(abstract)
  if (!sentences.length) return { excerpt: '', location: '' }
  if (sentences.length <= 3) {
    return {
      excerpt: sentences.join(' '),
      location: sentences.length === 1 ? '摘要 · 第 1 句' : `摘要 · 第 1–${sentences.length} 句`,
    }
  }

  const terms = queryTerms(query)
  let bestIndex = 0
  let bestScore = -1
  sentences.forEach((sentence, index) => {
    const lower = sentence.toLowerCase()
    const score = terms.reduce((total, term) => total + (lower.includes(term.toLowerCase()) ? 1 : 0), 0)
    if (score > bestScore) {
      bestScore = score
      bestIndex = index
    }
  })

  let start = Math.max(0, bestIndex - 1)
  let end = Math.min(sentences.length - 1, bestIndex + 1)
  let excerpt = sentences.slice(start, end + 1).join(' ')
  if (excerpt.length > 1800) {
    start = bestIndex
    end = bestIndex
    excerpt = sentences[bestIndex].slice(0, 1800)
  }
  const location = start === end ? `摘要 · 第 ${start + 1} 句` : `摘要 · 第 ${start + 1}–${end + 1} 句`
  return { excerpt, location }
}

async function fetchJson(url, timeout = 24000) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'EvidencePaperAgent/1.0' },
    signal: AbortSignal.timeout(timeout),
  })
  if (!response.ok) {
    const error = new Error(`学术数据源返回 HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return response.json()
}

async function searchOpenAlex(query, fromYear, toYear, limit, apiKey) {
  const params = new URLSearchParams({
    search: query,
    filter: `type:article|review,has_abstract:true,from_publication_date:${fromYear}-01-01,to_publication_date:${toYear}-12-31`,
    'per-page': String(Math.min(limit * 2, 20)),
    select: 'id,doi,display_name,publication_year,cited_by_count,abstract_inverted_index,primary_location,best_oa_location,authorships',
  })
  if (apiKey) params.set('api_key', apiKey)
  const data = await fetchJson(`${OPENALEX_URL}?${params}`)
  return (data.results || []).map((work) => {
    const source = work.primary_location?.source
    const abstract = reconstructAbstract(work.abstract_inverted_index)
    if (!abstract || !work.display_name || source?.type !== 'journal') return null
    const { excerpt, location } = selectExcerpt(abstract, query)
    const doi = work.doi?.replace(/^https?:\/\/doi\.org\//i, '') || ''
    return {
      source: 'OpenAlex',
      title: stripMarkup(work.display_name),
      authors: (work.authorships || []).slice(0, 6).map((entry) => entry.author?.display_name).filter(Boolean),
      year: work.publication_year,
      journal: source.display_name || '未知期刊',
      doi,
      url: work.doi || work.primary_location?.landing_page_url || work.id,
      citationCount: work.cited_by_count || 0,
      openAccess: Boolean(work.best_oa_location),
      abstract,
      excerpt,
      location,
    }
  }).filter((item) => item && item.excerpt && item.doi)
}

async function searchCrossref(query, fromYear, toYear, limit) {
  const params = new URLSearchParams({
    'query.bibliographic': query,
    filter: `type:journal-article,has-abstract:true,from-pub-date:${fromYear}-01-01,until-pub-date:${toYear}-12-31`,
    rows: String(Math.min(limit * 2, 20)),
    select: 'DOI,title,abstract,container-title,published,issued,author,URL,is-referenced-by-count,publisher',
  })
  const data = await fetchJson(`${CROSSREF_URL}?${params}`)
  return (data.message?.items || []).map((work) => {
    const abstract = stripMarkup(work.abstract)
    const title = stripMarkup(work.title?.[0])
    if (!abstract || !title || !work.DOI) return null
    const { excerpt, location } = selectExcerpt(abstract, query)
    return {
      source: 'Crossref',
      title,
      authors: (work.author || []).slice(0, 6).map((author) => [author.given, author.family].filter(Boolean).join(' ')).filter(Boolean),
      year: work.published?.['date-parts']?.[0]?.[0] || work.issued?.['date-parts']?.[0]?.[0],
      journal: stripMarkup(work['container-title']?.[0]) || '未知期刊',
      doi: work.DOI,
      url: `https://doi.org/${work.DOI}`,
      citationCount: work['is-referenced-by-count'] || 0,
      openAccess: false,
      abstract,
      excerpt,
      location,
    }
  }).filter((item) => item && item.excerpt)
}

function deduplicate(items) {
  const seen = new Set()
  return items.filter((item) => {
    const key = item.doi?.toLowerCase() || item.title.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function searchLiterature({ query, fromYear, toYear, limit = 8 }) {
  const settled = await Promise.allSettled([
    searchOpenAlex(query, fromYear, toYear, limit, process.env.OPENALEX_API_KEY),
    searchCrossref(query, fromYear, toYear, limit),
  ])

  const sourceStatus = ['OpenAlex', 'Crossref'].map((name, index) => ({
    name,
    ok: settled[index].status === 'fulfilled',
    count: settled[index].status === 'fulfilled' ? settled[index].value.length : 0,
    error: settled[index].status === 'rejected' ? settled[index].reason.message : null,
  }))

  if (settled.every((result) => result.status === 'rejected')) {
    const error = new Error('两个学术数据源暂时都无法访问，请稍后重试。')
    error.code = 'SOURCES_UNAVAILABLE'
    error.sourceStatus = sourceStatus
    throw error
  }

  const openAlex = settled[0].status === 'fulfilled' ? settled[0].value : []
  const crossref = settled[1].status === 'fulfilled' ? settled[1].value : []
  const interleaved = []
  for (let index = 0; index < Math.max(openAlex.length, crossref.length); index += 1) {
    if (openAlex[index]) interleaved.push(openAlex[index])
    if (crossref[index]) interleaved.push(crossref[index])
  }

  const evidence = deduplicate(interleaved).slice(0, limit).map((item, index) => ({
    ...item,
    id: `S${index + 1}`,
  }))
  return { evidence, sourceStatus, retrievedAt: new Date().toISOString() }
}
