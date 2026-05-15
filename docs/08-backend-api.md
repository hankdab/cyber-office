# 后端 API 原型

## 定位

当前后端是本地优先的轻量 mock server，用来验证赛博office 的文件线索抽取、工作流生成、项目汇总和模型配置接口。

实现位置：

```text
server/
  package.json
  src/index.mjs
  src/mock-engine.mjs
  src/model-adapters.mjs
```

运行方式：

```bash
cd server
npm start
```

服务会自动读取项目根目录 `.env` 和 `server/.env` 中尚未存在的环境变量。

默认监听：

```text
http://127.0.0.1:5174
```

## 设计原则

- 本地优先：默认使用 mock / 规则引擎，不上传文件正文。
- JSON 优先：当前原型只接收 JSON，二进制文件上传后续再接入桌面端文件层。
- 可解释：每个抽取结果保留 `confidence`、`source`、`reviewRequired`。
- 人工确认：工作流生成和项目归属只产出草稿，不自动写入真实业务状态。
- 密钥不入库：API 不接收 `apiKey` 明文字段，只引用服务端环境变量名。
- 本机授权：模型配置修改和模型连通性测试必须带 `x-local-token`，真实模型调用也只会在 token 校验通过后发生。

## 接口清单

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 服务健康检查 |
| GET | `/api/models/providers` | 查看 DeepSeek / OpenAI / Ollama / mock 预设 |
| GET | `/api/models/config` | 查看当前模型配置，隐藏真实密钥 |
| PUT/PATCH | `/api/models/config` | 更新模型配置，需要本地 token |
| POST | `/api/models/test` | 测试模型适配器，需要本地 token |
| POST | `/api/clues/extract` | 文件线索抽取 |
| POST | `/api/workflows/generate` | 根据线索生成工作流草稿 |
| POST | `/api/projects/summary` | 生成项目汇总和风险清单 |

## 模型配置

### 查看 provider

```bash
curl http://127.0.0.1:5174/api/models/providers
```

响应示例：

```json
{
  "providers": [
    {
      "provider": "deepseek",
      "label": "DeepSeek",
      "kind": "openai-compatible",
      "baseUrl": "https://api.deepseek.com",
      "chatModel": "deepseek-chat",
      "apiKeyEnv": "DEEPSEEK_API_KEY"
    },
    {
      "provider": "ollama",
      "label": "Ollama",
      "kind": "ollama",
      "baseUrl": "http://127.0.0.1:11434"
    }
  ]
}
```

### 更新配置

先在 `.env` 里设置本机 token：

```bash
CYBER_OFFICE_LOCAL_TOKEN=change-me-local-token
```

```bash
curl -X PATCH http://127.0.0.1:5174/api/models/config \
  -H "content-type: application/json" \
  -H "x-local-token: change-me-local-token" \
  -d '{
    "provider": "deepseek",
    "routing": "cloud",
    "chatModel": "deepseek-chat",
    "allowModelCalls": false,
    "allowCloudUpload": false,
    "redaction": "metadata-only"
  }'
```

响应示例：

```json
{
  "config": {
    "provider": "deepseek",
    "routing": "cloud",
    "baseUrl": "https://api.deepseek.com",
    "chatModel": "deepseek-chat",
    "apiKeyEnv": "DEEPSEEK_API_KEY",
    "hasApiKey": false,
    "allowModelCalls": false,
    "allowCloudUpload": false,
    "redaction": "metadata-only",
    "maxContextChars": 8000
  }
}
```

说明：

- `apiKey` 明文会被拒绝。
- `apiKeyEnv` 和 `baseUrl` 只能来自服务端 provider 预设或服务端环境变量，不能被浏览器请求覆盖。
- DeepSeek 和 OpenAI 走 OpenAI-compatible adapter。
- Ollama 走本地 `/api/chat` adapter。
- `allowModelCalls=false` 时所有模型请求都是 dry-run。
- 云端 provider 需要同时满足本地 token 校验、`allowModelCalls=true`、`allowCloudUpload=true`、环境变量存在，才会真实发送请求。
- 不带 token 的线索抽取 / 工作流生成 / 项目汇总仍可走本地规则与 dry-run 模型结果，方便前端 demo 开发。

## 文件线索抽取

### 请求

```bash
curl -X POST http://127.0.0.1:5174/api/clues/extract \
  -H "content-type: application/json" \
  -d '{
    "file": {
      "name": "采购记录_5月_多项目_84400.xlsx",
      "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    },
    "rows": [
      ["项目", "物品名称", "供应商", "金额"],
      ["A项目", "灯箱亚克力", "供应商甲", 56000],
      ["B项目", "展架辅料", "供应商甲", 28400],
      ["", "公共物料", "供应商甲", 6800]
    ]
  }'
```

### 响应重点

