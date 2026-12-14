import { KeyRound, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'

export default function ModelSettings({ config, serverConfigured, onSave, onClose }) {
  const [form, setForm] = useState(config)
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = (event) => {
    event.preventDefault()
    onSave(form)
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="关闭"><X size={19} /></button>
        <div className="settings-icon"><KeyRound size={22} /></div>
        <p className="eyebrow">MODEL CONNECTION</p>
        <h2 id="settings-title">接入你的大模型</h2>
        <p className="settings-intro">支持 OpenAI 兼容的 Chat Completions 接口。检索与证据约束由本应用执行，模型只收到你勾选的论文片段。</p>
        {serverConfigured && <div className="server-model-note"><ShieldCheck size={16} /> 发布方已配置模型，可直接使用，无需填写密钥。</div>}
        <form onSubmit={submit}>
          <label>API 基础地址
            <input value={form.baseUrl} onChange={(event) => update('baseUrl', event.target.value)} placeholder="https://api.openai.com/v1" required />
          </label>
          <label>模型名称
            <input value={form.model} onChange={(event) => update('model', event.target.value)} placeholder="gpt-4o-mini" required />
          </label>
          <label>API Key {serverConfigured && <span>（可选）</span>}
            <input type="password" autoComplete="off" value={form.apiKey} onChange={(event) => update('apiKey', event.target.value)} placeholder={serverConfigured ? '留空则使用发布方配置' : 'sk-…'} required={!serverConfigured} />
          </label>
          <div className="privacy-note"><ShieldCheck size={15} /><span>密钥仅随当次请求经 HTTPS 转发，不写入数据库、日志或浏览器存储；刷新页面即清除。</span></div>
          <button className="primary-button full-width" type="submit">保存本次配置</button>
        </form>
      </section>
    </div>
  )
}
