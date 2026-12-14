import { BookOpen, Check, ExternalLink, Quote } from 'lucide-react'

export default function EvidenceCard({ item, selected, onToggle, active, onActivate }) {
  const authors = item.authors.length ? item.authors.slice(0, 2).join(', ') : '作者信息未提供'
  return (
    <article id={`evidence-${item.id}`} className={`evidence-card ${active ? 'is-active' : ''} ${!selected ? 'is-muted' : ''}`}>
      <div className="evidence-card-top">
        <button className={`source-check ${selected ? 'checked' : ''}`} onClick={onToggle} aria-label={`${selected ? '移除' : '选用'} ${item.title}`}>
          {selected ? <Check size={13} strokeWidth={3} /> : <span>{item.id}</span>}
        </button>
        <button className="evidence-title" onClick={onActivate}>{item.title}</button>
      </div>
      <div className="paper-meta">
        <span>{item.year || '年份未知'}</span>
        <span>·</span>
        <span>{item.journal}</span>
      </div>
      <p className="paper-authors">{authors}{item.authors.length > 2 ? ' 等' : ''}</p>
      <div className="excerpt-box">
        <Quote size={14} />
        <p>{item.excerpt}</p>
      </div>
      <div className="evidence-location">
        <BookOpen size={13} />
        <span>{item.location}</span>
      </div>
      <div className="evidence-footer">
        <span className="source-tag">{item.source}</span>
        <span>{item.citationCount.toLocaleString()} 次被引</span>
        <a href={item.url} target="_blank" rel="noreferrer" title="打开 DOI 原文页面，按摘要句序定位">
          原文 <ExternalLink size={12} />
        </a>
      </div>
      <details className="abstract-details">
        <summary>查看完整摘要</summary>
        <p>{item.abstract}</p>
      </details>
    </article>
  )
}
