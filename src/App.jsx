import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, Clipboard, Download,
  FileSearch, FileText, FlaskConical, Library, LoaderCircle, Menu, Quote,
  Search, Settings2, ShieldCheck, Sparkles, XCircle,
} from 'lucide-react'
import EvidenceCard from './components/EvidenceCard.jsx'
import ArticleView from './components/ArticleView.jsx'
import ModelSettings from './components/ModelSettings.jsx'
import AboutView from './components/AboutView.jsx'
import RecoveryCard from './components/RecoveryCard.jsx'

const CURRENT_YEAR = new Date().getFullYear()
const EXAMPLES = ['large language models in scientific discovery', 'urban green space and mental health', 'microplastics in marine ecosystems']

async function readResponse(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `请求失败（HTTP ${response.status}）`)
  return data
}

function buildExport(article, evidence) {
  const appendix = evidence.map((item) => [
    `### [${item.id}] ${item.title}`,
    `- 作者：${item.authors.join(', ') || '未提供'}`,
    `- 来源：${item.journal}，${item.year || '年份未知'}`,
    `- 原文位置：${item.location}`,
    `- DOI：https://doi.org/${item.doi}`,
    `- 原文片段：\n\n> ${item.excerpt}`,
  ].join('\n')).join('\n\n')
  return `${article}\n\n---\n\n## 证据附录（原文片段）\n\n${appendix}\n`
}

