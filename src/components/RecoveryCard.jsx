import { ArrowRight, CalendarRange, FileSearch, PencilLine, Search, ShieldCheck } from 'lucide-react'

export default function RecoveryCard({ analysis, empty = false, searchQuery, searching, canExpand, onQuery, onEdit, onExpandYears }) {
  const summary = empty
    ? '本轮没有找到带摘要、期刊信息和 DOI 的可用论文。可以调整检索词或扩大年份范围后再试。'
    : analysis?.summary || '检索到的论文片段没有覆盖问题的核心部分。'
  const missing = empty ? [] : analysis?.missing || []
  const queries = empty ? [] : analysis?.queries || []

  return (
    <section className="recovery-card" aria-live="polite">
      <div className="recovery-heading">
        <div className="recovery-icon"><FileSearch size={22} /></div>
        <div>
          <p className="eyebrow">EVIDENCE GAP / 可恢复的检索问题</p>
          <h2>{empty ? '这一轮没查到可靠依据' : '现有证据还撑不起这个问题'}</h2>
        </div>
        <span>未生成正文</span>
      </div>
      <p className="recovery-summary">{summary}</p>
      {searchQuery && <div className="actual-query"><Search size={13} /><span>本轮检索词</span><code>{searchQuery}</code></div>}

      {missing.length > 0 && (
        <div className="missing-evidence">
          <h3>还缺哪些证据</h3>
          <div>{missing.map((item, index) => <span key={`${item}-${index}`}><i>{index + 1}</i>{item}</span>)}</div>
        </div>
      )}

      {queries.length > 0 && (
        <div className="query-suggestions">
          <h3>换一组检索式，再查一次</h3>
          <p>以下仅用于寻找论文，不会作为答案内容。</p>
          {queries.map((query, index) => (
            <button key={query} onClick={() => onQuery(query)} disabled={searching}>
              <span>0{index + 1}</span><strong>{query}</strong><ArrowRight size={16} />
            </button>
          ))}
        </div>
      )}

      <div className="recovery-actions">
        <button onClick={onEdit}><PencilLine size={15} />手动修改检索词</button>
        {canExpand && <button onClick={onExpandYears} disabled={searching}><CalendarRange size={15} />扩大到近 30 年并重查</button>}
      </div>
      <footer><ShieldCheck size={14} /><span>宁可暂停，也不拿模型记忆补齐证据。</span>{queries.length > 0 && <span><Search size={12} />点击检索式即可重新检索</span>}</footer>
    </section>
  )
}
