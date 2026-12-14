# Evidence Paper Agent · 证据驱动的学术写作助手

> 先检索真实文献，把原文片段作为证据交给模型，再让它写 —— 每一句论断都能追到 DOI 和原文位置。

学术写作助手最常见的毛病是"编文献"。这个项目从架构上堵住它：模型拿不到文献原文就不许写，写出来的每一段都带证据编号，导出的文章末尾附原文引用片段。

## 工作流

```
研究问题
   │
   ├─ OpenAlex / CrossRef 检索（年份区间可调，默认 2016 至今）
   │        ↓
   │   摘要逆向索引还原 → 按查询词选摘句（selectExcerpt）
   │        ↓
   ├─ 逐条生成证据卡：作者 / 期刊 / 年份 / DOI / 原文位置 / 片段
   │        ↓
   ├─ 模型只基于证据卡写作（LLM_API_KEY 未配置时走本地模板兜底）
   │        ↓
   └─ 导出 Markdown：正文 + 证据附录
```

## 快速开始

```bash
npm install
cp .env.example .env      # 填入 LLM 配置（可选）
npm run dev               # 前端 5173 + 后端 3001
```

生产模式：

```bash
npm run build
npm start                 # 单端口 3000，同时托管 dist
```

## 环境变量

| 变量 | 说明 | 默认 |
|---|---|---|
| `LLM_API_KEY` | OpenAI 兼容接口的 key，不填则只用本地模板生成 | 空 |
| `LLM_BASE_URL` | 接口地址 | `https://api.openai.com/v1` |
| `LLM_MODEL` | 模型名 | `gpt-4o-mini` |
| `PORT` | 生产模式端口 | `3000` |

## 目录

```
server/
  index.js         Express 入口，/api/health /api/search /api/write
  scholarly.js     OpenAlex + CrossRef 检索、摘要还原、摘句选择
  validation.js    输入清洗与长度/年份校验
  llm.js           带证据约束的写作调用
  *.test.js        node:test 单测
src/
  App.jsx          主界面：写作 / 检索 / 关于三视图
  components/      EvidenceCard、ArticleView、ModelSettings、RecoveryCard
```

## 测试

```bash
npm test        # node --test server/*.test.js
```

覆盖摘要逆向索引还原、摘句命中、年份区间校验、证据输入清洗。

## 设计取舍

- **证据先于生成**：`/api/write` 只接受经 `sanitizeEvidenceInput` 清洗过的证据数组，模型无法凭空补文献。
- **单一职责的检索层**：`scholarly.js` 不做任何 LLM 调用，可单独当作 OpenAlex/CrossRef 的轻量客户端复用。
- **失败要可读**：上游不可用时返回 502 与 `sourceStatus`，前端展示可恢复提示而不是空白页。
- **零构建依赖的前端校验**：所有边界校验在服务端做一遍，前端只做体验层提示。

## License

MIT