export default function App() {
  const [activeView, setActiveView] = useState('write')
  const [question, setQuestion] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [lastSearchQuery, setLastSearchQuery] = useState('')
  const [fromYear, setFromYear] = useState(2016)
  const [toYear, setToYear] = useState(CURRENT_YEAR)
  const [limit, setLimit] = useState(8)
  const [mode, setMode] = useState('review')
  const [length, setLength] = useState(1200)
  const [language, setLanguage] = useState('zh')
  const [status, setStatus] = useState('idle')
  const [evidence, setEvidence] = useState([])
  const [selected, setSelected] = useState(new Set())
  const [sourceStatus, setSourceStatus] = useState([])
  const [article, setArticle] = useState('')
  const [validation, setValidation] = useState(null)
  const [insufficient, setInsufficient] = useState(null)
  const [error, setError] = useState('')
  const [activeEvidence, setActiveEvidence] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [serverConfigured, setServerConfigured] = useState(false)
  const [modelConfig, setModelConfig] = useState({ baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' })
  const [copied, setCopied] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)

  useEffect(() => {
    fetch('/api/health').then(readResponse).then((data) => {
      setServerConfigured(data.serverModelConfigured)
      setModelConfig((current) => ({ ...current, baseUrl: data.defaultBaseUrl, model: data.defaultModel }))
    }).catch(() => {})
  }, [])

  const chosenEvidence = useMemo(() => evidence.filter((item) => selected.has(item.id)), [evidence, selected])
  const modelReady = serverConfigured || Boolean(modelConfig.apiKey)
  const searching = status === 'searching'
  const writing = status === 'writing'

  const search = async (override = {}) => {
    const nextQuery = override.query ?? (searchQuery.trim() || question.trim())
    const nextFromYear = override.fromYear ?? fromYear
    if (question.trim().length < 4 || searching) return
    setStatus('searching')
    setError('')
    setArticle('')
    setValidation(null)
    setInsufficient(null)
    setEvidence([])
    setSourceStatus([])
    setLastSearchQuery(nextQuery)
    setActiveView('write')
    try {
      const response = await fetch('/api/search', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: nextQuery, fromYear: nextFromYear, toYear, limit }),
      })
      const data = await readResponse(response)
      setEvidence(data.evidence)
      setSelected(new Set(data.evidence.map((item) => item.id)))
      setSourceStatus(data.sourceStatus)
      setStatus(data.evidence.length ? 'ready' : 'empty')
    } catch (cause) {
      setError(cause.message)
      setStatus('error')
    }
  }

  const generate = async () => {
    if (!chosenEvidence.length) {
      setError('没有勾选论文依据，本次不会调用大模型。')
      return
    }
    if (!modelReady) {
      setSettingsOpen(true)
      return
    }
    setWritingState()
    try {
      const response = await fetch('/api/write', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.trim(), evidence: chosenEvidence, mode, length, language,
          apiKey: modelConfig.apiKey || undefined, baseUrl: modelConfig.baseUrl, model: modelConfig.model,
        }),
      })
      const data = await readResponse(response)
      if (data.status === 'insufficient') {
        setInsufficient(data.analysis || { summary: '当前论文片段没有覆盖问题的核心部分。', missing: [], queries: [] })
        setStatus('insufficient')
      } else {
        setArticle(data.markdown)
        setValidation(data.validation)
        setStatus('done')
      }
    } catch (cause) {
      setError(cause.message)
      setStatus('ready')
    }
  }

  const setWritingState = () => {
    setStatus('writing')
    setError('')
    setInsufficient(null)
    setArticle('')
    setValidation(null)
    setActiveView('write')
  }

  const toggleEvidence = (id) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const showCitation = (id) => {
    setActiveEvidence(id)
    window.setTimeout(() => document.getElementById(`evidence-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }

  const copyArticle = async () => {
    try {
      await navigator.clipboard.writeText(buildExport(article, chosenEvidence))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { setError('复制失败，请使用下载 Markdown。') }
  }

  const downloadArticle = () => {
    const blob = new Blob([buildExport(article, chosenEvidence)], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `循证写作-${new Date().toISOString().slice(0, 10)}.md`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const switchView = (view) => {
    setActiveView(view)
    setMobileNav(false)
  }

  const retryWithQuery = (query) => {
    setSearchQuery(query)
    search({ query })
  }

  const expandYearRange = () => {
    const expandedFromYear = CURRENT_YEAR - 30
    setFromYear(expandedFromYear)
    search({ fromYear: expandedFromYear })
  }

  const editSearchQuery = () => {
    document.getElementById('research-query-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => document.getElementById('search-query-input')?.focus(), 250)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => switchView('write')} aria-label="返回写作台">
          <span className="brand-mark"><Quote size={19} fill="currentColor" /></span>
          <span><strong>原证</strong><small>EVIDENCE WRITER</small></span>
        </button>
        <nav className={mobileNav ? 'nav-open' : ''}>
          <button className={activeView === 'write' ? 'active' : ''} onClick={() => switchView('write')}><FileText size={16} />写作台</button>
          <button className={activeView === 'evidence' ? 'active' : ''} onClick={() => switchView('evidence')}><Library size={16} />证据库<span className="nav-count">{evidence.length}</span></button>
          <button className={activeView === 'about' ? 'active' : ''} onClick={() => switchView('about')}><ShieldCheck size={16} />守稿原则</button>
        </nav>
        <div className="topbar-actions">
          <button className="model-button" onClick={() => setSettingsOpen(true)}>
            <span className={`status-dot ${modelReady ? 'online' : ''}`} />
            <span>{modelReady ? '模型已就绪' : '配置大模型'}</span><Settings2 size={15} />
          </button>
          <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="打开导航"><Menu size={21} /></button>
        </div>
      </header>

      <main className={`page-layout ${activeView !== 'write' ? 'single-view' : ''}`}>
        <div className="workspace">
          {activeView === 'about' ? <AboutView /> : activeView === 'evidence' ? (
            <section className="library-view">
              <p className="eyebrow">SOURCE LIBRARY</p>
              <h1>本次检索的证据库</h1>
              <p className="view-description">共 {evidence.length} 篇论文，已选择 {chosenEvidence.length} 篇。片段均来自学术索引中的论文摘要。</p>
              {evidence.length ? <div className="library-grid">{evidence.map((item) => <EvidenceCard key={item.id} item={item} selected={selected.has(item.id)} onToggle={() => toggleEvidence(item.id)} active={activeEvidence === item.id} onActivate={() => setActiveEvidence(item.id)} />)}</div> : (
                <div className="large-empty"><Library size={34} /><h2>证据库还是空的</h2><p>回到写作台输入研究问题，先检索真实论文。</p><button className="primary-button" onClick={() => switchView('write')}>去检索 <ArrowRight size={16} /></button></div>
              )}
            </section>
          ) : (
            <>
              <section className="hero">
                <div><p className="eyebrow">RESEARCH, WITH RECEIPTS.</p><h1>写下观点之前，<br />先找到它的<span>出处。</span></h1></div>
                <p>一个受论文证据约束的写作 Agent。<br />可检索、可定位、可核对；<br /><strong>没有依据，就不作答。</strong></p>
              </section>

              <section className="query-card" id="research-query-card">
                <div className="query-label"><FlaskConical size={17} /><span>你的研究问题</span><small>Ctrl + Enter 检索</small></div>
                <textarea value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') search() }} placeholder="例如：大语言模型在科学发现流程中有哪些已验证的应用与局限？" maxLength={800} />
                <div className="search-query-input">
                  <label htmlFor="search-query-input">检索词<span>可选 · 推荐英文术语</span></label>
                  <div><Search size={14} /><input id="search-query-input" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') search() }} placeholder="留空则直接使用研究问题" maxLength={300} />{searchQuery && <button onClick={() => setSearchQuery('')} aria-label="清空检索词">清空</button>}</div>
                </div>
                {!question && <div className="examples">{EXAMPLES.map((example) => <button key={example} onClick={() => { setQuestion(example); setSearchQuery('') }}>{example}<ArrowRight size={12} /></button>)}</div>}
                <div className="query-options">
                  <label>发表年份<select value={fromYear} onChange={(event) => setFromYear(Number(event.target.value))}>{Array.from({ length: 31 }, (_, index) => CURRENT_YEAR - 30 + index).reverse().map((year) => <option key={year}>{year}</option>)}</select><span>至</span><select value={toYear} onChange={(event) => setToYear(Number(event.target.value))}>{Array.from({ length: 31 }, (_, index) => CURRENT_YEAR - 30 + index).reverse().map((year) => <option key={year}>{year}</option>)}</select><ChevronDown size={13} /></label>
                  <label>论文数量<select value={limit} onChange={(event) => setLimit(Number(event.target.value))}><option value={4}>4 篇</option><option value={8}>8 篇</option><option value={12}>12 篇</option></select><ChevronDown size={13} /></label>
                  <button className="primary-button search-button" onClick={() => search()} disabled={question.trim().length < 4 || searching}>
                    {searching ? <LoaderCircle className="spin" size={17} /> : <Search size={17} />}{searching ? '正在检索论文…' : '检索论文证据'}{!searching && <ArrowRight size={16} />}
                  </button>
                </div>
              </section>

              <div className="process-strip">
                <div className={evidence.length ? 'complete' : searching ? 'current' : ''}><span>{evidence.length ? <Check size={14} /> : '1'}</span><p><strong>检索真实论文</strong><small>OpenAlex + Crossref</small></p></div>
                <i />
                <div className={article ? 'complete' : evidence.length ? 'current' : ''}><span>{article ? <Check size={14} /> : '2'}</span><p><strong>人工选择证据</strong><small>只使用勾选片段</small></p></div>
                <i />
                <div className={article ? 'complete' : writing ? 'current' : ''}><span>{article ? <Check size={14} /> : '3'}</span><p><strong>生成并校验引用</strong><small>无依据直接拒答</small></p></div>
              </div>

              {error && <div className="alert error-alert"><XCircle size={18} /><div><strong>这一步没有完成</strong><p>{error}</p></div><button onClick={() => setError('')}>关闭</button></div>}
              {(status === 'empty' || status === 'insufficient') && <RecoveryCard empty={status === 'empty'} analysis={insufficient} searchQuery={lastSearchQuery} searching={searching} canExpand={fromYear > CURRENT_YEAR - 30} onQuery={retryWithQuery} onEdit={editSearchQuery} onExpandYears={expandYearRange} />}

              {evidence.length > 0 && !['done', 'insufficient'].includes(status) && (
                <section className="compose-card">
                  <div className="compose-heading"><div><p className="eyebrow">EVIDENCE LOCKED</p><h2>证据已就位，接下来怎么写？</h2></div><span>{chosenEvidence.length} / {evidence.length} 篇已选</span></div>
                  <div className="compose-options">
                    <label>写作类型<select value={mode} onChange={(event) => setMode(event.target.value)}><option value="review">文献综述</option><option value="argument">研究论证</option><option value="background">研究背景</option><option value="frontier">研究现状与前沿</option></select><ChevronDown size={14} /></label>
                    <label>目标篇幅<select value={length} onChange={(event) => setLength(Number(event.target.value))}><option value={800}>约 800 字</option><option value={1200}>约 1200 字</option><option value={2000}>约 2000 字</option></select><ChevronDown size={14} /></label>
                    <label>写作语言<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="zh">中文</option><option value="en">English</option></select><ChevronDown size={14} /></label>
                  </div>
                  <button className="primary-button generate-button" onClick={generate} disabled={writing || !chosenEvidence.length}>{writing ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />}{writing ? '正在基于证据写作并校验…' : modelReady ? '基于所选证据开始写作' : '配置模型并开始写作'}<ArrowRight size={17} /></button>
                  <p className="compose-footnote"><ShieldCheck size={13} /> 模型只能读取勾选的原文片段，不能调用记忆补充事实。</p>
                </section>
              )}

              {status === 'done' && article && (
                <section className="result-card">
                  <div className="result-toolbar"><div className="verified-label"><CheckCircle2 size={17} /><span>引用完整性已校验<small>{validation?.citationCount} 处引用 · {validation?.usedSources.length} 篇文献</small></span></div><div><button onClick={copyArticle}>{copied ? <Check size={15} /> : <Clipboard size={15} />}{copied ? '已复制' : '复制'}</button><button onClick={downloadArticle}><Download size={15} />导出 Markdown</button></div></div>
                  <ArticleView markdown={article} onCitation={showCitation} />
                  <footer className="result-note"><ShieldCheck size={15} /><span>导出文件包含原文片段与定位附录。引用结构校验不替代人工阅读全文与学术判断。</span></footer>
                </section>
              )}
            </>
          )}
        </div>

        {activeView === 'write' && <aside className="evidence-panel">
          <div className="evidence-panel-heading"><div><BookOpen size={18} /><h2>证据库</h2><span>{evidence.length}</span></div>{evidence.length > 0 && <small>已选 {chosenEvidence.length}</small>}</div>
          {searching ? <div className="evidence-loading">{[1, 2, 3].map((item) => <div key={item}><i /><i /><i /></div>)}<p>正在查找带摘要与 DOI 的期刊论文…</p></div> : evidence.length ? <>
            <div className="evidence-list">{evidence.map((item) => <EvidenceCard key={item.id} item={item} selected={selected.has(item.id)} onToggle={() => toggleEvidence(item.id)} active={activeEvidence === item.id} onActivate={() => setActiveEvidence(item.id)} />)}</div>
            <div className="source-status">{sourceStatus.map((source) => <span key={source.name} className={source.ok ? '' : 'failed'}><i />{source.name} {source.ok ? `${source.count} 条` : '不可用'}</span>)}</div>
          </> : <div className="evidence-empty"><div className="empty-illustration"><FileSearch size={29} /><span>?</span></div><h3>证据会在这里排队</h3><p>每篇论文都会附上原文片段、摘要句序和 DOI，不用一句“据研究表明”糊弄你。</p><div className="evidence-rule"><ShieldCheck size={15} /><span>无证据，不生成</span></div></div>}
        </aside>}
      </main>

      {settingsOpen && <ModelSettings config={modelConfig} serverConfigured={serverConfigured} onClose={() => setSettingsOpen(false)} onSave={(config) => { setModelConfig(config); setSettingsOpen(false); setError('') }} />}
    </div>
  )
}
