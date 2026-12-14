import { ArrowUpRight, BookMarked, Braces, ScanSearch, ShieldCheck } from 'lucide-react'

export default function AboutView() {
  return (
    <div className="about-view">
      <p className="eyebrow">THE EVIDENCE CONTRACT</p>
      <h1>模型可以组织语言，<br />但不能制造依据。</h1>
      <p className="about-lead">原证把文献检索、证据选择和语言生成分成三个可见步骤。每一次写作都必须能回到真实论文，而不是回到模型的“印象”。</p>
      <div className="principle-grid">
        <section><ScanSearch size={22} /><span>01 / 检索</span><h3>只找可核验的论文</h3><p>并行查询 OpenAlex 与 Crossref，筛选期刊论文、摘要和 DOI。数据源不可用时明确报错，不把故障伪装成“没有研究”。</p></section>
        <section><BookMarked size={22} /><span>02 / 定位</span><h3>片段与位置一起保存</h3><p>每条证据展示论文名、期刊、作者、原文片段、摘要句序和 DOI 入口。可展开完整摘要核对上下文。</p></section>
        <section><Braces size={22} /><span>03 / 生成</span><h3>模型只能读选中证据</h3><p>未勾选的论文不会进入提示词。没有证据、模型自称证据不足，或引用编号无法核验时，应用不输出成品。</p></section>
        <section><ShieldCheck size={22} /><span>04 / 校验</span><h3>段落级引用检查</h3><p>程序检查未知文献编号和缺失引用的正文段落。校验通过表示引用结构完整，不等于替代人工判断研究质量。</p></section>
      </div>
      <div className="scope-note">
        <h3>当前证据边界</h3>
        <p>本版使用出版方登记并开放给学术索引的<strong>摘要</strong>作为写作证据，不声称完成全文审读。涉及具体实验细节、数据表格或方法复现时，请通过 DOI 阅读论文全文后再引用。</p>
        <div><a href="https://openalex.org/" target="_blank" rel="noreferrer">OpenAlex <ArrowUpRight size={13} /></a><a href="https://www.crossref.org/" target="_blank" rel="noreferrer">Crossref <ArrowUpRight size={13} /></a></div>
      </div>
    </div>
  )
}
