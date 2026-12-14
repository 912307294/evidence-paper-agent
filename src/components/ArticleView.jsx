import { Fragment } from 'react'

function InlineText({ text, onCitation }) {
  return text.split(/(\[S\d+\])/g).map((part, index) => {
    const match = part.match(/^\[(S\d+)\]$/)
    if (!match) return <Fragment key={index}>{part}</Fragment>
    return (
      <button className="inline-citation" key={index} onClick={() => onCitation(match[1])} title={`查看 ${match[1]} 的原文片段`}>
        {match[1]}
      </button>
    )
  })
}

export default function ArticleView({ markdown, onCitation }) {
  const blocks = markdown.split(/\n\s*\n/).filter(Boolean)
  return (
    <div className="article-content">
      {blocks.map((rawBlock, index) => {
        const block = rawBlock.trim()
        if (block.startsWith('# ')) return <h1 key={index}>{block.slice(2)}</h1>
        if (block.startsWith('## ')) return <h2 key={index}>{block.slice(3)}</h2>
        if (block.startsWith('### ')) return <h3 key={index}>{block.slice(4)}</h3>
        if (block.split('\n').every((line) => /^\s*[-*]\s+/.test(line))) {
          return <ul key={index}>{block.split('\n').map((line, itemIndex) => <li key={itemIndex}><InlineText text={line.replace(/^\s*[-*]\s+/, '')} onCitation={onCitation} /></li>)}</ul>
        }
        return (
          <div key={index} className="article-paragraph">
            {block.split('\n').map((line, lineIndex) => (
              <p key={lineIndex}><InlineText text={line} onCitation={onCitation} /></p>
            ))}
          </div>
        )
      })}
    </div>
  )
}
