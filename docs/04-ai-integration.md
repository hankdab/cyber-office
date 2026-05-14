# AI 接入设计

## 目标

AI 在赛博office 中是辅助整理、抽取、关联和分析的能力层。

它不应该替用户做不可撤回的业务决定，而应该输出：

- 建议
- 置信度
- 理由
- 来源片段
- 待确认项

## Provider 抽象

系统需要一个统一的 AI Provider 接口。

```text
AIProvider
  -> chat()
  -> extractStructuredData()
  -> classifyDocument()
  -> suggestLinks()
  -> suggestWorkflowGaps()
  -> embed()
```

Provider 类型：

- DeepSeek
- OpenAI
- Qwen
- Claude
- Gemini
- Ollama
- LM Studio
- vLLM
- 自定义 OpenAI-compatible API

## 云端与本地

### 云端模式

适合：

- 更强模型能力
- 复杂合同、供货单、采购记录分析
- 多轮业务问答
- 高质量结构化抽取

风险：

- 敏感文件可能出本机。
- 成本受 token 用量影响。
- 网络和服务稳定性依赖外部供应商。

### 本地模式

适合：

- 敏感文件
- 离线环境
- 成本可控
- 初步分类、摘要、问答

风险：

- 模型能力取决于本机硬件和模型。
- 对复杂表格、合同、票据的稳定性可能不如云端大模型。

## 配置项

用户应能在设置里配置：

- 模型模式：云端 / 本地 / 混合
- Provider
- API Key
- Base URL
- Chat Model
- Embedding Model
- 是否允许上传文件正文到云端
- 是否仅上传脱敏文本
- 最大上下文长度
- 费用预算或用量提醒
- 自动分析开关
- 高风险操作是否必须人工确认

## DeepSeek 接入

DeepSeek 官方 API 文档当前提供 OpenAI-compatible 的调用方式，规划中可以把它作为标准 Provider 之一。

配置示例：

```text
provider: deepseek
base_url: https://api.deepseek.com
api_key: 用户填写
model: 用户选择
```

实现上不要把 DeepSeek 写死到业务逻辑里，而是作为 OpenAI-compatible Provider 的一个预设。

## Ollama / LM Studio 接入

本地模型建议也走 OpenAI-compatible 或适配器模式。

配置示例：

```text
provider: ollama
base_url: http://localhost:11434
model: 用户本地模型
```

如果某个本地服务的接口和 OpenAI 不完全一致，则在 Provider adapter 中做转换。

## AI 任务类型

### 文档分类

输入：

- 文件名
- 文本片段
- 表格摘要
- OCR 文本

输出：

- 文件类型
- 业务类型
- 置信度
- 理由

### 字段抽取

抽取字段：

- 客户
- 供应商
- 项目
- 金额
- 日期
- 税率
- 发票号
- 付款状态
- 经办人
- 明细行

输出必须是 JSON，并带来源片段。

### 项目拆分建议

针对供货单明细行输出：

- 建议项目
- 建议成本科目
- 建议分摊方式
- 置信度
- 待确认原因

### 流程缺口建议

输入：

- 当前业务对象
- 已有证据
- 工作流模板
- 规则结果

输出：

- 缺失前置流程
- 后置流程
- 风险提示
- 推荐补齐文件

## 人工确认机制

以下操作必须经过人工确认：

- 创建新项目
- 合并项目
- 拆分采购明细
- 将成本归属到项目
- 标记流程完成
- 忽略缺失项
- 上传敏感文件内容到云端

## 可解释性

每个 AI 建议都应该能展开查看：

- 为什么这么判断
- 来自哪个文件
- 来自哪几行文本或表格
- 匹配了哪个规则
- 置信度是多少
- 是否被用户修改过