```json
{
  "documentType": "purchase",
  "businessType": "cost-control",
  "summary": "识别为采购记录，候选项目：多项目，供应商：供应商甲，金额：¥91,200，采购明细：3条",
  "clues": [
    {
      "type": "purchase_line",
      "label": "A项目 / 灯箱亚克力 / 供应商甲 / ¥56,000",
      "confidence": 0.8,
      "source": "sheet-row-1"
    }
  ],
  "gaps": ["合同 / PO", "资金审批表", "验收确认", "采购明细项目归属确认"],
  "nextActions": ["多项目成本拆分", "供应商发票匹配", "缺失材料督办"],
  "graphDraft": {
    "nodes": [],
    "edges": []
  },
  "reviewRequired": true,
  "model": {
    "mode": "mock",
    "called": false
  }
}
```

前端接入建议：

- 文件投放后先用浏览器或桌面端解析出 `text` / `rows`。
- 调用 `/api/clues/extract` 获取 `clues`、`gaps`、`graphDraft`。
- 将 `graphDraft.nodes` 映射到当前 `GraphNode`，由用户确认后再固化。

## 工作流生成

### 请求

```bash
curl -X POST http://127.0.0.1:5174/api/workflows/generate \
  -H "content-type: application/json" \
  -d '{
    "extraction": {
      "sourceFile": { "name": "供应商甲_灯箱发票_58000.pdf" },
      "documentType": "invoice",
      "gaps": ["合同 / PO", "付款凭证"],
      "nextActions": ["项目利润汇总"]
    },
    "clues": [
      { "id": "clue-project", "type": "project", "value": "A项目" }
    ]
  }'
```

### 响应重点

```json
{
  "workflowId": "workflow-...",
  "name": "A项目工作流",
  "steps": [
    {
      "id": "wf-invoice",
      "title": "发票归档",
      "owner": "财务",
      "status": "done",
      "fileHint": "PDF发票 / 电子发票",
      "reason": "当前线索已命中该流程节点"
    }
  ],
  "missingCount": 5,
  "reviewRequired": true
}
```

前端接入建议：

- 现有工作流面板可直接消费 `steps`。
- `status` 保持当前枚举：`done`、`active`、`missing`、`next`。
- 用户编辑后再导出 JSON，后续服务端再做模板版本和实例快照。

## 项目汇总

### 请求

```bash
curl -X POST http://127.0.0.1:5174/api/projects/summary \
  -H "content-type: application/json" \
  -d '{
    "project": { "id": "project-a", "name": "A项目" },
    "nodes": [
      { "id": "project-a", "kind": "project", "title": "A项目", "amount": 246800 },
      { "id": "invoice-main", "kind": "invoice", "title": "A项目_发票_12800.pdf", "amount": 12800 }
    ],
    "edges": [{ "from": "project-a", "to": "invoice-main" }],
    "workflow": {
      "steps": [
        { "title": "付款凭证", "owner": "财务", "status": "missing", "fileHint": "付款回单 / 银行流水" }
      ]
    }
  }'
```

### 响应重点

```json
{
  "name": "A项目",
  "totals": {
    "revenue": 246800,
    "cost": 0,
    "invoices": 12800,
    "payments": 0,
    "profitEstimate": 246800,
    "paymentGap": 12800
  },
  "workflow": {
    "total": 1,
    "missing": 1
  },
  "risks": [
    {
      "level": "warn",
      "title": "流程材料未补齐"
    }
  ],
  "nextActions": ["按负责人督办缺失材料", "核对付款回单与银行流水"]
}
```

前端接入建议：

- 框选沙盘节点后，把 `nodes`、`edges`、当前工作流 `steps` 发给该接口。
- 返回结果可用于右侧分析面板、导出包预览和缺口督办。

## 后续接入路径

1. 前端新增 `src/api/backend.ts`，统一封装 `fetch` 和错误处理。
2. 文件投放流程先保持浏览器本地解析，再把 `rows/text/file metadata` 发到 `/api/clues/extract`。
3. 工作流面板的“生成”按钮切到 `/api/workflows/generate`，失败时回退现有本地生成函数。
4. DeepSeek / Local graph 顶部按钮读取 `/api/models/config`，展示 provider、dry-run、是否允许云端上传。
5. 框选分析和节点导出前调用 `/api/projects/summary`，把汇总结果写入导出包。
6. 后续桌面端化时，把 `server` 的接口层迁移到 Tauri command 或本地 sidecar，保留同一 JSON 契约。

## 剩余待补

- 二进制文件上传、OCR、PDF/Word 真实文本提取。
- SQLite 持久化、任务队列、文件 hash 和索引缓存。
- 工作流模板 schema 校验、版本迁移预演、导入冲突差异视图。
- 向量检索和大图谱增量更新。
- 模型调用的 token 统计、费用预算、脱敏策略和审计日志。
