# 数据库设计

## 结论

赛博office 的数据库不建议第一天就上图数据库。MVP 使用 **SQLite 本地优先主库 + 文件磁盘存储 + FTS5 全文索引**；当需要多人协作、云端同步和团队权限时，再迁移到 **Postgres + pgvector**。

这样可以同时满足三个目标：

- 本地可用：没有服务器也能跑，适合桌面端和个人工作台。
- 结构清晰：项目、文件、流程、发票、付款、缺口都能用普通关系表表达。
- 可迁移：SQLite 表结构和 Postgres 表结构保持接近，后面升级不会推倒重来。

## 分层

```text
文件层       原始 word/excel/pdf/png/jpg，存在本地目录或对象存储
元数据层     SQLite/Postgres：文件、项目、供应商、客户、金额、状态
关系层       SQLite/Postgres：节点、边、线索、文件与业务对象的关系
全文层       SQLite FTS5 / Postgres tsvector：文件名、OCR文本、备注、线索
向量层       MVP 可空；云端阶段用 pgvector 存 chunk embedding
审计层       事件表：导入、解析、人工确认、工作流变更、导出
```

## MVP 用 SQLite

SQLite 主库建议放在：

```text
~/Library/Application Support/CyberOffice/cyber-office.sqlite
```

原始文件不进数据库，只存路径、hash、大小、MIME、解析状态。文件正文、OCR、Excel 行数据可以按需拆成 `document_chunks`，用于全文检索和后续向量化。

MVP 表：

- `files`：文件元数据。
- `projects`：项目主对象。
- `business_nodes`：订单、报价、合同、采购、供货、发票、付款、照片、缺口等节点。
- `graph_edges`：节点与节点之间的线索关系。
- `clues`：从文件或模型抽取出来的线索。
- `workflow_templates`：可导入导出的工作流模板。
- `workflow_instances`：项目或文件触发出来的工作流实例。
- `workflow_steps`：工作流步骤。
- `document_chunks`：文本块、OCR块、表格块。
- `document_fts`：FTS5 全文索引，保留 `file_id`、`chunk_id`、`node_id`、`clue_id` 反查入口。
- `events`：操作审计和可回放历史。
- `model_runs`：AI/规则引擎调用记录。

## 为什么不用图数据库做 MVP

这个产品看起来是图谱，但业务上更需要：

- 文件证据可追溯。
- 金额汇总要准确。
- 工作流状态要可编辑。
- 缺口和导出要稳定。
- 后续要能同步和权限控制。

这些更适合关系数据库。图谱可以由 `business_nodes + graph_edges` 表生成，不需要一开始引入 Neo4j 这类额外运维成本。

## 后续迁移到 Postgres

团队版或云端版迁移到 Postgres：

- SQLite `files/projects/business_nodes/graph_edges` 基本原样迁移。
- `document_fts` 换成 Postgres full-text search。
- `document_chunks.embedding` 换成 `vector(n)`，由 pgvector 做相似度搜索。
- 文件从本地路径迁移为对象存储 key，例如 S3/R2/MinIO。
- `events` 保留为增量同步和冲突解决依据。

## 查询场景

### 找一张发票往前倒推订单

1. `business_nodes` 找发票节点。
2. `graph_edges` 找同项目、同供应商、同金额附近的订单/采购/供货节点。
3. `workflow_steps` 找缺失前置项。
4. `document_fts` 找文件名、发票号、合同号、金额文本。

### 输入采购物品名称，链接所有出现过的项目

1. `document_fts` 搜索物品名。
2. `clues` 找类型为 `purchase_line` 的线索。
3. `graph_edges` 关联到项目节点。
4. 按项目金额或采购金额排序展示在沙盘。

### 框选项目计算收入成本利润

1. 选中的项目节点进入 `project_ids`。
2. `graph_edges` 找关联的订单、合同、发票、采购、供货、付款。
3. 按节点类型汇总收入、成本、已开票、已付款。
4. `workflow_steps` 统计缺合同、缺验收、缺付款凭证等缺口。

## 落地顺序

1. 先加 SQLite schema 和迁移脚本。
2. 后端 mock API 接入 SQLite repository。
3. 文件导入时写入 `files`、`business_nodes`、`clues`、`graph_edges`。
4. 工作流生成时写入 `workflow_instances` 和 `workflow_steps`。
5. 全文检索写入 `document_chunks` 和 `document_fts`。
6. 最后加向量化任务和 pgvector 迁移方案。
