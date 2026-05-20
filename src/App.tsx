import {
  Bot,
  BrainCircuit,
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  ClipboardList,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Layers3,
  MessageSquareText,
  Mic,
  MicOff,
  Network,
  PackageCheck,
  Radar,
  ReceiptText,
  Search,
  SendHorizontal,
  Split,
  Sparkles,
  Upload,
  WandSparkles,
  WalletCards,
  Wrench,
} from "lucide-react";
import {
  PointerEvent,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties } from "react";

type NodeKind =
  | "project"
  | "invoice"
  | "supplier"
  | "payment"
  | "delivery"
  | "cloud"
  | "order"
  | "purchase"
  | "quote"
  | "contract"
  | "approval"
  | "photo"
  | "activity"
  | "client"
  | "bill"
  | "repair"
  | "task"
  | "missing"
  | "split";

type StatusTone = "ok" | "warn" | "muted";

type GraphNode = {
  id: string;
  kind: NodeKind;
  title: string;
  subtitle?: string;
  amount?: number;
  status?: string;
  statusTone?: StatusTone;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Edge = {
  from: string;
  to: string;
  active?: boolean;
};

type IndexScope = "project" | "month" | "supplier" | "missing";

type CloudSeed = {
  label: string;
  amount: number;
  status: string;
  tone?: StatusTone;
};

type CloudDataset = {
  title: string;
  subtitle: string;
  trigger: string;
  items: CloudSeed[];
};

type DragState = {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  nodeX: number;
  nodeY: number;
};

type IntakeDockPosition = {
  x: number;
  y: number;
};

type IntakeDockDragState = {
  pointerId: number;
  startX: number;
  startY: number;
  dockX: number;
  dockY: number;
  width: number;
  height: number;
};

type SelectionDragState = {
  pointerId: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
};

type SelectionBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type PendingNodeMove = {
  id: string;
  x: number;
  y: number;
};

type SelectionSummary = {
  count: number;
  projectCount: number;
  fileCount: number;
  projectAmount: number;
  incomeAmount: number;
  costAmount: number;
  profitAmount: number;
  gapCount: number;
};

const BUBBLE_COLLISION_GAP = 18;
const BUBBLE_COLLISION_PASSES = 3;
const BUBBLE_MAX_PUSH = 40;

type ContextMenuState = {
  x: number;
  y: number;
  nodeId: string;
} | null;

type IntakeKind =
  | "order"
  | "purchase"
  | "delivery"
  | "invoice"
  | "quote"
  | "contract"
  | "approval"
  | "photo"
  | "activity";

type IntakePreset = {
  kind: IntakeKind;
  label: string;
  fileName: string;
};

type IntakeResult = {
  title: string;
  source: string;
  mode?: string;
  summary: string;
  clues: string[];
  gaps: string[];
  next: string[];
  nodes: GraphNode[];
  edges: Edge[];
  selectedId: string;
};

type SpreadsheetCell = string | number | boolean | Date | null;
type SpreadsheetRow = SpreadsheetCell[];

type PurchaseLine = {
  project: string;
  item: string;
  supplier: string;
  amount: number;
};

type LayerLabel = "沙盘" | "任务" | "项目" | "甲方" | "账单" | "收入" | "成本" | "发票" | "缺口" | "索引云";
type TopTool = "model" | "agent" | "graph" | null;
type AIModelMode = "local" | "cloud";
type AIModelFilePolicy = "local-first" | "metadata-only" | "manual-review";
type AgentInputMode = "text" | "voice";
type AgentMessageRole = "user" | "agent";
type AgentConfidence = "高" | "中" | "低";

type AIModelConfig = {
  mode: AIModelMode;
  endpoint: string;
  model: string;
  apiKey: string;
  filePolicy: AIModelFilePolicy;
};

type AgentMessage = {
  id: string;
  role: AgentMessageRole;
  text: string;
};

type AgentPlan = {
  intent: string;
  target: string;
  action: string;
  next: string[];
  confidence: AgentConfidence;
};

type WorkflowStatus = "done" | "active" | "missing" | "next";

type WorkflowStep = {
  id: string;
  title: string;
  owner: string;
  status: WorkflowStatus;
  fileHint: string;
};

type ProjectSummary = {
  id: string;
  title: string;
  subtitle: string;
  amount?: number;
  relatedCount: number;
  invoiceAmount: number;
  costAmount: number;
  profitAmount: number;
  gapCount: number;
  nextAction: string;
};

type KanbanStatus = "todo" | "doing" | "waiting" | "done";
type TaskPriority = "high" | "medium" | "low";
type BusinessType = "采购" | "维修";

type ClientUnit = {
  id: string;
  name: string;
  shortName: string;
  contact: string;
  businessTypes: BusinessType[];
  projectIds: string[];
};

type ClientPresetDraft = Omit<ClientUnit, "id">;

type BillRecord = {
  id: string;
  title: string;
  unitId: string;
  projectId: string;
  nodeId: string;
  businessType: BusinessType;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: "待开票" | "待回款" | "部分回款" | "已结清" | "待确认";
};

type WorkTask = {
  id: string;
  title: string;
  status: KanbanStatus;
  priority: TaskPriority;
  due: string;
  projectId: string;
  unitId: string;
  billId: string;
  source: string;
  amountImpact: number;
};

type UnitBillSummary = {
  unit: ClientUnit;
  bills: BillRecord[];
  taskCount: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
};

type SpeechRecognitionAlternativeLike = {
  transcript: string;
};

type SpeechRecognitionResultLike = {
  [index: number]: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
};

type SpeechRecognitionResultListLike = {
  [index: number]: SpeechRecognitionResultLike;
  length: number;
};

type SpeechRecognitionEventLike = {
  results: SpeechRecognitionResultListLike;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  }
}

const money = new Intl.NumberFormat("zh-CN");

const AI_MODEL_DEFAULT_CONFIG: AIModelConfig = {
  mode: "local",
  endpoint: "http://127.0.0.1:11434",
  model: "deepseek-r1:7b",
  apiKey: "",
  filePolicy: "local-first",
};

const AGENT_DEFAULT_MESSAGES: AgentMessage[] = [
  {
    id: "agent-ready",
    role: "agent",
    text: "我可以按文字或语音指令调度搜索、索引云、工作流和项目汇总。",
  },
];

const AGENT_DEFAULT_PLAN: AgentPlan = {
  intent: "等待指令",
  target: "当前沙盘",
  action: "输入文字或切换语音",
  next: ["找文件", "索引同类", "倒推审批", "汇总利润"],
  confidence: "中",
};

const AI_MODEL_STORAGE_KEY = "cyber-office.ai-model.v1";
const AGENT_MEMORY_STORAGE_KEY = "cyber-office.agent-memory.v1";

const INITIAL_NODES: GraphNode[] = [
  {
    id: "project-a",
    kind: "project",
    title: "A项目",
    subtitle: "宣传物料",
    amount: 246800,
    x: 148,
    y: 258,
    width: 158,
    height: 76,
  },
  {
    id: "project-b",
    kind: "project",
    title: "B项目",
    subtitle: "展陈执行",
    amount: 96400,
    x: 156,
    y: 418,
    width: 132,
    height: 70,
  },
  {
    id: "supplier-a",
    kind: "supplier",
    title: "供应商甲",
    subtitle: "供货 · 亚克力 / 展架",
    x: 460,
    y: 108,
    width: 150,
    height: 66,
  },
  {
    id: "invoice-main",
    kind: "invoice",
    title: "A项目_发票_12800.pdf",
    subtitle: "线索：A项目 / 供应商甲",
    amount: 12800,
    status: "缺付款",
    statusTone: "warn",
    x: 474,
    y: 304,
    width: 224,
    height: 76,
  },
  {
    id: "payment-a",
    kind: "payment",
    title: "供应商付款凭证",
    subtitle: "我方付款候选",
    amount: 8000,
    status: "候选",
    statusTone: "warn",
    x: 688,
    y: 206,
    width: 138,
    height: 66,
  },
  {
    id: "delivery-a",
    kind: "delivery",
    title: "供货单",
    subtitle: "4条明细",
    status: "已验收",
    statusTone: "ok",
    x: 678,
    y: 436,
    width: 140,
    height: 66,
  },
  {
    id: "client-xinghe",
    kind: "client",
    title: "甲方单位·星河商业",
    subtitle: "采购 / 维修往来",
    status: "甲方",
    statusTone: "ok",
    x: 748,
    y: 96,
    width: 168,
    height: 68,
  },
  {
    id: "client-beichen",
    kind: "client",
    title: "甲方单位·北辰物业",
    subtitle: "采购服务应收",
    status: "甲方",
    statusTone: "ok",
    x: 580,
    y: 520,
    width: 164,
    height: 66,
  },
  {
    id: "bill-a-procure",
    kind: "bill",
    title: "A项目采购服务账单",
    subtitle: "星河商业 · 甲方应收",
    amount: 246800,
    status: "待开票",
    statusTone: "warn",
    x: 764,
    y: 304,
    width: 164,
    height: 68,
  },
  {
    id: "bill-b-repair",
    kind: "repair",
    title: "B项目维修账单",
    subtitle: "星河商业 · 维修",
    amount: 18600,
    status: "待确认",
    statusTone: "warn",
    x: 732,
    y: 512,
    width: 160,
    height: 66,
  },
  {
    id: "bill-a-client-invoice",
    kind: "bill",
    title: "A项目我方开票",
    subtitle: "北辰物业 · 甲方应收",
    amount: 12800,
    status: "待回款",
    statusTone: "warn",
    x: 608,
    y: 600,
    width: 156,
    height: 64,
  },
  {
    id: "payment-client-a",
    kind: "payment",
    title: "甲方回款凭证",
    subtitle: "北辰物业 · 部分回款",
    amount: 8000,
    status: "部分回款",
    statusTone: "ok",
    x: 794,
    y: 612,
    width: 148,
    height: 62,
  },
  {
    id: "task-contract-a",
    kind: "task",
    title: "任务：补党委审批",
    subtitle: "资金审批后置",
    status: "进行中",
    statusTone: "muted",
    x: 314,
    y: 552,
    width: 168,
    height: 64,
  },
];

function isCompactViewport() {
  return typeof window !== "undefined" && window.innerWidth < 640;
}

function initialNodesForViewport() {
  if (!isCompactViewport()) return INITIAL_NODES;

  const compactLayout: Record<string, Pick<GraphNode, "x" | "y" | "width" | "height">> = {
    "project-a": { x: 36, y: 278, width: 116, height: 62 },
    "project-b": { x: 42, y: 500, width: 96, height: 58 },
    "supplier-a": { x: 178, y: 248, width: 112, height: 58 },
    "invoice-main": { x: 116, y: 380, width: 164, height: 66 },
    "payment-a": { x: 204, y: 316, width: 104, height: 58 },
    "delivery-a": { x: 188, y: 532, width: 104, height: 58 },
    "client-xinghe": { x: 186, y: 116, width: 132, height: 60 },
    "client-beichen": { x: 48, y: 688, width: 122, height: 58 },
    "bill-a-procure": { x: 198, y: 620, width: 126, height: 60 },
    "bill-b-repair": { x: 48, y: 604, width: 122, height: 58 },
    "bill-a-client-invoice": { x: 190, y: 690, width: 126, height: 58 },
    "payment-client-a": { x: 46, y: 758, width: 120, height: 58 },
    "task-contract-a": { x: 48, y: 666, width: 132, height: 58 },
  };

  return INITIAL_NODES.map((node) => ({
    ...node,
    ...compactLayout[node.id],
  }));
}

function initialIntakeDockPosition(): IntakeDockPosition {
  return isCompactViewport() ? { x: 10, y: 10 } : { x: 20, y: 16 };
}

const BASE_EDGES: Edge[] = [
  { from: "project-a", to: "invoice-main" },
  { from: "supplier-a", to: "invoice-main" },
  { from: "invoice-main", to: "payment-a" },
  { from: "invoice-main", to: "delivery-a" },
  { from: "project-b", to: "delivery-a" },
  { from: "client-xinghe", to: "project-a" },
  { from: "client-xinghe", to: "project-b" },
  { from: "client-beichen", to: "project-a" },
  { from: "project-a", to: "bill-a-procure" },
  { from: "project-b", to: "bill-b-repair" },
  { from: "bill-a-procure", to: "invoice-main" },
  { from: "project-a", to: "bill-a-client-invoice" },
  { from: "client-beichen", to: "bill-a-client-invoice" },
  { from: "bill-a-client-invoice", to: "payment-client-a" },
  { from: "task-contract-a", to: "project-a" },
  { from: "task-contract-a", to: "bill-a-procure" },
];

const DATASETS: Record<IndexScope, CloudDataset> = {
  project: {
    title: "同项目发票",
    subtitle: "A项目相关发票按金额展开，缺口只作为角标。",
    trigger: "A项目发票",
    items: [
      { label: "A项目 首付款", amount: 68000, status: "已回款", tone: "ok" },
      { label: "A项目 制作费", amount: 46000, status: "缺付款", tone: "warn" },
      { label: "A项目 物料票", amount: 22800, status: "缺验收", tone: "warn" },
      { label: "A项目 本票", amount: 12800, status: "缺付款", tone: "warn" },
      { label: "A项目 运费票", amount: 6200, status: "已核销", tone: "ok" },
    ],
  },
  month: {
    title: "本月发票",
    subtitle: "2026年5月发票按金额展开，风险不影响大小。",
    trigger: "2026年5月",
    items: [
      { label: "D项目 设计票", amount: 152000, status: "未回款", tone: "warn" },
      { label: "B项目 展陈票", amount: 96400, status: "未回款", tone: "warn" },
      { label: "C项目 服务票", amount: 34000, status: "已入账", tone: "ok" },
      { label: "A项目 物料票", amount: 22800, status: "缺验收", tone: "warn" },
      { label: "A项目 本票", amount: 12800, status: "缺付款", tone: "warn" },
      { label: "公共采购票", amount: 7800, status: "待分摊", tone: "muted" },
    ],
  },
  supplier: {
    title: "同供应商发票",
    subtitle: "供应商甲相关发票按金额大小形成索引云。",
    trigger: "供应商甲",
    items: [
      { label: "供应商甲 灯箱", amount: 58000, status: "待付款", tone: "warn" },
      { label: "供应商甲 4月", amount: 38400, status: "已核销", tone: "ok" },
      { label: "供应商甲 展架", amount: 24600, status: "缺验收", tone: "warn" },
      { label: "供应商甲 5月", amount: 12800, status: "缺付款", tone: "warn" },
      { label: "供应商甲 运费", amount: 4200, status: "已核销", tone: "ok" },
    ],
  },
  missing: {
    title: "缺付款凭证发票",
    subtitle: "缺付款凭证发票仍然只按金额决定大小。",
    trigger: "缺付款",
    items: [
      { label: "D项目 大额票", amount: 152000, status: "缺付款", tone: "warn" },
      { label: "B项目 展陈票", amount: 96400, status: "缺付款", tone: "warn" },
      { label: "供应商甲 灯箱", amount: 58000, status: "缺付款", tone: "warn" },
      { label: "A项目 制作费", amount: 46000, status: "缺付款", tone: "warn" },
      { label: "A项目 本票", amount: 12800, status: "缺付款", tone: "warn" },
    ],
  },
};

const KANBAN_COLUMNS: Array<{ status: KanbanStatus; title: string; hint: string }> = [
  { status: "todo", title: "待办", hint: "今天要处理的线索" },
  { status: "doing", title: "进行中", hint: "正在补文件 / 对接" },
  { status: "waiting", title: "等甲方", hint: "等待确认或回款" },
  { status: "done", title: "已完成", hint: "已闭环归档" },
];

const CLIENT_UNITS: ClientUnit[] = [
  {
    id: "unit-xinghe",
    name: "星河商业管理有限公司",
    shortName: "星河商业",
    contact: "王经理",
    businessTypes: ["采购", "维修"],
    projectIds: ["project-a", "project-b"],
  },
  {
    id: "unit-beichen",
    name: "北辰物业服务中心",
    shortName: "北辰物业",
    contact: "刘主管",
    businessTypes: ["维修"],
    projectIds: ["project-b"],
  },
];

const CLIENT_PRESETS: ClientUnit[] = [
  {
    id: "unit-wenlv",
    name: "文旅集团项目建设部",
    shortName: "文旅集团",
    contact: "陈主任",
    businessTypes: ["采购"],
    projectIds: ["project-a"],
  },
  {
    id: "unit-chengtou",
    name: "城投资产管理中心",
    shortName: "城投资产",
    contact: "赵经理",
    businessTypes: ["维修"],
    projectIds: ["project-b"],
  },
  {
    id: "unit-school",
    name: "实验学校总务处",
    shortName: "实验学校",
    contact: "周老师",
    businessTypes: ["采购", "维修"],
    projectIds: ["project-a", "project-b"],
  },
];

const BILL_RECORDS: BillRecord[] = [
  {
    id: "bill-a-procure",
    title: "A项目采购服务账单",
    unitId: "unit-xinghe",
    projectId: "project-a",
    nodeId: "bill-a-procure",
    businessType: "采购",
    amount: 246800,
    paidAmount: 128000,
    dueDate: "2026-05-28",
    status: "部分回款",
  },
  {
    id: "bill-b-repair",
    title: "B项目维修账单",
    unitId: "unit-xinghe",
    projectId: "project-b",
    nodeId: "bill-b-repair",
    businessType: "维修",
    amount: 18600,
    paidAmount: 0,
    dueDate: "2026-05-30",
    status: "待确认",
  },
  {
    id: "bill-a-invoice",
    title: "A项目我方开票账单",
    unitId: "unit-beichen",
    projectId: "project-a",
    nodeId: "bill-a-client-invoice",
    businessType: "采购",
    amount: 12800,
    paidAmount: 8000,
    dueDate: "2026-05-24",
    status: "待回款",
  },
];

const INITIAL_TASKS: WorkTask[] = [
  {
    id: "task-contract-a",
    title: "补齐上级党委审批记录",
    status: "doing",
    priority: "high",
    due: "今日",
    projectId: "project-a",
    unitId: "unit-xinghe",
    billId: "bill-a-procure",
    source: "资金审批前置",
    amountImpact: 246800,
  },
  {
    id: "task-invoice-a",
    title: "核对供应商发票与付款凭证",
    status: "todo",
    priority: "medium",
    due: "5月24日",
    projectId: "project-a",
    unitId: "unit-beichen",
    billId: "bill-a-invoice",
    source: "供应商成本链",
    amountImpact: 12800,
  },
  {
    id: "task-repair-b",
    title: "催甲方签收销货清单",
    status: "waiting",
    priority: "high",
    due: "5月30日",
    projectId: "project-b",
    unitId: "unit-xinghe",
    billId: "bill-b-repair",
    source: "甲方交付后置",
    amountImpact: 18600,
  },
  {
    id: "task-split-purchase",
    title: "把采购记录拆到对应项目",
    status: "todo",
    priority: "medium",
    due: "本周",
    projectId: "project-a",
    unitId: "unit-xinghe",
    billId: "bill-a-procure",
    source: "采购成本拆分",
    amountImpact: 56000,
  },
  {
    id: "task-archive-photo",
    title: "归档交付照片与销货清单",
    status: "done",
    priority: "low",
    due: "已完成",
    projectId: "project-b",
    unitId: "unit-xinghe",
    billId: "bill-b-repair",
    source: "项目照片",
    amountImpact: 0,
  },
];

const layers: Array<{ label: LayerLabel; icon: typeof Network }> = [
  { label: "沙盘", icon: Network },
  { label: "任务", icon: ClipboardList },
  { label: "项目", icon: BriefcaseBusiness },
  { label: "甲方", icon: Building2 },
  { label: "账单", icon: WalletCards },
  { label: "收入", icon: CircleDollarSign },
  { label: "成本", icon: Layers3 },
  { label: "发票", icon: FileText },
  { label: "缺口", icon: Radar },
  { label: "索引云", icon: Sparkles },
];

const INTAKE_PRESETS: IntakePreset[] = [
  { kind: "quote", label: "报价单", fileName: "A项目_报价单_246800.docx" },
  { kind: "contract", label: "合同", fileName: "A项目_客户合同_PO_246800.pdf" },
  { kind: "order", label: "订单", fileName: "客户订单_A项目_246800.docx" },
  { kind: "purchase", label: "采购记录", fileName: "采购记录_5月_多项目_84400.xlsx" },
  { kind: "approval", label: "资金审批", fileName: "A项目_资金审批表_58000.xlsx" },
  { kind: "delivery", label: "供货单", fileName: "供应商甲_供货单_多项目_84400.pdf" },
  { kind: "activity", label: "送货/活动", fileName: "A项目_送货活动执行单_61200.pdf" },
  { kind: "photo", label: "项目照片", fileName: "A项目_现场照片_验收前.jpg" },
  { kind: "invoice", label: "发票", fileName: "供应商甲_灯箱发票_58000.pdf" },
];

const DEMO_PURCHASE_ROWS: SpreadsheetRow[] = [
  ["项目", "物品名称", "供应商", "金额"],
  ["A项目", "灯箱亚克力", "供应商甲", 56000],
  ["B项目", "展架辅料", "供应商甲", 28400],
  ["C项目", "运输安装", "供应商乙", 12000],
  [null, "公共物料", "供应商甲", 6800],
];

const WORKFLOW_STATUSES: WorkflowStatus[] = ["done", "active", "missing", "next"];

const DEFAULT_WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: "wf-client-order",
    title: "甲方需求订单",
    owner: "业务",
    status: "done",
    fileHint: "甲方需求单、订单、客户邮件或微信确认",
  },
  {
    id: "wf-fund-approval",
    title: "资金审批表",
    owner: "经办",
    status: "active",
    fileHint: "资金审批表、预算说明、采购申请",
  },
  {
    id: "wf-party-approval",
    title: "上级党委审批",
    owner: "党委 / 上级",
    status: "missing",
    fileHint: "党委审批意见、会议纪要、审批流截图",
  },
  {
    id: "wf-purchase",
    title: "采购",
    owner: "采购",
    status: "next",
    fileHint: "采购记录、询价记录、供应商确认",
  },
  {
    id: "wf-supplier-invoice",
    title: "供应商开发票",
    owner: "供应商",
    status: "next",
    fileHint: "供应商发票、税票、开票信息",
  },
  {
    id: "wf-supplier-payment",
    title: "支付供应商",
    owner: "财务",
    status: "next",
    fileHint: "付款申请、付款回单、银行流水",
  },
  {
    id: "wf-pickup",
    title: "提货",
    owner: "采购 / 项目",
    status: "next",
    fileHint: "提货单、供货单、物流单、入库记录",
  },
  {
    id: "wf-client-delivery",
    title: "给甲方交付",
    owner: "项目",
    status: "next",
    fileHint: "送货单、交付单、现场照片、执行单",
  },
  {
    id: "wf-sales-list",
    title: "甲方签收销货清单",
    owner: "甲方",
    status: "missing",
    fileHint: "销货清单、签收单、验收确认",
  },
  {
    id: "wf-our-invoice",
    title: "我方开发票",
    owner: "财务",
    status: "next",
    fileHint: "我方向甲方开具的发票",
  },
  {
    id: "wf-client-payment",
    title: "甲方支付",
    owner: "甲方 / 财务",
    status: "next",
    fileHint: "甲方付款凭证、银行流水、回款记录",
  },
  {
    id: "wf-profit",
    title: "项目利润汇总",
    owner: "财务",
    status: "next",
    fileHint: "成本 / 收入 / 利润汇总",
  },
];

function formatAmount(amount?: number) {
  if (amount == null) return "";
  return `¥${money.format(amount)}`;
}

function inferAmount(fileName: string, fallback: number) {
  const matches = fileName.match(/\d{4,}/g);
  if (!matches?.length) return fallback;
  const parsed = Number(matches[matches.length - 1]);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function inferIntakeKind(fileName: string): IntakeKind {
  const normalized = fileName.toLowerCase();
  if (normalized.includes("报价") || normalized.includes("quote")) return "quote";
  if (normalized.includes("合同") || normalized.includes("po") || normalized.includes("contract")) {
    return "contract";
  }
  if (normalized.includes("订单") || normalized.includes("order")) return "order";
  if (normalized.includes("审批") || normalized.includes("资金") || normalized.includes("approval")) {
    return "approval";
  }
  if (normalized.includes("采购") || normalized.includes("purchase")) return "purchase";
  if (
    normalized.includes("照片") ||
    normalized.includes("现场") ||
    normalized.includes("photo") ||
    normalized.includes("image")
  ) {
    return "photo";
  }
  if (normalized.includes("活动") || normalized.includes("执行") || normalized.includes("event")) {
    return "activity";
  }
  if (normalized.includes("供货") || normalized.includes("送货") || normalized.includes("delivery")) {
    return "delivery";
  }
  return "invoice";
}

function cellText(cell: SpreadsheetCell) {
  if (cell == null) return "";
  if (cell instanceof Date) return cell.toLocaleDateString("zh-CN");
  return String(cell).trim();
}

function cellNumber(cell: SpreadsheetCell) {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : 0;
  const value = cellText(cell).replace(/[¥￥,\s]/g, "");
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function findColumn(headers: string[], keywords: string[]) {
  return headers.findIndex((header) =>
    keywords.some((keyword) => header.toLowerCase().includes(keyword.toLowerCase())),
  );
}

function inferProjectFromText(text: string) {
  return text.match(/[A-ZＡ-Ｚ]项目|[\u4e00-\u9fa5]{1,8}项目/u)?.[0] ?? "未分项目";
}

let workflowSeed = 0;

function workflowId(prefix = "wf") {
  workflowSeed += 1;
  return `${prefix}-${Date.now().toString(36)}-${workflowSeed}`;
}

function cloneWorkflowSteps(steps = DEFAULT_WORKFLOW_STEPS) {
  return steps.map((step) => ({ ...step }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWorkflowStatus(value: unknown): value is WorkflowStatus {
  return typeof value === "string" && WORKFLOW_STATUSES.includes(value as WorkflowStatus);
}

function statusLabel(status: WorkflowStatus) {
  const labels: Record<WorkflowStatus, string> = {
    done: "已归档",
    active: "进行中",
    missing: "待补齐",
    next: "后置",
  };
  return labels[status];
}

function normalizeWorkflowSteps(payload: unknown): WorkflowStep[] {
  const rawSteps = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.steps)
      ? payload.steps
      : [];

  return rawSteps
    .map((item): WorkflowStep | null => {
      if (!isRecord(item)) return null;
      const title = typeof item.title === "string" ? item.title.trim() : "";
      if (!title) return null;
      return {
        id:
          typeof item.id === "string" && item.id.trim()
            ? item.id.trim()
            : workflowId("wf-import"),
        title,
        owner:
          typeof item.owner === "string" && item.owner.trim()
            ? item.owner.trim()
            : "未分配",
        status: isWorkflowStatus(item.status) ? item.status : "next",
        fileHint:
          typeof item.fileHint === "string" && item.fileHint.trim()
            ? item.fileHint.trim()
            : "待补充文件",
      };
    })
    .filter((step): step is WorkflowStep => Boolean(step));
}

function addGeneratedWorkflowStep(
  steps: WorkflowStep[],
  title: string,
  status: WorkflowStatus,
  owner: string,
  fileHint: string,
) {
  const normalized = title.replace(/\s/g, "");
  const exists = steps.some((step) => {
    const stepTitle = step.title.replace(/\s/g, "");
    return stepTitle.includes(normalized) || normalized.includes(stepTitle);
  });
  if (exists) return;
  steps.push({
    id: workflowId("wf-gen"),
    title,
    owner,
    status,
    fileHint,
  });
}

function buildDefaultBusinessWorkflow() {
  return cloneWorkflowSteps(DEFAULT_WORKFLOW_STEPS);
}

function buildWorkflowFromContext(intakeResult: IntakeResult | null, selectedNode: GraphNode) {
  const steps = cloneWorkflowSteps();
  const markByKind: Partial<Record<NodeKind, string[]>> = {
    quote: ["报价单"],
    contract: ["合同"],
    order: ["客户订单"],
    purchase: ["采购记录"],
    approval: ["资金审批表"],
    delivery: ["供货", "送货"],
    activity: ["供货", "送货"],
    photo: ["项目照片"],
    invoice: ["发票归档"],
    payment: ["支付供应商", "甲方支付"],
  };
  const matches = markByKind[selectedNode.kind] ?? [];

  const generated: WorkflowStep[] = steps.map((step): WorkflowStep => {
    if (matches.some((match) => step.title.includes(match))) {
      const status: WorkflowStatus = selectedNode.kind === "payment" ? "active" : "done";
      return { ...step, status };
    }
    return step;
  });

  if (intakeResult) {
    generated.unshift({
      id: workflowId("wf-source"),
      title: `线索文件：${intakeResult.source}`,
      owner: "自动抽取",
      status: "active",
      fileHint: intakeResult.mode ?? "上传文件",
    });
    intakeResult.gaps.forEach((gap) => {
      addGeneratedWorkflowStep(generated, gap, "missing", "待分配", "由线索倒推");
    });
    intakeResult.next.forEach((next) => {
      addGeneratedWorkflowStep(generated, next, "next", "系统建议", "后置流程");
    });
  } else {
    addGeneratedWorkflowStep(
      generated,
      `${kindLabel(selectedNode.kind)}：${selectedNode.title}`,
      "active",
      "当前节点",
      selectedNode.subtitle || formatAmount(selectedNode.amount) || "沙盘节点",
    );
  }

  if (selectedNode.kind === "invoice" && selectedNode.title.includes("供应商")) {
    generated.forEach((step) => {
      if (["供应商开发票", "支付供应商"].some((title) => step.title.includes(title))) {
        step.status = step.title.includes("供应商开发票") ? "done" : "active";
      }
    });
  }

  if (selectedNode.kind === "bill" || selectedNode.kind === "repair") {
    generated.forEach((step) => {
      if (["甲方签收销货清单", "我方开发票", "甲方支付"].some((title) => step.title.includes(title))) {
        step.status = selectedNode.title.includes("开票")
          ? step.title.includes("我方开发票")
            ? "done"
            : step.title.includes("甲方支付")
              ? "active"
              : "done"
          : step.title.includes("甲方签收")
            ? "active"
            : "next";
      }
    });
  }

  return generated;
}

function parsePurchaseRows(rows: SpreadsheetRow[], fileName: string): PurchaseLine[] {
  const headerIndex = rows.findIndex((row) => row.some((cell) => cellText(cell)));
  if (headerIndex < 0) return [];

  const headers = rows[headerIndex].map((cell) => cellText(cell));
  const projectCol = findColumn(headers, ["项目", "project"]);
  const itemCol = findColumn(headers, ["物品", "品名", "名称", "材料", "item", "material"]);
  const supplierCol = findColumn(headers, ["供应商", "supplier", "vendor"]);
  const amountCol = findColumn(headers, ["金额", "合计", "小计", "总价", "amount", "total"]);

  return rows
    .slice(headerIndex + 1)
    .map((row) => {
      const rowText = row.map((cell) => cellText(cell)).filter(Boolean).join(" / ");
      const amount = amountCol >= 0 ? cellNumber(row[amountCol]) : 0;
      const project = projectCol >= 0 ? cellText(row[projectCol]) : inferProjectFromText(rowText);
      const item = itemCol >= 0 ? cellText(row[itemCol]) : rowText.split(" / ")[0] ?? "采购明细";
      const supplier = supplierCol >= 0 ? cellText(row[supplierCol]) : fileName.includes("供应商甲") ? "供应商甲" : "未识别供应商";
      return {
        amount,
        item: item || "采购明细",
        project: project || "未分项目",
        supplier: supplier || "未识别供应商",
      };
    })
    .filter((line) => line.amount > 0 || line.item !== "采购明细");
}

function normalizeExcelValue(value: unknown): SpreadsheetCell {
  if (value == null) return null;
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "object") {
    const record = value as {
      result?: unknown;
      richText?: Array<{ text?: string }>;
      text?: string;
      hyperlink?: string;
    };
    if (record.result != null) return normalizeExcelValue(record.result);
    if (record.text) return record.text;
    if (record.richText?.length) return record.richText.map((part) => part.text ?? "").join("");
    if (record.hyperlink) return record.hyperlink;
  }
  return String(value);
}

async function readWorkbookRows(file: File): Promise<SpreadsheetRow[]> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];
  const rows: SpreadsheetRow[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    rows.push(values.map(normalizeExcelValue));
  });
  return rows;
}

function projectNodeId(project: string) {
  if (project.includes("A项目")) return "project-a";
  if (project.includes("B项目")) return "project-b";
  return "";
}

function createSpreadsheetPurchaseResult(
  fileName: string,
  token: number,
  rows: SpreadsheetRow[],
): IntakeResult {
  const lines = parsePurchaseRows(rows, fileName);
  if (!lines.length) return createIntakeResult("purchase", fileName, token);

  const compact = isCompactViewport();
  const suffix = `sheet-${token}`;
  const totalAmount = lines.reduce((sum, line) => sum + line.amount, 0);
  const grouped = new Map<string, PurchaseLine[]>();
  lines.forEach((line) => {
    const group = grouped.get(line.project) ?? [];
    group.push(line);
    grouped.set(line.project, group);
  });

  const projects = [...grouped.entries()]
    .map(([project, projectLines]) => ({
      amount: projectLines.reduce((sum, line) => sum + line.amount, 0),
      items: projectLines.length,
      project,
      supplier: projectLines.find((line) => line.supplier !== "未识别供应商")?.supplier ?? "未识别供应商",
    }))
    .sort((a, b) => b.amount - a.amount);

  const core = compact ? { x: 116, y: 42, width: 156 } : { x: 330, y: 42, width: 222 };
  const purchaseId = `purchase-${suffix}`;
  const nodes: GraphNode[] = [
    {
      id: purchaseId,
      kind: "purchase",
      title: fileName,
      subtitle: `本地解析 ${lines.length} 条明细`,
      amount: totalAmount,
      status: "已解析",
      statusTone: "ok",
      x: core.x,
      y: core.y,
      width: core.width,
      height: 72,
    },
  ];
  const edges: Edge[] = [{ from: "supplier-a", to: purchaseId, active: true }];

  projects.slice(0, 5).forEach((project, index) => {
    const splitId = `split-sheet-${index}-${suffix}`;
    const existingProjectId = projectNodeId(project.project);
    const x = compact ? 46 + (index % 2) * 146 : 384 + (index % 2) * 166;
    const y = compact ? 250 + Math.floor(index / 2) * 88 : 360 + Math.floor(index / 2) * 78;
    const isUnassigned = project.project === "未分项目";

    nodes.push({
      id: splitId,
      kind: "split",
      title: `${project.project}采购`,
      subtitle: `${project.items}条明细`,
      amount: project.amount,
      status: isUnassigned ? "待拆分" : existingProjectId ? "表格拆分" : "新项目",
      statusTone: isUnassigned ? "warn" : existingProjectId ? "ok" : "muted",
      x,
      y,
      width: compact ? 120 : 150,
      height: 66,
    });
    edges.push({ from: purchaseId, to: splitId, active: true });
    if (existingProjectId) {
      edges.push({ from: splitId, to: existingProjectId, active: true });
    }
  });

  const unassigned = projects.find((project) => project.project === "未分项目");
  const gaps = [
    ...(unassigned ? ["存在未分项目明细"] : []),
    "分摊依据需人工确认",
  ];
  if (unassigned) {
    const gapId = `missing-unassigned-${suffix}`;
    nodes.push({
      id: gapId,
      kind: "missing",
      title: "未分项目明细",
      subtitle: `${unassigned.items}条需确认`,
      amount: unassigned.amount,
      status: "待拆分",
      statusTone: "warn",
      x: compact ? 180 : 636,
      y: compact ? 176 : 116,
      width: compact ? 120 : 154,
      height: 62,
    });
    edges.push({ from: gapId, to: purchaseId, active: true });
  }

  return {
    title: "Excel采购记录已解析",
    source: fileName,
    mode: "本地 XLSX 解析",
    summary: `读取 ${lines.length} 条采购明细，按项目金额自动拆分为 ${projects.length} 组。`,
    clues: [
      "本地XLSX",
      `${lines.length}条明细`,
      `${projects.length}个项目`,
      formatAmount(totalAmount),
    ],
    gaps,
    next: ["确认项目拆分", "补齐分摊依据", "生成项目成本汇总"],
    selectedId: purchaseId,
    nodes,
    edges,
  };
}

function createIntakeResult(kind: IntakeKind, fileName: string, token: number): IntakeResult {
  const compact = isCompactViewport();
  const suffix = `${kind}-${token}`;
  const amount = inferAmount(fileName, kind === "invoice" ? 58000 : kind === "order" ? 246800 : 84400);
  const coreWidth = compact ? 154 : 214;
  const supportWidth = compact ? 112 : 154;
  const splitWidth = compact ? 118 : 146;
  const layouts = compact
    ? {
        core: { x: 120, y: 34 },
        a: { x: 28, y: 196 },
        b: { x: 178, y: 188 },
        c: { x: 96, y: 520 },
        d: { x: 210, y: 472 },
      }
    : {
        core: { x: 340, y: 42 },
        a: { x: 126, y: 46 },
        b: { x: 580, y: 42 },
        c: { x: 512, y: 406 },
        d: { x: 664, y: 334 },
      };

  if (kind === "quote") {
    const quoteId = `quote-${suffix}`;
    const confirmId = `missing-confirm-${suffix}`;
    const contractId = `missing-contract-${suffix}`;
    return {
      title: "报价单已接入",
      source: fileName,
      summary: "识别到 A项目报价线索，生成客户确认与合同/PO前置缺口。",
      clues: ["A项目", "报价单", formatAmount(amount), "后置：合同 / 订单"],
      gaps: ["客户报价确认未归档", "合同或PO未归档"],
      next: ["生成客户订单", "生成项目预算", "等待资金审批"],
      selectedId: quoteId,
      nodes: [
        {
          id: quoteId,
          kind: "quote",
          title: fileName,
          subtitle: "线索：A项目 / 报价",
          amount,
          status: "已识别",
          statusTone: "ok",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: confirmId,
          kind: "missing",
          title: "客户确认",
          subtitle: "报价后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.a.x,
          y: layouts.a.y,
          width: supportWidth,
          height: 62,
        },
        {
          id: contractId,
          kind: "missing",
          title: "合同 / PO",
          subtitle: "报价后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: quoteId, to: confirmId, active: true },
        { from: quoteId, to: contractId, active: true },
        { from: quoteId, to: "project-a", active: true },
      ],
    };
  }

  if (kind === "contract") {
    const contractId = `contract-${suffix}`;
    const quoteId = `missing-quote-${suffix}`;
    const approvalId = `missing-approval-${suffix}`;
    return {
      title: "合同已接入",
      source: fileName,
      summary: "识别到合同/PO，倒推报价单，并生成资金审批与采购后置流程。",
      clues: ["A项目", "合同 / PO", formatAmount(amount), "后置：审批 / 采购"],
      gaps: ["报价单未归档", "资金审批表未发起"],
      next: ["生成客户订单", "生成采购计划", "等待发票归档"],
      selectedId: contractId,
      nodes: [
        {
          id: quoteId,
          kind: "missing",
          title: "报价单",
          subtitle: "合同前置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.a.x,
          y: layouts.a.y,
          width: supportWidth,
          height: 62,
        },
        {
          id: contractId,
          kind: "contract",
          title: fileName,
          subtitle: "线索：A项目 / 合同",
          amount,
          status: "已识别",
          statusTone: "ok",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: approvalId,
          kind: "missing",
          title: "资金审批表",
          subtitle: "合同后置",
          status: "待发起",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: quoteId, to: contractId, active: true },
        { from: contractId, to: approvalId, active: true },
        { from: contractId, to: "project-a", active: true },
      ],
    };
  }

  if (kind === "order") {
    const orderId = `order-${suffix}`;
    const quoteId = `missing-quote-${suffix}`;
    const contractId = `missing-contract-${suffix}`;
    return {
      title: "客户订单已接入",
      source: fileName,
      summary: "识别到 A项目订单，倒推报价确认与合同/PO缺口，并挂到项目沙盘。",
      clues: ["A项目", "客户订单", formatAmount(amount), "后置：开票 / 收款 / 采购"],
      gaps: ["报价确认未归档", "客户合同或PO未归档"],
      next: ["生成采购计划", "关联发票与付款节点", "补齐报价确认"],
      selectedId: orderId,
      nodes: [
        {
          id: quoteId,
          kind: "missing",
          title: "报价确认",
          subtitle: "订单前置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.a.x,
          y: layouts.a.y,
          width: supportWidth,
          height: 62,
        },
        {
          id: orderId,
          kind: "order",
          title: fileName,
          subtitle: "线索：A项目 / 客户订单",
          amount,
          status: "已识别",
          statusTone: "ok",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: contractId,
          kind: "missing",
          title: "合同 / PO",
          subtitle: "订单前置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: quoteId, to: orderId, active: true },
        { from: contractId, to: orderId, active: true },
        { from: orderId, to: "project-a", active: true },
        { from: orderId, to: "invoice-main", active: true },
      ],
    };
  }

  if (kind === "approval") {
    const approvalId = `approval-${suffix}`;
    const contractId = `missing-contract-${suffix}`;
    const paymentId = `missing-payment-${suffix}`;
    return {
      title: "资金审批表已接入",
      source: fileName,
      summary: "识别到资金审批，前置为甲方需求订单，后置为上级党委审批、采购和供应商发票。",
      clues: ["A项目", "资金审批", formatAmount(amount), "后置：党委审批 / 采购"],
      gaps: ["上级党委审批记录未归档", "甲方需求订单需匹配"],
      next: ["补齐党委审批", "生成采购任务", "等待供应商发票"],
      selectedId: approvalId,
      nodes: [
        {
          id: contractId,
          kind: "missing",
          title: "甲方需求订单",
          subtitle: "审批前置",
          status: "待匹配",
          statusTone: "warn",
          x: layouts.a.x,
          y: layouts.a.y,
          width: supportWidth,
          height: 62,
        },
        {
          id: approvalId,
          kind: "approval",
          title: fileName,
          subtitle: "线索：A项目 / 资金审批",
          amount,
          status: "已识别",
          statusTone: "ok",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: paymentId,
          kind: "missing",
          title: "党委审批",
          subtitle: "审批后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: contractId, to: approvalId, active: true },
        { from: approvalId, to: paymentId, active: true },
        { from: approvalId, to: "project-a", active: true },
      ],
    };
  }

  if (kind === "purchase") {
    const purchaseId = `purchase-${suffix}`;
    const splitAId = `split-purchase-a-${suffix}`;
    const splitBId = `split-purchase-b-${suffix}`;
    const evidenceId = `missing-split-${suffix}`;
    return {
      title: "采购记录已拆线索",
      source: fileName,
      summary: "识别到多项目采购，按项目金额拆成 A项目与 B项目成本线索。",
      clues: ["供应商甲", "多项目采购", "A项目 56,000", "B项目 28,400"],
      gaps: ["分摊依据未确认"],
      next: ["确认项目拆分比例", "生成项目成本汇总", "等待供货单或验收单"],
      selectedId: purchaseId,
      nodes: [
        {
          id: purchaseId,
          kind: "purchase",
          title: fileName,
          subtitle: "线索：供应商甲 / 多项目",
          amount,
          status: "待拆分",
          statusTone: "warn",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: splitAId,
          kind: "split",
          title: "A项目采购",
          subtitle: "亚克力 / 灯箱",
          amount: 56000,
          status: "拆分",
          statusTone: "muted",
          x: layouts.c.x,
          y: layouts.c.y,
          width: splitWidth,
          height: 66,
        },
        {
          id: splitBId,
          kind: "split",
          title: "B项目采购",
          subtitle: "展架 / 辅料",
          amount: 28400,
          status: "拆分",
          statusTone: "muted",
          x: layouts.d.x,
          y: layouts.d.y,
          width: splitWidth,
          height: 66,
        },
        {
          id: evidenceId,
          kind: "missing",
          title: "分摊依据",
          subtitle: "采购前置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: "supplier-a", to: purchaseId, active: true },
        { from: evidenceId, to: purchaseId, active: true },
        { from: purchaseId, to: splitAId, active: true },
        { from: purchaseId, to: splitBId, active: true },
        { from: splitAId, to: "project-a", active: true },
        { from: splitBId, to: "project-b", active: true },
      ],
    };
  }

  if (kind === "delivery") {
    const deliveryId = `delivery-${suffix}`;
    const splitAId = `split-delivery-a-${suffix}`;
    const splitBId = `split-delivery-b-${suffix}`;
    const acceptanceId = `missing-acceptance-${suffix}`;
    return {
      title: "供货单需要项目拆分",
      source: fileName,
      summary: "识别到供应商供货单含多项目物料，生成 A/B 项目供货拆分与验收缺口。",
      clues: ["供应商甲", "多项目供货", "A项目 4项", "B项目 2项"],
      gaps: ["B项目验收单未归档", "拆分确认未完成"],
      next: ["拖动拆分气泡调整位置", "补齐验收单", "回写项目成本"],
      selectedId: deliveryId,
      nodes: [
        {
          id: deliveryId,
          kind: "delivery",
          title: fileName,
          subtitle: "线索：供应商甲 / 多项目",
          amount,
          status: "需拆分",
          statusTone: "warn",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: splitAId,
          kind: "split",
          title: "A项目供货",
          subtitle: "4条明细",
          amount: 61200,
          status: "已匹配",
          statusTone: "ok",
          x: layouts.c.x,
          y: layouts.c.y,
          width: splitWidth,
          height: 66,
        },
        {
          id: splitBId,
          kind: "split",
          title: "B项目供货",
          subtitle: "2条明细",
          amount: 23200,
          status: "待确认",
          statusTone: "warn",
          x: layouts.d.x,
          y: layouts.d.y,
          width: splitWidth,
          height: 66,
        },
        {
          id: acceptanceId,
          kind: "missing",
          title: "B项目验收单",
          subtitle: "供货后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: "supplier-a", to: deliveryId, active: true },
        { from: deliveryId, to: splitAId, active: true },
        { from: deliveryId, to: splitBId, active: true },
        { from: splitAId, to: "project-a", active: true },
        { from: splitBId, to: "project-b", active: true },
        { from: splitBId, to: acceptanceId, active: true },
      ],
    };
  }

  if (kind === "activity") {
    const activityId = `activity-${suffix}`;
    const photoId = `missing-photo-${suffix}`;
    const acceptanceId = `missing-acceptance-${suffix}`;
    return {
      title: "送货/活动执行单已接入",
      source: fileName,
      summary: "识别到交付执行线索，生成项目照片与验收确认缺口。",
      clues: ["A项目", "送货 / 活动执行", formatAmount(amount), "后置：照片 / 验收"],
      gaps: ["项目照片未归档", "验收确认未归档"],
      next: ["归档现场照片", "生成验收证据包", "回写项目进度"],
      selectedId: activityId,
      nodes: [
        {
          id: activityId,
          kind: "activity",
          title: fileName,
          subtitle: "线索：A项目 / 交付执行",
          amount,
          status: "已识别",
          statusTone: "ok",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: photoId,
          kind: "missing",
          title: "项目照片",
          subtitle: "执行后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.a.x,
          y: layouts.a.y,
          width: supportWidth,
          height: 62,
        },
        {
          id: acceptanceId,
          kind: "missing",
          title: "验收确认",
          subtitle: "执行后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: activityId, to: photoId, active: true },
        { from: activityId, to: acceptanceId, active: true },
        { from: activityId, to: "project-a", active: true },
      ],
    };
  }

  if (kind === "photo") {
    const photoId = `photo-${suffix}`;
    const deliveryId = `missing-delivery-${suffix}`;
    const acceptanceId = `missing-acceptance-${suffix}`;
    return {
      title: "项目照片已接入",
      source: fileName,
      summary: "识别到现场照片，可作为交付证据，倒推送货/活动执行单与验收确认。",
      clues: ["A项目", "项目照片", "交付证据", "倒推：执行 / 验收"],
      gaps: ["送货或活动执行单未归档", "验收确认未归档"],
      next: ["关联项目节点", "生成验收证据包", "等待财务归档"],
      selectedId: photoId,
      nodes: [
        {
          id: deliveryId,
          kind: "missing",
          title: "送货/执行单",
          subtitle: "照片前置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.a.x,
          y: layouts.a.y,
          width: supportWidth,
          height: 62,
        },
        {
          id: photoId,
          kind: "photo",
          title: fileName,
          subtitle: "线索：A项目 / 现场照片",
          status: "已识别",
          statusTone: "ok",
          x: layouts.core.x,
          y: layouts.core.y,
          width: coreWidth,
          height: 72,
        },
        {
          id: acceptanceId,
          kind: "missing",
          title: "验收确认",
          subtitle: "照片后置",
          status: "待补齐",
          statusTone: "warn",
          x: layouts.b.x,
          y: layouts.b.y,
          width: supportWidth,
          height: 62,
        },
      ],
      edges: [
        { from: deliveryId, to: photoId, active: true },
        { from: photoId, to: acceptanceId, active: true },
        { from: photoId, to: "project-a", active: true },
      ],
    };
  }

  const invoiceId = `invoice-${suffix}`;
  const orderGapId = `missing-order-${suffix}`;
  const paymentGapId = `missing-payment-${suffix}`;
  return {
    title: "供应商发票已倒推流程",
    source: fileName,
    summary: "从供应商发票倒推采购、党委审批和资金审批，再生成支付供应商的后置任务。",
    clues: ["供应商甲", "A项目候选", formatAmount(amount), "倒推：采购 / 审批 / 支付"],
    gaps: ["采购记录未匹配", "上级党委审批未归档"],
    next: ["索引同供应商发票", "补齐采购记录", "生成支付供应商任务"],
    selectedId: invoiceId,
    nodes: [
      {
        id: orderGapId,
        kind: "missing",
        title: "采购记录",
        subtitle: "供应商发票前置",
        status: "待补齐",
        statusTone: "warn",
        x: layouts.a.x,
        y: layouts.a.y,
        width: supportWidth,
        height: 62,
      },
      {
        id: invoiceId,
        kind: "invoice",
        title: fileName,
        subtitle: "线索：供应商甲 / A项目候选",
        amount,
        status: "待核验",
        statusTone: "warn",
        x: layouts.core.x,
        y: layouts.core.y,
        width: coreWidth,
        height: 72,
      },
      {
        id: paymentGapId,
        kind: "missing",
        title: "支付供应商",
        subtitle: "供应商发票后置",
        status: "待生成",
        statusTone: "warn",
        x: layouts.b.x,
        y: layouts.b.y,
        width: supportWidth,
        height: 62,
      },
    ],
    edges: [
      { from: "supplier-a", to: invoiceId, active: true },
      { from: orderGapId, to: invoiceId, active: true },
      { from: invoiceId, to: paymentGapId, active: true },
      { from: invoiceId, to: "project-a", active: true },
    ],
  };
}

function amountSize(amount: number, values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const t = (amount - min) / Math.max(1, max - min);
  return {
    width: Math.round(104 + t * 72),
    height: Math.round(58 + t * 26),
  };
}

function createCloudNodes(scope: IndexScope, anchor: GraphNode): GraphNode[] {
  const dataset = DATASETS[scope];
  const values = dataset.items.map((item) => item.amount);
  const compact = isCompactViewport();
  const radius = compact ? 132 : dataset.items.length > 5 ? 244 : 214;
  return dataset.items.map((item, index) => {
    const size = amountSize(item.amount, values);
    const width = compact ? Math.round(size.width * 0.7) : size.width;
    const height = compact ? Math.round(size.height * 0.78) : size.height;
    const angle = -Math.PI / 2 + index * ((Math.PI * 2) / dataset.items.length);
    const orbit = radius + (index % 2) * (compact ? 14 : 30);
    return {
      id: `cloud-${scope}-${index}`,
      kind: "cloud",
      title: item.label,
      amount: item.amount,
      status: item.status,
      statusTone: item.tone ?? "muted",
      x: anchor.x + anchor.width / 2 + Math.cos(angle) * orbit - width / 2,
      y: anchor.y + anchor.height / 2 + Math.sin(angle) * orbit * 0.68 - height / 2,
      width,
      height,
    };
  });
}

function nodeCenter(node: GraphNode) {
  return {
    x: node.x + node.width / 2,
    y: node.y + node.height / 2,
  };
}

function moveGraphNode(node: GraphNode, dx: number, dy: number) {
  return {
    ...node,
    x: Math.max(8, node.x + dx),
    y: Math.max(8, node.y + dy),
  };
}

function resolveSameKindBubbleCollisions(nodes: GraphNode[], activeId?: string) {
  let resolved = nodes.map((node) => ({ ...node }));

  for (let pass = 0; pass < BUBBLE_COLLISION_PASSES; pass += 1) {
    for (let index = 0; index < resolved.length; index += 1) {
      for (let nextIndex = index + 1; nextIndex < resolved.length; nextIndex += 1) {
        const a = resolved[index];
        const b = resolved[nextIndex];
        if (a.kind !== b.kind) continue;

        const aCenter = nodeCenter(a);
        const bCenter = nodeCenter(b);
        const radiusX = (a.width + b.width) / 2 + BUBBLE_COLLISION_GAP;
        const radiusY = (a.height + b.height) / 2 + BUBBLE_COLLISION_GAP;
        let dx = bCenter.x - aCenter.x;
        let dy = bCenter.y - aCenter.y;
        const normalized = Math.hypot(dx / radiusX, dy / radiusY);
        if (normalized >= 1) continue;

        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
          const seed = a.id.localeCompare(b.id) > 0 ? 1 : -1;
          dx = seed;
          dy = 0.36 * seed;
        }

        const scale = Math.max(normalized, 0.12);
        const correctionX = clampPush(dx * (1 / scale - 1));
        const correctionY = clampPush(dy * (1 / scale - 1));
        const activeA = a.id === activeId;
        const activeB = b.id === activeId;
        const aShare = activeA ? 0.18 : activeB ? 0.82 : 0.5;
        const bShare = 1 - aShare;

        resolved[index] = moveGraphNode(a, -correctionX * aShare, -correctionY * aShare);
        resolved[nextIndex] = moveGraphNode(b, correctionX * bShare, correctionY * bShare);
      }
    }
  }

  return resolved;
}

function clampPush(value: number) {
  return Math.max(-BUBBLE_MAX_PUSH, Math.min(BUBBLE_MAX_PUSH, value));
}

function edgePath(from: GraphNode, to: GraphNode) {
  const a = nodeCenter(from);
  const b = nodeCenter(to);
  return `M ${a.x} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x} ${b.y}`;
}

function nodeTextIncludes(node: GraphNode, keyword: string) {
  return `${node.title}${node.subtitle ?? ""}${node.status ?? ""}`.includes(keyword);
}

function isSupplierInvoiceNode(node: GraphNode) {
  return node.kind === "invoice" && nodeTextIncludes(node, "供应商");
}

function isSupplierPaymentNode(node: GraphNode) {
  return (
    node.kind === "payment" &&
    !nodeTextIncludes(node, "甲方") &&
    !nodeTextIncludes(node, "回款") &&
    (nodeTextIncludes(node, "供应商") || nodeTextIncludes(node, "付款"))
  );
}

function isIncomeNode(node: GraphNode) {
  return (
    ["quote", "contract", "order", "bill", "repair"].includes(node.kind) ||
    (node.kind === "payment" && (nodeTextIncludes(node, "甲方") || nodeTextIncludes(node, "回款")))
  );
}

function isCostNode(node: GraphNode) {
  return (
    ["purchase", "approval", "delivery", "activity", "photo", "split", "supplier"].includes(node.kind) ||
    isSupplierInvoiceNode(node) ||
    isSupplierPaymentNode(node)
  );
}

function nodeMatchesLayer(node: GraphNode, layer: LayerLabel) {
  if (layer === "沙盘") return true;
  if (layer === "任务") return node.kind === "task";
  if (layer === "项目") return node.kind === "project";
  if (layer === "甲方") {
    return node.kind === "client" || node.title.includes("甲方") || Boolean(node.subtitle?.includes("甲方"));
  }
  if (layer === "账单") return node.kind === "bill" || node.kind === "repair";
  if (layer === "收入") {
    return node.kind === "project" || isIncomeNode(node);
  }
  if (layer === "成本") {
    return isCostNode(node);
  }
  if (layer === "发票") return node.kind === "invoice" || node.kind === "cloud";
  if (layer === "缺口") return node.kind === "missing" || node.statusTone === "warn";
  return node.kind === "cloud" || node.kind === "invoice";
}

function layerForNodeKind(kind: NodeKind): LayerLabel {
  if (kind === "project") return "项目";
  if (kind === "invoice") return "发票";
  if (kind === "cloud") return "索引云";
  if (kind === "task") return "任务";
  if (kind === "client") return "甲方";
  if (kind === "bill" || kind === "repair") return "账单";
  if (["quote", "contract", "order", "payment"].includes(kind)) return "收入";
  if (["purchase", "approval", "delivery", "activity", "photo", "split", "supplier"].includes(kind)) {
    return "成本";
  }
  if (kind === "missing") return "缺口";
  return "沙盘";
}

function layerFallbackNode(nodes: GraphNode[], layer: LayerLabel) {
  if (layer === "任务") return nodes.find((node) => node.kind === "task")?.id ?? "task-contract-a";
  if (layer === "甲方") return nodes.find((node) => node.kind === "client")?.id ?? "client-xinghe";
  if (layer === "账单") return nodes.find((node) => node.kind === "bill" || node.kind === "repair")?.id ?? "bill-a-procure";
  if (layer === "项目") {
    return [...nodes]
      .filter((node) => node.kind === "project")
      .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))[0]?.id ?? "project-a";
  }
  return nodes.find((node) => nodeMatchesLayer(node, layer))?.id ?? "invoice-main";
}

function selectionBoxFromDrag(drag: SelectionDragState): SelectionBox {
  const x = Math.min(drag.startX, drag.currentX);
  const y = Math.min(drag.startY, drag.currentY);
  return {
    x,
    y,
    width: Math.abs(drag.currentX - drag.startX),
    height: Math.abs(drag.currentY - drag.startY),
  };
}

function selectionBoxStyle(box: SelectionBox): CSSProperties {
  return {
    left: box.x,
    top: box.y,
    width: box.width,
    height: box.height,
  };
}

function rectsIntersect(a: SelectionBox, b: SelectionBox) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function nodeSelectionBox(node: GraphNode): SelectionBox {
  return {
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
  };
}

function summarizeSelection(nodes: GraphNode[]): SelectionSummary {
  const incomeAmount = nodes
    .filter(isIncomeNode)
    .reduce((sum, node) => sum + (node.amount ?? 0), 0);
  const costAmount = nodes
    .filter(isCostNode)
    .reduce((sum, node) => sum + (node.amount ?? 0), 0);

  return {
    count: nodes.length,
    projectCount: nodes.filter((node) => node.kind === "project").length,
    fileCount: nodes.filter((node) => node.kind !== "project" && node.kind !== "cloud").length,
    projectAmount: nodes
      .filter((node) => node.kind === "project")
      .reduce((sum, node) => sum + (node.amount ?? 0), 0),
    incomeAmount,
    costAmount,
    profitAmount: incomeAmount - costAmount,
    gapCount: nodes.filter((node) => node.kind === "missing" || node.statusTone === "warn").length,
  };
}

function collectProjectSelectionIds(projectId: string, nodes: GraphNode[], edges: Edge[]) {
  const project = nodes.find((node) => node.id === projectId);
  if (!project) return [];
  const ids = new Set([project.id]);

  edges.forEach((edge) => {
    if (edge.from === project.id) ids.add(edge.to);
    if (edge.to === project.id) ids.add(edge.from);
  });

  nodes.forEach((node) => {
    if (node.id !== project.id && nodeMentionsProject(node, project)) {
      ids.add(node.id);
    }
  });

  return [...ids].filter((id) => nodes.some((node) => node.id === id));
}

function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .replace(/[¥￥,\s/_\\.\-·:：。()（）\[\]【】]+/g, "");
}

function searchAliasesForNode(node: GraphNode) {
  const aliases: Partial<Record<NodeKind, string>> = {
    project: "项目 沙盘 金额 利润 成本 收入 框选 汇总",
    invoice: "发票 pdf 上下文 索引 同项目发票 本月发票 供应商 倒推采购 审批 支付供应商",
    supplier: "供应商 供货 采购 亚克力 展架 多项目拆分",
    payment: "付款 回款 凭证 资金 支付",
    delivery: "供货单 送货 验收 物流",
    cloud: "索引云 词云 同类型 金额越大显示越大",
    order: "订单 客户订单 销售收入 后置流程",
    purchase: "采购记录 excel 采购物品 明细 拆分 成本",
    quote: "报价单 前置 合同",
    contract: "合同 po 前置 订单",
    approval: "资金审批 审批表 付款 前置流程",
    photo: "项目照片 验收 现场 图片 jpg png",
    activity: "送活动 送货活动 执行 活动",
    client: "甲方 客户 单位 业务 采购 维修 往来 对接",
    bill: "账单 应收 开票 回款 采购 甲方 项目",
    repair: "维修 维修账单 甲方 确认 应收",
    task: "任务 看板 待办 进行中 等甲方 已完成 工作项",
    missing: "缺口 待补齐 前置流程 缺文件",
    split: "项目拆分 多项目 采购拆分 分摊",
  };
  return aliases[node.kind] ?? "";
}

function nodeSearchText(node: GraphNode) {
  return normalizeSearchText(
    [
      node.id,
      node.title,
      node.subtitle ?? "",
      node.status ?? "",
      kindLabel(node.kind),
      searchAliasesForNode(node),
      formatAmount(node.amount),
      node.amount == null ? "" : String(node.amount),
    ].join(" "),
  );
}

function findSearchMatches(nodes: GraphNode[], query: string) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];
  return nodes.filter((node) => nodeSearchText(node).includes(normalizedQuery));
}

function aiModelPolicyLabel(policy: AIModelFilePolicy) {
  const labels: Record<AIModelFilePolicy, string> = {
    "local-first": "本地优先",
    "metadata-only": "仅上传元数据",
    "manual-review": "人工确认",
  };
  return labels[policy];
}

function isAIModelMode(value: unknown): value is AIModelMode {
  return value === "local" || value === "cloud";
}

function isAIModelFilePolicy(value: unknown): value is AIModelFilePolicy {
  return value === "local-first" || value === "metadata-only" || value === "manual-review";
}

function isAgentInputMode(value: unknown): value is AgentInputMode {
  return value === "text" || value === "voice";
}

function readStoredAIModelConfig() {
  if (typeof window === "undefined") return AI_MODEL_DEFAULT_CONFIG;

  try {
    const raw = window.localStorage.getItem(AI_MODEL_STORAGE_KEY);
    if (!raw) return AI_MODEL_DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AIModelConfig>;
    return {
      ...AI_MODEL_DEFAULT_CONFIG,
      mode: isAIModelMode(parsed.mode) ? parsed.mode : AI_MODEL_DEFAULT_CONFIG.mode,
      endpoint: typeof parsed.endpoint === "string" ? parsed.endpoint : AI_MODEL_DEFAULT_CONFIG.endpoint,
      model: typeof parsed.model === "string" ? parsed.model : AI_MODEL_DEFAULT_CONFIG.model,
      apiKey: "",
      filePolicy: isAIModelFilePolicy(parsed.filePolicy)
        ? parsed.filePolicy
        : AI_MODEL_DEFAULT_CONFIG.filePolicy,
    };
  } catch {
    return AI_MODEL_DEFAULT_CONFIG;
  }
}

function readStoredAgentMemory() {
  const fallback = {
    command: "帮我找到A项目发票，并倒推出对应订单",
    inputMode: "text" as AgentInputMode,
    messages: AGENT_DEFAULT_MESSAGES,
  };

  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(AGENT_MEMORY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      command?: unknown;
      inputMode?: unknown;
      messages?: unknown;
    };
    const messages = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter((message): message is AgentMessage => {
            if (!message || typeof message !== "object") return false;
            const candidate = message as Partial<AgentMessage>;
            return (
              typeof candidate.id === "string" &&
              (candidate.role === "user" || candidate.role === "agent") &&
              typeof candidate.text === "string"
            );
          })
          .slice(-8)
      : AGENT_DEFAULT_MESSAGES;

    return {
      command: typeof parsed.command === "string" ? parsed.command : fallback.command,
      inputMode: isAgentInputMode(parsed.inputMode) ? parsed.inputMode : fallback.inputMode,
      messages: messages.length ? messages : AGENT_DEFAULT_MESSAGES,
    };
  } catch {
    return fallback;
  }
}

function agentMessageId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function customClientPresetId(shortName: string) {
  const asciiSeed = shortName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `unit-custom-${asciiSeed || Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function projectToken(project: GraphNode) {
  return project.title.replace(/\s/g, "");
}

function nodeMentionsProject(node: GraphNode, project: GraphNode) {
  const token = projectToken(project);
  const haystack = `${node.title}${node.subtitle ?? ""}`.replace(/\s/g, "");
  return Boolean(token) && haystack.includes(token);
}

function buildProjectSummaries(nodes: GraphNode[], edges: Edge[]): ProjectSummary[] {
  return nodes
    .filter((node) => node.kind === "project")
    .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))
    .map((project) => {
      const relatedIds = new Set<string>();
      edges.forEach((edge) => {
        if (edge.from === project.id) relatedIds.add(edge.to);
        if (edge.to === project.id) relatedIds.add(edge.from);
      });

      nodes.forEach((node) => {
        if (node.id !== project.id && nodeMentionsProject(node, project)) {
          relatedIds.add(node.id);
        }
      });

      const relatedNodes = nodes.filter((node) => relatedIds.has(node.id));
      const invoiceAmount = relatedNodes
        .filter(isIncomeNode)
        .reduce((sum, node) => sum + (node.amount ?? 0), 0);
      const costAmount = relatedNodes
        .filter(isCostNode)
        .reduce((sum, node) => sum + (node.amount ?? 0), 0);
      const profitAmount = invoiceAmount - costAmount;
      const gapCount = relatedNodes.filter((node) => node.kind === "missing" || node.statusTone === "warn").length;
      const nextAction = gapCount > 0 ? "补齐缺口" : relatedNodes.length > 0 ? "生成汇总" : "等待文件";

      return {
        id: project.id,
        title: project.title,
        subtitle: project.subtitle ?? "项目沙盘",
        amount: project.amount,
        relatedCount: relatedNodes.length,
        invoiceAmount,
        costAmount,
        profitAmount,
        gapCount,
        nextAction,
      };
    });
}

function buildUnitBillSummaries(
  units: ClientUnit[],
  bills: BillRecord[],
  tasks: WorkTask[],
): UnitBillSummary[] {
  return units.map((unit) => {
    const unitBills = bills.filter((bill) => bill.unitId === unit.id);
    const totalAmount = unitBills.reduce((sum, bill) => sum + bill.amount, 0);
    const paidAmount = unitBills.reduce((sum, bill) => sum + bill.paidAmount, 0);
    return {
      unit,
      bills: unitBills,
      taskCount: tasks.filter((task) => task.unitId === unit.id && task.status !== "done").length,
      totalAmount,
      paidAmount,
      pendingAmount: totalAmount - paidAmount,
    };
  });
}

function findBillNodeId(bill: BillRecord) {
  return bill.nodeId || bill.id;
}

function taskPriorityLabel(priority: TaskPriority) {
  const labels: Record<TaskPriority, string> = {
    high: "高",
    medium: "中",
    low: "低",
  };
  return labels[priority];
}

function billStatusTone(status: BillRecord["status"]): StatusTone {
  if (status === "已结清") return "ok";
  if (status === "待确认" || status === "待开票") return "warn";
  return "muted";
}

export function App() {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const workflowInputRef = useRef<HTMLInputElement | null>(null);
  const intakeCounterRef = useRef(0);
  const pendingNodeMoveRef = useRef<PendingNodeMove | null>(null);
  const nodeMoveFrameRef = useRef<number | null>(null);
  const pendingIntakeDockPositionRef = useRef<IntakeDockPosition | null>(null);
  const intakeDockFrameRef = useRef<number | null>(null);
  const storedAgentMemory = useMemo(() => readStoredAgentMemory(), []);
  const [nodes, setNodes] = useState<GraphNode[]>(initialNodesForViewport);
  const [dynamicEdges, setDynamicEdges] = useState<Edge[]>([]);
  const [importedIds, setImportedIds] = useState<string[]>([]);
  const [intakeResult, setIntakeResult] = useState<IntakeResult | null>(null);
  const [tasks, setTasks] = useState<WorkTask[]>(INITIAL_TASKS);
  const [clientUnits, setClientUnits] = useState<ClientUnit[]>(CLIENT_UNITS);
  const [clientPresets, setClientPresets] = useState<ClientUnit[]>(CLIENT_PRESETS);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [quickTaskUnitId, setQuickTaskUnitId] = useState(CLIENT_UNITS[0]?.id ?? "");
  const [quickTaskProjectId, setQuickTaskProjectId] = useState("project-a");
  const [quickTaskPriority, setQuickTaskPriority] = useState<TaskPriority>("medium");
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStep[]>(() => cloneWorkflowSteps());
  const [workflowEditing, setWorkflowEditing] = useState(false);
  const [workflowExportText, setWorkflowExportText] = useState("");
  const [activeScope, setActiveScope] = useState<IndexScope | null>(null);
  const [activeIndexAnchorId, setActiveIndexAnchorId] = useState("invoice-main");
  const [selectedNodeId, setSelectedNodeId] = useState("invoice-main");
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [intakeDockPosition, setIntakeDockPosition] = useState<IntakeDockPosition>(initialIntakeDockPosition);
  const [intakeDockDrag, setIntakeDockDrag] = useState<IntakeDockDragState | null>(null);
  const [selectionDrag, setSelectionDrag] = useState<SelectionDragState | null>(null);
  const [selectionIds, setSelectionIds] = useState<string[]>([]);
  const [activeLayer, setActiveLayer] = useState<LayerLabel>("沙盘");
  const [manualLayerView, setManualLayerView] = useState(false);
  const [topTool, setTopTool] = useState<TopTool>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [aiModelConfig, setAIModelConfig] = useState<AIModelConfig>(readStoredAIModelConfig);
  const [agentCommand, setAgentCommand] = useState(storedAgentMemory.command);
  const [agentInputMode, setAgentInputMode] = useState<AgentInputMode>(storedAgentMemory.inputMode);
  const [agentListening, setAgentListening] = useState(false);
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>(storedAgentMemory.messages);
  const [agentPlan, setAgentPlan] = useState<AgentPlan>(AGENT_DEFAULT_PLAN);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [log, setLog] = useState([
    "线索：A项目",
    "线索：供应商甲",
    "线索：2026年5月",
    "线索：¥12,800",
  ]);

  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const selectedNode = nodeMap.get(selectedNodeId) ?? nodeMap.get("invoice-main")!;
  const selectionIdSet = useMemo(() => new Set(selectionIds), [selectionIds]);
  const selectionNodes = useMemo(
    () => selectionIds.map((id) => nodeMap.get(id)).filter((node): node is GraphNode => Boolean(node)),
    [nodeMap, selectionIds],
  );
  const selectionSummary = useMemo(() => summarizeSelection(selectionNodes), [selectionNodes]);
  const selectionBox = selectionDrag ? selectionBoxFromDrag(selectionDrag) : null;
  const selectionActive = selectionIds.length > 0;
  const activeDataset = activeScope ? DATASETS[activeScope] : null;
  const activeLayerCount = nodes.filter((node) => nodeMatchesLayer(node, activeLayer)).length;
  const workflowMissingCount = workflowSteps.filter((step) => step.status === "missing").length;
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const searchMatches = useMemo(() => findSearchMatches(nodes, deferredSearchQuery), [nodes, deferredSearchQuery]);
  const searchMatchIds = useMemo(
    () => new Set(searchMatches.map((node) => node.id)),
    [searchMatches],
  );
  const searchActive = normalizeSearchText(deferredSearchQuery).length > 0;
  const projectOptions = useMemo(
    () => nodes.filter((node) => node.kind === "project"),
    [nodes],
  );

  const edges = useMemo<Edge[]>(() => {
    const cloudEdges = nodes
      .filter((node) => node.kind === "cloud")
      .map<Edge>((node) => ({ from: activeIndexAnchorId, to: node.id, active: true }));
    return [...BASE_EDGES, ...dynamicEdges, ...cloudEdges];
  }, [activeIndexAnchorId, dynamicEdges, nodes]);
  const selectionExportText = useMemo(() => {
    if (!selectionNodes.length) return "";
    const ids = new Set(selectionNodes.map((node) => node.id));
    return JSON.stringify(
      {
        name: "赛博office框选节点",
        exportedAt: new Date().toISOString(),
        summary: selectionSummary,
        nodes: selectionNodes,
        edges: edges.filter((edge) => ids.has(edge.from) || ids.has(edge.to)),
      },
      null,
      2,
    );
  }, [edges, selectionNodes, selectionSummary]);
  const projectSummaries = useMemo(() => buildProjectSummaries(nodes, edges), [edges, nodes]);
  const unitBillSummaries = useMemo(
    () => buildUnitBillSummaries(clientUnits, BILL_RECORDS, tasks),
    [clientUnits, tasks],
  );
  const activeUnitSummary =
    unitBillSummaries.find((summary) =>
      summary.bills.some((bill) => findBillNodeId(bill) === selectedNodeId || bill.id === selectedNodeId),
    ) ??
    unitBillSummaries.find((summary) => selectedNode.title.includes(summary.unit.shortName)) ??
    unitBillSummaries[0];
  const activeProjectSummary =
    projectSummaries.find((summary) => summary.id === selectedNodeId) ?? projectSummaries[0];
  const commandHint =
    topTool === "model"
      ? "AI模型配置 · DeepSeek / Ollama / API"
      : topTool === "agent"
        ? "Agent助手 · 输入文字或语音指令"
        : topTool === "graph"
          ? `本地图谱 · ${nodes.length}个节点 / ${edges.length}条关系`
          : activeDataset
            ? `${activeDataset.title} · 金额越大显示越大`
            : activeLayer === "项目" && activeProjectSummary
              ? `项目视图 · ${activeProjectSummary.title} · ${activeProjectSummary.relatedCount}条线索 / ${activeProjectSummary.gapCount}项待补齐`
              : activeLayer === "任务"
                ? `个人任务看板 · ${tasks.filter((task) => task.status !== "done").length}项未完成`
                : activeLayer === "甲方" && activeUnitSummary
                  ? `甲方单位 · ${activeUnitSummary.unit.shortName} · 待收 ${formatAmount(activeUnitSummary.pendingAmount)}`
                  : activeLayer === "账单" && activeUnitSummary
                    ? `账单视图 · 采购/维修应收 · ${activeUnitSummary.bills.length}张账单`
              : manualLayerView
                ? `${activeLayer}视图 · ${activeLayerCount}个节点已高亮`
                : intakeResult
                  ? `${intakeResult.title} · ${intakeResult.gaps.length}个缺口待补齐`
                  : activeLayer === "沙盘"
                    ? "A项目发票 · 上下文索引待命"
                    : `${activeLayer}视图 · ${activeLayerCount}个节点已高亮`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const safeConfig: AIModelConfig = { ...aiModelConfig, apiKey: "" };
    window.localStorage.setItem(AI_MODEL_STORAGE_KEY, JSON.stringify(safeConfig));
  }, [aiModelConfig]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      AGENT_MEMORY_STORAGE_KEY,
      JSON.stringify({
        command: agentCommand,
        inputMode: agentInputMode,
        messages: agentMessages.slice(-8),
      }),
    );
  }, [agentCommand, agentInputMode, agentMessages]);

  useEffect(() => {
    if (!searchActive || !searchMatches[0]) return;
    setSelectedNodeId((current) => (current === searchMatches[0].id ? current : searchMatches[0].id));
  }, [searchActive, searchMatches]);

  useEffect(() => () => {
    if (nodeMoveFrameRef.current != null) {
      window.cancelAnimationFrame(nodeMoveFrameRef.current);
    }
    if (intakeDockFrameRef.current != null) {
      window.cancelAnimationFrame(intakeDockFrameRef.current);
    }
    speechRecognitionRef.current?.stop();
  }, []);

  const commitNodeMove = useCallback((id: string, x: number, y: number) => {
    const nextX = Math.round(x);
    const nextY = Math.round(y);
    setNodes((current) => {
      const currentNode = current.find((node) => node.id === id);
      if (!currentNode || (currentNode.x === nextX && currentNode.y === nextY)) return current;
      const moved = current.map((node) => (node.id === id ? { ...node, x: nextX, y: nextY } : node));
      return resolveSameKindBubbleCollisions(moved, id);
    });
  }, []);

  const flushNodeMove = useCallback(() => {
    if (nodeMoveFrameRef.current != null) {
      window.cancelAnimationFrame(nodeMoveFrameRef.current);
      nodeMoveFrameRef.current = null;
    }
    const pending = pendingNodeMoveRef.current;
    pendingNodeMoveRef.current = null;
    if (pending) commitNodeMove(pending.id, pending.x, pending.y);
  }, [commitNodeMove]);

  const moveNode = useCallback((id: string, x: number, y: number) => {
    pendingNodeMoveRef.current = { id, x, y };
    if (nodeMoveFrameRef.current != null) return;

    nodeMoveFrameRef.current = window.requestAnimationFrame(() => {
      nodeMoveFrameRef.current = null;
      const pending = pendingNodeMoveRef.current;
      pendingNodeMoveRef.current = null;
      if (pending) commitNodeMove(pending.id, pending.x, pending.y);
    });
  }, [commitNodeMove]);

  const flushIntakeDockPosition = useCallback(() => {
    if (intakeDockFrameRef.current != null) {
      window.cancelAnimationFrame(intakeDockFrameRef.current);
      intakeDockFrameRef.current = null;
    }
    const pending = pendingIntakeDockPositionRef.current;
    pendingIntakeDockPositionRef.current = null;
    if (pending) setIntakeDockPosition(pending);
  }, []);

  const scheduleIntakeDockPosition = useCallback((position: IntakeDockPosition) => {
    pendingIntakeDockPositionRef.current = position;
    if (intakeDockFrameRef.current != null) return;

    intakeDockFrameRef.current = window.requestAnimationFrame(() => {
      intakeDockFrameRef.current = null;
      const pending = pendingIntakeDockPositionRef.current;
      pendingIntakeDockPositionRef.current = null;
      if (pending) setIntakeDockPosition(pending);
    });
  }, []);

  const mountIntakeResult = useCallback((result: IntakeResult, kind: IntakeKind, token: number) => {
    const drift = isCompactViewport() ? (token % 3) * 8 : (token % 4) * 14;
    const shiftedNodes = result.nodes.map((node) => ({
      ...node,
      x: node.x + drift,
      y: node.y + drift,
    }));
    const shiftedResult = { ...result, nodes: shiftedNodes };

    setNodes((current) => [
      ...current.filter((node) => node.kind !== "cloud"),
      ...shiftedNodes,
    ]);
    setDynamicEdges((current) => [...current, ...result.edges]);
    setImportedIds((current) => [...current, ...shiftedNodes.map((node) => node.id)]);
    setIntakeResult(shiftedResult);
    setSelectedNodeId(result.selectedId);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setManualLayerView(false);
    setActiveLayer(
      ["purchase", "delivery", "activity", "photo", "approval"].includes(kind)
        ? "成本"
        : ["quote", "contract", "order", "invoice"].includes(kind)
          ? "收入"
          : "沙盘",
    );
    setLog(result.clues.slice(0, 4));
  }, []);

  const addIntakeResult = useCallback((kind: IntakeKind, fileName: string) => {
    const token = ++intakeCounterRef.current;
    mountIntakeResult(createIntakeResult(kind, fileName, token), kind, token);
  }, [mountIntakeResult]);

  const addSampleSpreadsheet = useCallback(() => {
    const token = ++intakeCounterRef.current;
    mountIntakeResult(
      createSpreadsheetPurchaseResult("采购记录_真实表格样例.xlsx", token, DEMO_PURCHASE_ROWS),
      "purchase",
      token,
    );
  }, [mountIntakeResult]);

  const importFiles = useCallback(async (files: File[]) => {
    for (const file of files.slice(0, 4)) {
      const kind = inferIntakeKind(file.name);
      const token = ++intakeCounterRef.current;
      if (kind === "purchase" && file.name.toLowerCase().endsWith(".xlsx")) {
        try {
          const rows = await readWorkbookRows(file);
          mountIntakeResult(createSpreadsheetPurchaseResult(file.name, token, rows), kind, token);
        } catch {
          mountIntakeResult(createIntakeResult(kind, file.name, token), kind, token);
        }
      } else {
        mountIntakeResult(createIntakeResult(kind, file.name, token), kind, token);
      }
    }
  }, [mountIntakeResult]);

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    void importFiles(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingFiles(false);
    void importFiles(Array.from(event.dataTransfer.files));
  };

  const sandboxPoint = (event: PointerEvent<HTMLElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: event.clientX, y: event.clientY };
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left + canvas.scrollLeft,
      y: event.clientY - rect.top + canvas.scrollTop,
    };
  };

  const handleSandboxPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(".bubble,.intake-dock,.context-menu,.task-board,button,input,textarea,select,a")) return;

    const point = sandboxPoint(event);
    setContextMenu(null);
    setTopTool(null);
    setSelectionIds([]);
    setSelectionDrag({
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSandboxPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!selectionDrag || event.pointerId !== selectionDrag.pointerId) return;
    const point = sandboxPoint(event);
    setSelectionDrag((current) =>
      current
        ? {
            ...current,
            currentX: point.x,
            currentY: point.y,
          }
        : current,
    );
  };

  const completeSandboxSelection = (event: PointerEvent<HTMLElement>) => {
    if (!selectionDrag || event.pointerId !== selectionDrag.pointerId) return;
    const point = sandboxPoint(event);
    const finalDrag = {
      ...selectionDrag,
      currentX: point.x,
      currentY: point.y,
    };
    const box = selectionBoxFromDrag(finalDrag);
    const directIds =
      box.width < 12 || box.height < 12
        ? []
        : nodes.filter((node) => rectsIntersect(box, nodeSelectionBox(node))).map((node) => node.id);
    const expandedIds = new Set(directIds);
    directIds.forEach((id) => {
      const node = nodeMap.get(id);
      if (node?.kind === "project") {
        collectProjectSelectionIds(node.id, nodes, edges).forEach((relatedId) => expandedIds.add(relatedId));
      }
    });
    const ids = [...expandedIds];

    if (ids.length) {
      setSelectionIds(ids);
      setSelectedNodeId(ids[0]);
      setActiveScope(null);
      setManualLayerView(false);
      setLog(["框选汇总", `${ids.length}个节点`, "收入/成本/利润已计算", "可导出选区"]);
    } else {
      setSelectionIds([]);
    }

    try {
      event.currentTarget.releasePointerCapture(selectionDrag.pointerId);
    } catch {
      // Pointer capture may already be released by the browser.
    }
    setSelectionDrag(null);
  };

  const clearImported = () => {
    const imported = new Set(importedIds);
    setNodes((current) => current.filter((node) => !imported.has(node.id) && node.kind !== "cloud"));
    setDynamicEdges((current) =>
      current.filter((edge) => !imported.has(edge.from) && !imported.has(edge.to)),
    );
    setImportedIds([]);
    setIntakeResult(null);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setManualLayerView(false);
    setSelectedNodeId("invoice-main");
    setSelectionIds([]);
    setLog(["线索：A项目", "线索：供应商甲", "线索：2026年5月", "线索：¥12,800"]);
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextQuery = event.currentTarget.value;
    setSearchQuery(nextQuery);
    setTopTool(null);
    setContextMenu(null);
  };

  const runSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = searchQuery.trim();
    const matches = findSearchMatches(nodes, query);
    setTopTool(null);
    setContextMenu(null);
    setActiveScope(null);
    setSelectionIds([]);

    if (!normalizeSearchText(query)) {
      setSearchQuery("");
      return;
    }

    if (!matches.length) {
      setManualLayerView(false);
      setLog(["索引搜索", query, "命中：0", "可先投放文件补线索"]);
      return;
    }

    const focus = matches[0];
    setSelectedNodeId(focus.id);
    setActiveLayer(layerForNodeKind(focus.kind));
    setManualLayerView(true);
    setLog([
      "索引搜索",
      query,
      `命中：${matches.length}`,
      `${kindLabel(focus.kind)}：${focus.title}`,
    ]);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setLog(["搜索：已清空", "视图：自由沙盘", "节点可拖拽", "右键发票索引"]);
  };

  const updateAIModelConfig = (patch: Partial<AIModelConfig>) => {
    setAIModelConfig((current) => {
      const next = { ...current, ...patch };
      if (patch.mode && patch.mode !== current.mode) {
        return patch.mode === "cloud"
          ? { ...next, endpoint: "https://api.deepseek.com", model: "deepseek-chat" }
          : { ...next, endpoint: "http://127.0.0.1:11434", model: "deepseek-r1:7b" };
      }
      return next;
    });
  };

  const probeAIModel = () => {
    const keyReady = aiModelConfig.apiKey.trim().length > 0;
    setLog([
      "AI模型：连接检查",
      aiModelConfig.mode === "cloud" ? (keyReady ? "云端Key已填写" : "云端Key待填") : "本地Ollama通道",
      aiModelConfig.model || "模型待填写",
      `文件策略：${aiModelPolicyLabel(aiModelConfig.filePolicy)}`,
    ]);
  };

  const draftAIModelStrategy = () => {
    const generated = buildWorkflowFromContext(intakeResult, selectedNode);
    const missingCount = generated.filter((step) => step.status === "missing").length;
    setWorkflowSteps(generated);
    setWorkflowEditing(false);
    setWorkflowExportText("");
    setManualLayerView(true);
    setActiveLayer(missingCount ? "缺口" : layerForNodeKind(selectedNode.kind));
    setLog([
      "AI模型：整理策略",
      `${generated.length}个工作项`,
      `${missingCount}项待补齐`,
      aiModelPolicyLabel(aiModelConfig.filePolicy),
    ]);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>, node: GraphNode) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    setContextMenu(null);
    setSelectedNodeId(node.id);
    setSelectionIds([]);
    setDragState({
      id: node.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      nodeX: node.x,
      nodeY: node.y,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    moveNode(
      dragState.id,
      dragState.nodeX + event.clientX - dragState.startX,
      dragState.nodeY + event.clientY - dragState.startY,
    );
  };

  const handleIntakeDockPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    if ((event.target as HTMLElement).closest("button,input")) return;

    const rect = event.currentTarget.getBoundingClientRect();
    setContextMenu(null);
    setTopTool(null);
    setIntakeDockDrag({
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dockX: intakeDockPosition.x,
      dockY: intakeDockPosition.y,
      width: rect.width,
      height: rect.height,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleIntakeDockPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!intakeDockDrag) return;

    const nextX = intakeDockDrag.dockX + event.clientX - intakeDockDrag.startX;
    const nextY = intakeDockDrag.dockY + event.clientY - intakeDockDrag.startY;
    const canvas = canvasRef.current;
    const maxX = Math.max(8, (canvas?.clientWidth ?? 980) - intakeDockDrag.width - 12);
    const maxY = Math.max(8, (canvas?.clientHeight ?? 680) - intakeDockDrag.height - 12);
    scheduleIntakeDockPosition({
      x: Math.min(maxX, Math.max(8, nextX)),
      y: Math.min(maxY, Math.max(8, nextY)),
    });
  };

  const handleIntakeDockPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!intakeDockDrag) return;
    flushIntakeDockPosition();
    try {
      event.currentTarget.releasePointerCapture(intakeDockDrag.pointerId);
    } catch {
      // The browser may release capture automatically when the pointer leaves.
    }
    setIntakeDockDrag(null);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    flushNodeMove();
    try {
      event.currentTarget.releasePointerCapture(dragState.pointerId);
    } catch {
      // Pointer capture can already be released by the browser if the pointer leaves.
    }
    setDragState(null);
  };

  const openContextMenu = (event: React.MouseEvent, node: GraphNode) => {
    if (node.kind !== "invoice") return;
    event.preventDefault();
    setSelectedNodeId(node.id);
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      nodeId: node.id,
    });
  };

  const applyIndex = (scope: IndexScope, anchorId = contextMenu?.nodeId ?? "invoice-main") => {
    const anchor = nodeMap.get(anchorId) ?? nodeMap.get("invoice-main")!;
    const cloudNodes = createCloudNodes(scope, anchor);
    const dataset = DATASETS[scope];
    setNodes((current) => [
      ...current.filter((node) => node.kind !== "cloud"),
      ...cloudNodes,
    ]);
    setActiveScope(scope);
    setActiveIndexAnchorId(anchor.id);
    setManualLayerView(false);
    setContextMenu(null);
    setSelectedNodeId(cloudNodes[0]?.id ?? anchor.id);
    setLog([
      `触发：${dataset.trigger}`,
      `索引：${dataset.title}`,
      "权重：金额",
      "状态：角标",
    ]);
  };

  const runIndex = (scope: IndexScope) => {
    applyIndex(scope);
  };

  const pushAgentMessages = (messages: AgentMessage[]) => {
    setAgentMessages((current) => [...current, ...messages].slice(-8));
  };

  const handleLayerSelect = (layer: LayerLabel) => {
    setContextMenu(null);
    setActiveLayer(layer);
    setSelectionIds([]);

    if (layer === "沙盘") {
      setManualLayerView(false);
      setSelectedNodeId("invoice-main");
      setLog(["视图：自由沙盘", "节点可拖拽", "右键发票索引", "Excel可解析"]);
      return;
    }

    if (layer === "索引云") {
      setManualLayerView(false);
      applyIndex("project", "invoice-main");
      setLog(["视图：索引云", "触发：A项目发票", "权重：金额", "状态：角标"]);
      return;
    }

    if (layer === "成本" && !nodes.some((node) => ["purchase", "split"].includes(node.kind))) {
      addSampleSpreadsheet();
      return;
    }

    const focusId = layerFallbackNode(nodes, layer);
    setManualLayerView(true);
    setSelectedNodeId(focusId);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");

    const layerLogs: Record<Exclude<LayerLabel, "沙盘" | "索引云">, string[]> = {
      任务: ["视图：个人任务", "卡片可拖到不同状态", "项目/甲方/账单已关联", "不是普通列表"],
      项目: ["视图：项目", "按项目金额聚焦", "框选可汇总", "线索继续展开"],
      甲方: ["视图：甲方单位", "客户收入侧", "采购 / 维修业务对接", "供应商独立在成本侧"],
      账单: ["视图：账单", "按甲方汇总应收", "采购 / 维修分业务", "对接项目任务"],
      收入: ["视图：收入", "项目金额高亮", "订单 / 发票 / 回款", "后续支持框选汇总"],
      成本: ["视图：成本", "采购 / 供货 / 拆分", "项目成本线索", "可导入Excel"],
      发票: ["视图：发票", "右键可索引", "可倒推订单", "可生成付款缺口"],
      缺口: ["视图：缺口", "待补齐前置", "待确认拆分", "待生成后置"],
    };
    setLog(layerLogs[layer]);
  };

  const focusProject = (projectId: string) => {
    const project = nodeMap.get(projectId);
    setContextMenu(null);
    setTopTool(null);
    setSelectionIds([]);
    setActiveLayer("项目");
    setManualLayerView(true);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setSelectedNodeId(projectId);
    setLog([
      "视图：项目",
      project?.title ?? "项目节点",
      "项目节点已突出",
      "右侧汇总已更新",
    ]);
  };

  const focusUnit = (unitId: string) => {
    const unit = clientUnits.find((item) => item.id === unitId);
    const unitNode = nodes.find((node) => node.kind === "client" && (!unit || node.title.includes(unit.shortName)));
    const unitBills = BILL_RECORDS.filter((bill) => bill.unitId === unitId);
    setContextMenu(null);
    setTopTool(null);
    setSelectionIds(
      [
        unitNode?.id,
        ...(unit?.projectIds ?? []),
        ...unitBills.map(findBillNodeId),
      ].filter((id): id is string => typeof id === "string" && nodeMap.has(id)),
    );
    setActiveLayer("甲方");
    setManualLayerView(true);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setSelectedNodeId(unitNode?.id ?? "client-xinghe");
    setLog([
      "视图：甲方单位",
      unit?.shortName ?? "甲方",
      "客户收入侧已区分",
      "供应商仍归成本侧",
    ]);
  };

  const focusBill = (billId: string) => {
    const bill = BILL_RECORDS.find((item) => item.id === billId);
    const unit = bill ? clientUnits.find((item) => item.id === bill.unitId) : undefined;
    const unitNode = unit
      ? nodes.find((node) => node.kind === "client" && node.title.includes(unit.shortName))
      : undefined;
    const billNodeId = bill ? findBillNodeId(bill) : "bill-a-procure";
    setContextMenu(null);
    setTopTool(null);
    setSelectionIds(
      [
        unitNode?.id,
        bill?.projectId,
        billNodeId,
      ].filter((id): id is string => typeof id === "string" && nodeMap.has(id)),
    );
    setActiveLayer("账单");
    setManualLayerView(true);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setSelectedNodeId(billNodeId);
    setLog([
      "视图：账单",
      bill?.title ?? "账单节点",
      bill ? `${bill.businessType} · ${bill.status}` : "采购 / 维修",
      bill ? `待收 ${formatAmount(bill.amount - bill.paidAmount)}` : "应收待核对",
    ]);
  };

  const focusTask = (task: WorkTask) => {
    const bill = BILL_RECORDS.find((item) => item.id === task.billId);
    const billNodeId = bill ? findBillNodeId(bill) : task.billId;
    const focusId = nodeMap.has(task.id)
      ? task.id
      : nodeMap.has(billNodeId)
        ? billNodeId
        : nodeMap.has(task.projectId)
          ? task.projectId
          : "invoice-main";
    setContextMenu(null);
    setTopTool(null);
    setActiveLayer("任务");
    setManualLayerView(true);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setSelectionIds([task.projectId, billNodeId, task.id].filter((id) => nodeMap.has(id)));
    setSelectedNodeId(focusId);
    setLog([
      "任务看板",
      task.title,
      `甲方：${clientUnits.find((unit) => unit.id === task.unitId)?.shortName ?? "未识别"}`,
      `影响金额 ${formatAmount(task.amountImpact) || "无金额"}`,
    ]);
  };

  const updateTaskStatus = (taskId: string, status: KanbanStatus) => {
    setTasks((current) =>
      current.map((task) => (task.id === taskId ? { ...task, status } : task)),
    );
    const task = tasks.find((item) => item.id === taskId);
    setLog([
      "任务看板：状态已更新",
      task?.title ?? taskId,
      KANBAN_COLUMNS.find((column) => column.status === status)?.title ?? status,
      "项目/甲方/账单仍保持关联",
    ]);
  };

  const updateQuickTaskUnit = (unitId: string) => {
    setQuickTaskUnitId(unitId);
    const unit = clientUnits.find((item) => item.id === unitId);
    if (unit?.projectIds.length && !unit.projectIds.includes(quickTaskProjectId)) {
      setQuickTaskProjectId(unit.projectIds[0]);
    }
  };

  const createManualTask = () => {
    const title = quickTaskTitle.trim();
    if (!title) {
      setActiveLayer("任务");
      setManualLayerView(true);
      setLog([
        "新建待办",
        "先写一个任务标题",
        "可以绑定甲方与项目",
        "例如：补齐甲方需求订单",
      ]);
      return;
    }

    const unit = clientUnits.find((item) => item.id === quickTaskUnitId) ?? clientUnits[0];
    const project =
      projectOptions.find((item) => item.id === quickTaskProjectId) ??
      projectOptions.find((item) => unit?.projectIds.includes(item.id)) ??
      projectOptions[0];
    if (!unit || !project) return;

    const bill =
      BILL_RECORDS.find((item) => item.unitId === unit.id && item.projectId === project.id) ??
      BILL_RECORDS.find((item) => item.unitId === unit.id) ??
      BILL_RECORDS.find((item) => item.projectId === project.id);
    const newTask: WorkTask = {
      id: agentMessageId("task"),
      title,
      status: "todo",
      priority: quickTaskPriority,
      due: "新建",
      projectId: project.id,
      unitId: unit.id,
      billId: bill?.id ?? "",
      source: "手动待办",
      amountImpact: bill ? bill.amount - bill.paidAmount : 0,
    };

    const taskNode: GraphNode = {
      id: newTask.id,
      kind: "task",
      title: `任务：${title}`,
      subtitle: `${unit.shortName} · ${project.title}`,
      amount: newTask.amountImpact || undefined,
      status: "待办",
      statusTone: "muted",
      x: 350 + (tasks.length % 3) * 88,
      y: 610 + (tasks.length % 2) * 72,
      width: 168,
      height: 64,
    };

    setTasks((current) => [newTask, ...current]);
    setNodes((current) => [...current, taskNode]);
    setDynamicEdges((current) => [
      ...current,
      { from: newTask.id, to: project.id },
      ...(bill ? [{ from: newTask.id, to: findBillNodeId(bill) }] : []),
    ]);
    setQuickTaskTitle("");
    setContextMenu(null);
    setTopTool(null);
    setActiveLayer("任务");
    setManualLayerView(true);
    setActiveScope(null);
    setSelectedNodeId(newTask.id);
    setSelectionIds([newTask.id, project.id, bill ? findBillNodeId(bill) : ""].filter(Boolean));
    setLog([
      "新建待办",
      title,
      `甲方：${unit.shortName}`,
      bill ? `已关联 ${bill.title}` : "暂无账单，后续可导入订单/销货清单补齐",
    ]);
  };

  const addClientPreset = (preset: ClientUnit) => {
    const existing = clientUnits.find((unit) => unit.id === preset.id);
    if (existing) {
      focusUnit(existing.id);
      setQuickTaskUnitId(existing.id);
      setQuickTaskProjectId(existing.projectIds[0] ?? quickTaskProjectId);
      setLog([
        "甲方预设已存在",
        existing.shortName,
        `${existing.businessTypes.join(" / ")} · ${existing.contact}`,
        "已切换到该甲方",
      ]);
      return;
    }

    const nodeId = `client-${preset.id.replace(/^unit-/, "")}`;
    const offset = clientUnits.length - CLIENT_UNITS.length;
    const clientNode: GraphNode = {
      id: nodeId,
      kind: "client",
      title: `甲方单位·${preset.shortName}`,
      subtitle: `${preset.businessTypes.join(" / ")} · ${preset.contact}`,
      status: "预设",
      statusTone: "ok",
      x: 620 + (offset % 3) * 116,
      y: 560 + Math.floor(offset / 3) * 82,
      width: 166,
      height: 66,
    };

    setClientUnits((current) => [...current, preset]);
    setNodes((current) => (current.some((node) => node.id === nodeId) ? current : [...current, clientNode]));
    setDynamicEdges((current) => {
      const next = [...current];
      preset.projectIds.forEach((projectId) => {
        if (!next.some((edge) => edge.from === nodeId && edge.to === projectId)) {
          next.push({ from: nodeId, to: projectId });
        }
      });
      return next;
    });
    setQuickTaskUnitId(preset.id);
    setQuickTaskProjectId(preset.projectIds[0] ?? quickTaskProjectId);
    setContextMenu(null);
    setTopTool(null);
    setActiveLayer("甲方");
    setManualLayerView(true);
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setSelectedNodeId(nodeId);
    setSelectionIds([nodeId, ...preset.projectIds]);
    setLog([
      "已添加甲方预设",
      preset.shortName,
      `${preset.businessTypes.join(" / ")} · ${preset.contact}`,
      "可直接用于新建待办",
    ]);
  };

  const createClientPreset = (draft: ClientPresetDraft) => {
    const shortName = draft.shortName.trim();
    const contact = draft.contact.trim() || "待录入";
    const projectIds = draft.projectIds.filter((projectId) =>
      projectOptions.some((project) => project.id === projectId),
    );
    if (!shortName || !projectIds.length) {
      setLog([
        "甲方预设",
        shortName ? "请选择关联项目" : "请先填写单位简称",
        "保存后会自动加入沙盘",
        "也可用于新建待办",
      ]);
      return;
    }

    const duplicatePreset = clientPresets.find(
      (preset) => normalizeSearchText(preset.shortName) === normalizeSearchText(shortName),
    );
    const duplicateUnit = clientUnits.find(
      (unit) => normalizeSearchText(unit.shortName) === normalizeSearchText(shortName),
    );
    const existing = duplicatePreset ?? duplicateUnit;
    if (existing) {
      if (!duplicatePreset) {
        setClientPresets((current) => [existing, ...current]);
      }
      addClientPreset(existing);
      setLog([
        "甲方预设已存在",
        existing.shortName,
        `${existing.businessTypes.join(" / ")} · ${existing.contact}`,
        "已切换到该甲方",
      ]);
      return;
    }

    const preset: ClientUnit = {
      id: customClientPresetId(shortName),
      name: draft.name.trim() || shortName,
      shortName,
      contact,
      businessTypes: draft.businessTypes.length ? draft.businessTypes : ["采购"],
      projectIds,
    };

    setClientPresets((current) => [preset, ...current]);
    addClientPreset(preset);
  };

  const runAgentCommand = (rawCommand = agentCommand, mode: AgentInputMode = agentInputMode) => {
    const command = rawCommand.trim();
    if (!command) return;

    const normalized = normalizeSearchText(command);
    const matches = findSearchMatches(nodes, command);
    const invoice =
      matches.find((node) => node.kind === "invoice") ??
      (selectedNode.kind === "invoice" ? selectedNode : nodeMap.get("invoice-main"));
    const primaryMatch = matches[0];
    let reply = "我先把这句话当成线索搜索，已在沙盘里标出最接近的节点。";
    let nextPlan: AgentPlan = {
      intent: "线索搜索",
      target: primaryMatch?.title ?? "沙盘全局",
      action: "高亮最接近的文件节点",
      next: ["继续补充关键词", "投放新文件", "右键发票索引"],
      confidence: primaryMatch ? "中" : "低",
    };

    setAgentCommand(command);
    setAgentInputMode(mode);
    setTopTool("agent");
    setContextMenu(null);
    setActiveScope(null);

    if (normalized.includes("任务") || normalized.includes("看板") || normalized.includes("待办")) {
      setActiveLayer("任务");
      setManualLayerView(true);
      setSelectedNodeId("task-contract-a");
      reply = "已打开个人任务看板，任务卡会同时显示项目、甲方单位和对应账单。";
      nextPlan = {
        intent: "任务看板",
        target: "个人工作项",
        action: "切换到可拖拽任务看板",
        next: ["拖动任务状态", "查看甲方账单", "聚焦项目节点"],
        confidence: "高",
      };
    } else if (normalized.includes("业务流程") || normalized.includes("主流程") || normalized.includes("销货清单") || normalized.includes("党委")) {
      const generated = buildDefaultBusinessWorkflow();
      setWorkflowSteps(generated);
      setWorkflowEditing(false);
      setWorkflowExportText("");
      setActiveLayer("任务");
      setManualLayerView(true);
      setSelectedNodeId("task-contract-a");
      reply = "已把你的业务主流程固化为默认链路，并同步到工作流与任务看板。";
      nextPlan = {
        intent: "业务主流程",
        target: "甲方需求到甲方支付",
        action: `生成 ${generated.length} 个主流程节点`,
        next: ["补党委审批", "跟供应商发票付款", "催甲方签收销货清单"],
        confidence: "高",
      };
    } else if (normalized.includes("甲方") || normalized.includes("客户")) {
      focusUnit("unit-xinghe");
      setTopTool("agent");
      reply = "已切到甲方单位视图：客户/甲方只承载订单、维修、账单和回款；供应商仍留在采购成本侧。";
      nextPlan = {
        intent: "甲方对接",
        target: "星河商业",
        action: "打开客户收入侧账单和任务",
        next: ["查看采购账单", "查看维修账单", "切到供应商成本"],
        confidence: "高",
      };
    } else if (normalized.includes("账单") || normalized.includes("应收") || normalized.includes("回款") || normalized.includes("维修")) {
      focusBill(normalized.includes("维修") ? "bill-b-repair" : "bill-a-procure");
      setTopTool("agent");
      reply = "已打开账单视图，采购和维修账单按甲方单位归集，并反向连接项目任务。";
      nextPlan = {
        intent: "账单对接",
        target: normalized.includes("维修") ? "B项目维修账单" : "A项目采购账单",
        action: "聚焦甲方应收账单",
        next: ["催甲方确认", "补开发票", "查看关联任务"],
        confidence: "高",
      };
    } else if (normalized.includes("发票") && (normalized.includes("倒推") || normalized.includes("订单"))) {
      const focus = invoice ?? primaryMatch;
      if (focus) {
        const generated = buildWorkflowFromContext(intakeResult, focus);
        const missingCount = generated.filter((step) => step.status === "missing").length;
        setWorkflowSteps(generated);
        setWorkflowEditing(false);
        setWorkflowExportText("");
        setSelectedNodeId(focus.id);
        setActiveLayer("发票");
        setManualLayerView(true);
        reply = `已锁定 ${focus.title}，并生成 ${generated.length} 个倒推工作项，${missingCount} 项需要补齐。`;
        nextPlan = {
          intent: "供应商发票倒推",
          target: focus.title,
          action: `生成 ${generated.length} 个工作流节点`,
          next: ["补采购记录", "核对党委审批", "生成支付供应商任务"],
          confidence: "高",
        };
      }
    } else if (normalized.includes("供应商")) {
      setActiveLayer("成本");
      setManualLayerView(true);
      setSelectedNodeId("supplier-a");
      reply = "已切到供应商成本侧：供应商只关联采购、供货、供应商发票和我方付款，不再和甲方账单混在一起。";
      nextPlan = {
        intent: "供应商成本",
        target: "供应商甲",
        action: "聚焦采购/供货成本线索",
        next: ["导入采购记录", "拆分多项目采购", "回写项目成本"],
        confidence: "高",
      };
    } else if (
      normalized.includes("工作流") ||
      normalized.includes("流程") ||
      normalized.includes("前置") ||
      normalized.includes("缺口") ||
      normalized.includes("补齐")
    ) {
      const generated = buildWorkflowFromContext(intakeResult, selectedNode);
      const missingCount = generated.filter((step) => step.status === "missing").length;
      setWorkflowSteps(generated);
      setWorkflowEditing(false);
      setWorkflowExportText("");
      setActiveLayer(missingCount ? "缺口" : "沙盘");
      setManualLayerView(true);
      reply = `已按当前节点生成工作流，发现 ${missingCount} 项前置或缺失文件。`;
      nextPlan = {
        intent: "生成补齐工作流",
        target: selectedNode.title,
        action: `识别 ${missingCount} 项待补齐`,
        next: ["编辑工作流", "导出JSON", "继续上传缺失文件"],
        confidence: "高",
      };
    } else if (
      normalized.includes("索引") ||
      normalized.includes("同项目") ||
      normalized.includes("本月") ||
      normalized.includes("供应商") ||
      normalized.includes("付款")
    ) {
      const scope: IndexScope = normalized.includes("本月")
        ? "month"
        : normalized.includes("供应商")
          ? "supplier"
          : normalized.includes("付款")
            ? "missing"
            : "project";
      applyIndex(scope, invoice?.id ?? "invoice-main");
      setActiveLayer("索引云");
      reply = `已执行${DATASETS[scope].trigger}，索引云按金额权重展开。`;
      nextPlan = {
        intent: DATASETS[scope].title,
        target: invoice?.title ?? "发票节点",
        action: "生成金额权重索引云",
        next: ["按金额查看气泡", "打开缺口视图", "继续供应商索引"],
        confidence: "高",
      };
    } else if (normalized.includes("采购") || normalized.includes("拆分") || normalized.includes("分摊")) {
      if (!nodes.some((node) => ["purchase", "split"].includes(node.kind))) {
        addSampleSpreadsheet();
      }
      setActiveLayer("成本");
      setManualLayerView(true);
      reply = "已进入采购/成本视图，并准备按项目辅助拆分供应商供货或采购明细。";
      nextPlan = {
        intent: "采购拆分",
        target: "采购/供应商线索",
        action: "切换成本视图并准备项目拆分",
        next: ["导入采购Excel", "核对项目归属", "生成成本汇总"],
        confidence: "中",
      };
    } else if (
      normalized.includes("利润") ||
      normalized.includes("收入") ||
      normalized.includes("成本") ||
      normalized.includes("项目汇总")
    ) {
      const project = matches.find((node) => node.kind === "project") ?? nodeMap.get("project-a");
      if (project) {
        focusProject(project.id);
        setTopTool("agent");
        setSelectionIds(collectProjectSelectionIds(project.id, nodes, edges));
        reply = `已聚焦 ${project.title}，右侧可以查看收入线索、成本线索和下一步。`;
        nextPlan = {
          intent: "项目利润汇总",
          target: project.title,
          action: "聚焦项目并计算收入/成本/利润",
          next: ["框选更多节点", "补齐未拆分采购", "导出项目汇总"],
          confidence: "高",
        };
      }
    } else if (primaryMatch) {
      setSelectedNodeId(primaryMatch.id);
      setActiveLayer(layerForNodeKind(primaryMatch.kind));
      setManualLayerView(true);
      reply = `已找到 ${primaryMatch.title}，类型是${kindLabel(primaryMatch.kind)}。`;
      nextPlan = {
        intent: "节点定位",
        target: primaryMatch.title,
        action: "聚焦命中文件节点",
        next: ["生成上下文索引", "查看当前节点详情", "继续倒推流程"],
        confidence: "中",
      };
    } else {
      setManualLayerView(false);
      reply = "暂时没有命中节点，可以先投放文件，或把指令说得更像文件名、项目名、金额、供应商。";
      nextPlan = {
        intent: "未命中",
        target: "沙盘全局",
        action: "等待更多线索",
        next: ["上传文件", "输入项目名", "输入供应商/金额"],
        confidence: "低",
      };
    }

    setAgentPlan(nextPlan);
    setLog([
      mode === "voice" ? "Agent：语音指令" : "Agent：文字指令",
      command,
      reply,
      "可继续追问",
    ]);
    pushAgentMessages([
      { id: agentMessageId("user"), role: "user", text: command },
      { id: agentMessageId("agent"), role: "agent", text: reply },
    ]);
  };

  const startAgentVoice = () => {
    const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    setAgentInputMode("voice");
    setTopTool("agent");

    if (!SpeechRecognition) {
      const fallbackCommand = "帮我找到A项目发票，并倒推出对应订单";
      setAgentCommand(fallbackCommand);
      runAgentCommand(fallbackCommand, "voice");
      setLog(["Agent：语音指令", "当前浏览器不支持听写", "已填入示例指令", "可手动修改"]);
      return;
    }

    speechRecognitionRef.current?.stop();
    const recognition = new SpeechRecognition();
    recognition.lang = "zh-CN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const transcript = result?.[0]?.transcript?.trim();
      if (transcript) {
        setAgentCommand(transcript);
        runAgentCommand(transcript, "voice");
      }
    };
    recognition.onerror = () => {
      setAgentListening(false);
      setLog(["Agent：语音指令", "听写失败", "可切换文字输入", "浏览器权限可能未开启"]);
    };
    recognition.onend = () => setAgentListening(false);
    speechRecognitionRef.current = recognition;

    try {
      recognition.start();
      setAgentListening(true);
      setLog(["Agent：语音指令", "正在听写", "说出项目/文件/动作", "自动转文字执行"]);
    } catch {
      setAgentListening(false);
      setLog(["Agent：语音指令", "听写未启动", "请检查麦克风权限", "可改用文字输入"]);
    }
  };

  const stopAgentVoice = () => {
    speechRecognitionRef.current?.stop();
    setAgentListening(false);
    setLog(["Agent：语音指令", "已停止听写", "文字指令仍可使用", "继续调度沙盘"]);
  };

  const clearCloud = () => {
    setNodes((current) => current.filter((node) => node.kind !== "cloud"));
    setActiveScope(null);
    setActiveIndexAnchorId("invoice-main");
    setManualLayerView(false);
    setSelectedNodeId("invoice-main");
    setLog(["线索：A项目", "线索：供应商甲", "线索：2026年5月", "线索：¥12,800"]);
  };

  const openTopTool = (tool: Exclude<TopTool, null>) => {
    setContextMenu(null);
    setTopTool((current) => (current === tool ? null : tool));
    if (tool === "model") {
      setLog(["AI模型配置", "DeepSeek / Ollama", "云端API / 本地模型", "文件策略可控"]);
      return;
    }
    if (tool === "agent") {
      setLog(["Agent助手", "文字指令", "语音指令", "可调度搜索/索引/流程"]);
      return;
    }
    setLog(["图谱：Local graph", `${nodes.length}个节点`, `${edges.length}条关系`, "本地优先"]);
  };

  const generateWorkflow = () => {
    const generated =
      selectedNode.kind === "project" || selectedNode.kind === "task"
        ? buildDefaultBusinessWorkflow()
        : buildWorkflowFromContext(intakeResult, selectedNode);
    const missingCount = generated.filter((step) => step.status === "missing").length;
    setWorkflowSteps(generated);
    setWorkflowEditing(false);
    setWorkflowExportText("");
    setManualLayerView(true);
    setActiveLayer(missingCount ? "缺口" : "沙盘");
    setLog([
      "工作流：已生成",
      `${generated.length}个节点`,
      `${missingCount}项待补齐`,
      "可编辑 / 导出",
    ]);
  };

  const importWorkflowFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      const steps = normalizeWorkflowSteps(parsed);
      if (!steps.length) throw new Error("empty workflow");
      setWorkflowSteps(steps);
      setWorkflowEditing(false);
      setWorkflowExportText("");
      setLog(["工作流：已导入", file.name, `${steps.length}个节点`, "可继续编辑"]);
    } catch {
      setLog(["工作流导入失败", "需要JSON", "支持 steps 数组", "保留当前流程"]);
    }
  };

  const exportWorkflow = () => {
    const payload = {
      name: "赛博office工作流",
      exportedAt: new Date().toISOString(),
      steps: workflowSteps,
    };
    setWorkflowExportText(JSON.stringify(payload, null, 2));
    setLog(["工作流：已导出", `${workflowSteps.length}个节点`, `${workflowMissingCount}项待补齐`, "JSON"]);
  };

  const updateWorkflowStep = (id: string, patch: Partial<WorkflowStep>) => {
    setWorkflowExportText("");
    setWorkflowSteps((current) =>
      current.map((step) => (step.id === id ? { ...step, ...patch } : step)),
    );
  };

  const addWorkflowStep = () => {
    setWorkflowExportText("");
    setWorkflowEditing(true);
    setWorkflowSteps((current) => [
      ...current,
      {
        id: workflowId("wf-manual"),
        title: "新工作项",
        owner: "待定",
        status: "next",
        fileHint: "待补充文件",
      },
    ]);
  };

  const removeWorkflowStep = (id: string) => {
    setWorkflowExportText("");
    setWorkflowSteps((current) => current.filter((step) => step.id !== id));
  };

  return (
    <div
      className="app-shell"
      onClick={() => {
        setContextMenu(null);
        setTopTool(null);
      }}
    >
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" />
          <div>
            <strong>cyber office</strong>
            <span>自由业务沙盘</span>
          </div>
        </div>
        <form
          className={`command ${searchActive ? "searching" : ""}`}
          onClick={(event) => event.stopPropagation()}
          onSubmit={runSearch}
        >
          <Search size={15} />
          <input
            aria-label="索引搜索"
            onChange={handleSearchChange}
            onKeyDown={(event) => {
              if (event.key === "Escape") clearSearch();
            }}
            placeholder={commandHint}
            value={searchQuery}
          />
          {searchActive && <span className="command-count">{searchMatches.length}命中</span>}
          {searchActive && (
            <button className="command-clear" onClick={clearSearch} type="button">
              清空
            </button>
          )}
        </form>
        <div className="model-row">
          <button
            className={`model-chip ${topTool === "model" ? "active" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              openTopTool("model");
            }}
            type="button"
          >
            AI模型配置
          </button>
          <button
            className={`model-chip ${topTool === "agent" ? "active" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              openTopTool("agent");
            }}
            type="button"
          >
            Agent助手
          </button>
          <button
            className={`model-chip ${topTool === "graph" ? "active" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              openTopTool("graph");
            }}
            type="button"
          >
            Local graph
          </button>
        </div>
      </header>

      {topTool && (
        <TopToolPanel
          agentCommand={agentCommand}
          agentInputMode={agentInputMode}
          agentListening={agentListening}
          agentMessages={agentMessages}
          agentPlan={agentPlan}
          aiModelConfig={aiModelConfig}
          edgeCount={edges.length}
          nodeCount={nodes.length}
          onAgentCommandChange={setAgentCommand}
          onAgentInputModeChange={setAgentInputMode}
          onAgentRun={runAgentCommand}
          onAgentStartVoice={startAgentVoice}
          onAgentStopVoice={stopAgentVoice}
          onAIModelConfigChange={updateAIModelConfig}
          onAIModelDraft={draftAIModelStrategy}
          onAIModelProbe={probeAIModel}
          tool={topTool}
        />
      )}

      <main className="workspace">
        <aside className="rail">
          {layers.map(({ label, icon: Icon }) => (
            <button
              aria-pressed={activeLayer === label}
              className={`layer-button ${activeLayer === label ? "active" : ""}`}
              key={label}
              onClick={(event) => {
                event.stopPropagation();
                handleLayerSelect(label);
              }}
              type="button"
            >
              <Icon size={17} />
              <span>{label}</span>
            </button>
          ))}
        </aside>

        <section
          className={`sandbox ${selectionDrag ? "selecting" : ""}`}
          onPointerCancel={completeSandboxSelection}
          onPointerDown={handleSandboxPointerDown}
          onPointerMove={handleSandboxPointerMove}
          onPointerUp={completeSandboxSelection}
          ref={canvasRef}
        >
          <div className="concept-hero" aria-label="cyber office">
            <h1>cyber office</h1>
            <p>自由线索串联所有文件</p>
          </div>

          <IntakeDock
            fileInputRef={fileInputRef}
            isDraggingDock={Boolean(intakeDockDrag)}
            isDraggingFiles={isDraggingFiles}
            onDragState={setIsDraggingFiles}
            onDrop={handleDrop}
            onFileInput={handleFileInput}
            onPointerDown={handleIntakeDockPointerDown}
            onPointerMove={handleIntakeDockPointerMove}
            onPointerUp={handleIntakeDockPointerUp}
            onPickFiles={() => fileInputRef.current?.click()}
            onPreset={(preset) => addIntakeResult(preset.kind, preset.fileName)}
            onSampleSheet={addSampleSpreadsheet}
            position={intakeDockPosition}
          />

          <svg className="edge-layer" aria-hidden="true">
            {edges.map((edge, index) => {
              const from = nodeMap.get(edge.from);
              const to = nodeMap.get(edge.to);
              if (!from || !to) return null;
              return (
                <path
                  className={`edge ${edge.active ? "active" : ""}`}
                  d={edgePath(from, to)}
                  key={`${edge.from}-${edge.to}-${index}`}
                />
              );
            })}
          </svg>

          <div className="soft-selection" />

          {selectionBox && <div className="selection-marquee" style={selectionBoxStyle(selectionBox)} />}

          {nodes.map((node) => (
            <GraphBubble
              dimmed={
                selectionActive
                  ? !selectionIdSet.has(node.id)
                  : searchActive
                  ? !searchMatchIds.has(node.id)
                  : activeLayer !== "沙盘" && !nodeMatchesLayer(node, activeLayer)
              }
              dragging={dragState?.id === node.id}
              emphasized={
                selectionActive
                  ? selectionIdSet.has(node.id)
                  : searchActive
                  ? searchMatchIds.has(node.id)
                  : activeLayer !== "沙盘" && nodeMatchesLayer(node, activeLayer)
              }
              key={node.id}
              node={node}
              onContextMenu={openContextMenu}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              projectFocused={activeLayer === "项目" && node.kind === "project"}
              searchMatched={searchActive && searchMatchIds.has(node.id)}
              selectionHit={selectionIdSet.has(node.id)}
              selected={selectedNodeId === node.id}
            />
          ))}

          {contextMenu && (
            <ContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              onRun={runIndex}
            />
          )}
        </section>

        {activeLayer === "任务" && (
          <TaskKanbanBoard
            bills={BILL_RECORDS}
            newTaskPriority={quickTaskPriority}
            newTaskProjectId={quickTaskProjectId}
            newTaskTitle={quickTaskTitle}
            newTaskUnitId={quickTaskUnitId}
            nodeMap={nodeMap}
            onBillSelect={focusBill}
            onNewTaskPriorityChange={setQuickTaskPriority}
            onNewTaskProjectChange={setQuickTaskProjectId}
            onNewTaskTitleChange={setQuickTaskTitle}
            onNewTaskUnitChange={updateQuickTaskUnit}
            onTaskCreate={createManualTask}
            onTaskFocus={focusTask}
            onTaskStatusChange={updateTaskStatus}
            projects={projectOptions}
            tasks={tasks}
            units={clientUnits}
          />
        )}

        <aside className="inspector">
          <section className="panel">
            <div className="panel-title">
              <BrainCircuit size={17} />
              <h2>
                {activeLayer === "项目"
                  ? "项目总览"
                  : intakeResult?.title ?? activeDataset?.title ?? "上下文索引"}
              </h2>
            </div>
            <p>
              {activeLayer === "项目" && activeProjectSummary
                ? `${activeProjectSummary.title} 已聚焦，右侧可查看金额、线索和待补齐项。`
                : intakeResult?.summary ??
                  activeDataset?.subtitle ??
                  "右键发票文件，选择同项目、本月、同供应商或缺付款凭证索引。"}
            </p>
          </section>

          {selectionActive && (
            <SelectionSummaryPanel
              exportText={selectionExportText}
              nodes={selectionNodes}
              onClear={() => setSelectionIds([])}
              summary={selectionSummary}
            />
          )}

          {(activeLayer === "项目" || selectedNode.kind === "project") && (
            <ProjectSummaryPanel
              activeId={activeProjectSummary?.id ?? selectedNodeId}
              onSelect={focusProject}
              summaries={projectSummaries}
            />
          )}

          {(["甲方", "账单", "任务"].includes(activeLayer) ||
            ["client", "bill", "repair", "task"].includes(selectedNode.kind)) && (
            <UnitBillPanel
              activeBillId={selectedNodeId}
              activeUnitId={activeUnitSummary?.unit.id}
              clientPresets={clientPresets}
              onClientPreset={addClientPreset}
              onClientPresetCreate={createClientPreset}
              onBillSelect={focusBill}
              onUnitSelect={focusUnit}
              projects={projectOptions}
              summaries={unitBillSummaries}
            />
          )}

          <section className="panel">
            <div className="panel-title">
              <WandSparkles size={17} />
              <h2>线索抽取</h2>
            </div>
            {intakeResult ? (
              <>
                <div className="source-file">{intakeResult.source}</div>
                {intakeResult.mode && <div className="parse-mode">{intakeResult.mode}</div>}
                <ClueChips items={intakeResult.clues} />
                <MiniList icon="缺" items={intakeResult.gaps} tone="warn" />
                <MiniList icon="后" items={intakeResult.next} tone="ok" />
                <button className="ghost-button" onClick={clearImported} type="button">
                  清理导入线索
                </button>
              </>
            ) : (
              <p>把甲方订单、资金审批表、党委审批、采购记录、供应商发票、支付凭证、提货/交付、销货清单、我方发票或回款凭证丢进沙盘，系统会生成前置缺口和后置流程。</p>
            )}
          </section>

          <WorkflowPanel
            editing={workflowEditing}
            exportText={workflowExportText}
            inputRef={workflowInputRef}
            missingCount={workflowMissingCount}
            onAddStep={addWorkflowStep}
            onExport={exportWorkflow}
            onGenerate={generateWorkflow}
            onImport={importWorkflowFile}
            onPickImport={() => workflowInputRef.current?.click()}
            onRemoveStep={removeWorkflowStep}
            onToggleEditing={() => setWorkflowEditing((current) => !current)}
            onUpdateStep={updateWorkflowStep}
            steps={workflowSteps}
          />

          <section className="panel">
            <Metric label="当前节点" value={selectedNode.title} />
            <Metric label="金额" value={formatAmount(selectedNode.amount) || "无金额"} />
            <Metric label="状态" value={selectedNode.status ?? "已关联"} />
            <Metric label="类型" value={kindLabel(selectedNode.kind)} />
          </section>

          <section className="panel">
            <div className="panel-title">
              <Sparkles size={17} />
              <h2>索引结果</h2>
            </div>
            <p>
              {activeDataset
                ? `${activeDataset.items.length} 个结果。气泡大小只按金额计算，状态只做角标。`
                : "暂无索引云。"}
            </p>
            {activeDataset && (
              <button className="ghost-button" onClick={clearCloud} type="button">
                清空索引云
              </button>
            )}
          </section>
        </aside>
      </main>

      <footer className="statusbar">
        <div>
          {log.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <strong>金额权重 · 状态角标 · 全节点可拖拽</strong>
      </footer>
    </div>
  );
}

function IntakeDock({
  fileInputRef,
  isDraggingDock,
  isDraggingFiles,
  onDragState,
  onDrop,
  onFileInput,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPickFiles,
  onPreset,
  onSampleSheet,
  position,
}: {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isDraggingDock: boolean;
  isDraggingFiles: boolean;
  onDragState: (active: boolean) => void;
  onDrop: (event: React.DragEvent<HTMLDivElement>) => void;
  onFileInput: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onPickFiles: () => void;
  onPreset: (preset: IntakePreset) => void;
  onSampleSheet: () => void;
  position: IntakeDockPosition;
}) {
  return (
    <div
      className={`intake-dock ${isDraggingFiles ? "dragging-files" : ""} ${
        isDraggingDock ? "dragging-dock" : ""
      }`}
      onClick={(event) => event.stopPropagation()}
      onDragEnter={(event) => {
        event.preventDefault();
        onDragState(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        onDragState(false);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{
        left: position.x,
        top: position.y,
      }}
    >
      <div className="intake-head">
        <span>
          <Upload size={15} />
        </span>
        <div>
          <strong>投放文件</strong>
          <small>本地模拟抽取线索</small>
        </div>
      </div>
      <button className="drop-line" onClick={onPickFiles} type="button">
        拖入 word / excel / pdf / 图片，或点击选择
      </button>
      <div className="preset-row">
        {INTAKE_PRESETS.map((preset) => (
          <button key={preset.kind} onClick={() => onPreset(preset)} type="button">
            {preset.label}
          </button>
        ))}
        <button className="sample-sheet" onClick={onSampleSheet} type="button">
          Excel样表
        </button>
      </div>
      <input
        accept=".doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.pdf"
        hidden
        multiple
        onChange={onFileInput}
        ref={fileInputRef}
        type="file"
      />
    </div>
  );
}

function TopToolPanel({
  agentCommand,
  agentInputMode,
  agentListening,
  agentMessages,
  agentPlan,
  aiModelConfig,
  edgeCount,
  nodeCount,
  onAgentCommandChange,
  onAgentInputModeChange,
  onAgentRun,
  onAgentStartVoice,
  onAgentStopVoice,
  onAIModelConfigChange,
  onAIModelDraft,
  onAIModelProbe,
  tool,
}: {
  agentCommand: string;
  agentInputMode: AgentInputMode;
  agentListening: boolean;
  agentMessages: AgentMessage[];
  agentPlan: AgentPlan;
  aiModelConfig: AIModelConfig;
  edgeCount: number;
  nodeCount: number;
  onAgentCommandChange: (value: string) => void;
  onAgentInputModeChange: (mode: AgentInputMode) => void;
  onAgentRun: (command?: string, mode?: AgentInputMode) => void;
  onAgentStartVoice: () => void;
  onAgentStopVoice: () => void;
  onAIModelConfigChange: (patch: Partial<AIModelConfig>) => void;
  onAIModelDraft: () => void;
  onAIModelProbe: () => void;
  tool: Exclude<TopTool, null>;
}) {
  const isModel = tool === "model";
  const isAgent = tool === "agent";
  const modelStatus =
    aiModelConfig.mode === "cloud"
      ? aiModelConfig.apiKey.trim()
        ? "云端就绪"
        : "等待 Key"
      : "本地优先";
  const title = isModel ? "AI 模型配置" : isAgent ? "Agent 助手" : "Local graph";
  const Icon = isModel ? BrainCircuit : isAgent ? Bot : Network;

  return (
    <div
      className={`top-tool-panel ${isModel ? "model-panel" : ""} ${isAgent ? "agent-panel" : ""}`}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="tool-panel-head">
        <div className="panel-title">
          <Icon size={17} />
          <h2>{title}</h2>
        </div>
        {isModel && <span className="tool-status">{modelStatus}</span>}
        {isAgent && (
          <span className={`tool-status ${agentListening ? "listening" : ""}`}>
            {agentListening ? "听写中" : "待命"}
          </span>
        )}
      </div>
      {isModel ? (
        <>
          <p>统一配置 DeepSeek、Ollama 或云端 API，供线索抽取、缺口判断、项目拆分和 Agent 调度使用。</p>
          <div className="model-segment" aria-label="AI模型模式">
            <button
              className={aiModelConfig.mode === "local" ? "active" : ""}
              onClick={() => onAIModelConfigChange({ mode: "local" })}
              type="button"
            >
              本地模型
            </button>
            <button
              className={aiModelConfig.mode === "cloud" ? "active" : ""}
              onClick={() => onAIModelConfigChange({ mode: "cloud" })}
              type="button"
            >
              云端 API
            </button>
          </div>
          <div className="model-config-grid">
            <label className="config-field">
              <span>{aiModelConfig.mode === "cloud" ? "API 地址" : "Ollama 地址"}</span>
              <input
                onChange={(event) => onAIModelConfigChange({ endpoint: event.currentTarget.value })}
                value={aiModelConfig.endpoint}
              />
            </label>
            <label className="config-field">
              <span>模型</span>
              <input
                onChange={(event) => onAIModelConfigChange({ model: event.currentTarget.value })}
                value={aiModelConfig.model}
              />
            </label>
            {aiModelConfig.mode === "cloud" && (
              <label className="config-field config-field-wide">
                <span>API Key</span>
                <input
                  onChange={(event) => onAIModelConfigChange({ apiKey: event.currentTarget.value })}
                  placeholder="sk-..."
                  type="password"
                  value={aiModelConfig.apiKey}
                />
              </label>
            )}
            <label className="config-field config-field-wide">
              <span>文件策略</span>
              <select
                onChange={(event) =>
                  onAIModelConfigChange({ filePolicy: event.currentTarget.value as AIModelFilePolicy })
                }
                value={aiModelConfig.filePolicy}
              >
                <option value="local-first">本地优先</option>
                <option value="metadata-only">仅上传元数据</option>
                <option value="manual-review">人工确认</option>
              </select>
            </label>
          </div>
          <div className="model-note">API Key 只保存在当前会话，端点、模型和文件策略会记在本机浏览器。</div>
          <div className="model-capabilities">
            <span>线索抽取</span>
            <span>缺口判断</span>
            <span>项目拆分</span>
            <span>Agent 调度</span>
            <span>供应商发票倒推审批</span>
          </div>
          <div className="tool-actions">
            <button onClick={onAIModelProbe} type="button">
              测试连接
            </button>
            <button className="primary" onClick={onAIModelDraft} type="button">
              生成整理策略
            </button>
          </div>
        </>
      ) : isAgent ? (
        <>
          <p>用自然语言直接调度沙盘：找文件、索引同类、倒推审批、生成主流程、聚焦项目利润。</p>
          <div className="agent-mode" aria-label="Agent输入模式">
            <button
              className={agentInputMode === "text" ? "active" : ""}
              onClick={() => onAgentInputModeChange("text")}
              type="button"
            >
              <MessageSquareText size={14} />
              文字
            </button>
            <button
              className={agentInputMode === "voice" ? "active" : ""}
              onClick={() => onAgentInputModeChange("voice")}
              type="button"
            >
              {agentListening ? <MicOff size={14} /> : <Mic size={14} />}
              语音
            </button>
          </div>
          <div className="agent-plan">
            <div>
              <span>识别意图</span>
              <strong>{agentPlan.intent}</strong>
            </div>
            <div>
              <span>目标线索</span>
              <strong>{agentPlan.target}</strong>
            </div>
            <div>
              <span>执行动作</span>
              <strong>{agentPlan.action}</strong>
            </div>
            <div>
              <span>置信度</span>
              <strong>{agentPlan.confidence}</strong>
            </div>
          </div>
          <div className="agent-input">
            <textarea
              aria-label="Agent指令"
              onChange={(event) => onAgentCommandChange(event.currentTarget.value)}
              placeholder="例如：生成甲方需求到甲方支付的业务主流程"
              value={agentCommand}
            />
            {agentInputMode === "voice" ? (
              <button
                aria-label={agentListening ? "停止语音听写" : "开始语音听写"}
                className={`agent-send ${agentListening ? "recording" : ""}`}
                onClick={agentListening ? onAgentStopVoice : onAgentStartVoice}
                type="button"
              >
                {agentListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            ) : (
              <button
                aria-label="发送Agent指令"
                className="agent-send"
                onClick={() => onAgentRun()}
                type="button"
              >
                <SendHorizontal size={16} />
              </button>
            )}
          </div>
          <div className="agent-quick-actions">
            {[
              "帮我找到A项目供应商发票，并倒推出审批与支付",
              "索引同项目发票，按金额显示",
              "生成甲方需求到甲方支付的业务主流程",
              "框选A项目看收入成本利润",
            ].map((prompt) => (
              <button key={prompt} onClick={() => onAgentRun(prompt, "text")} type="button">
                {prompt}
              </button>
            ))}
          </div>
          <div className="agent-next">
            {agentPlan.next.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <div className="agent-dialogue">
            {agentMessages.map((message) => (
              <div className={`agent-message ${message.role}`} key={message.id}>
                <span>{message.role === "user" ? "你" : "Agent"}</span>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <p>沙盘关系图在浏览器本地运行，后续可切到 IndexedDB 持久化、节点导出和向量索引。</p>
          <div className="tool-grid">
            <span>节点</span>
            <strong>{nodeCount}</strong>
            <span>关系</span>
            <strong>{edgeCount}</strong>
            <span>存储</span>
            <strong>当前会话</strong>
          </div>
        </>
      )}
    </div>
  );
}

function SelectionSummaryPanel({
  exportText,
  nodes,
  onClear,
  summary,
}: {
  exportText: string;
  nodes: GraphNode[];
  onClear: () => void;
  summary: SelectionSummary;
}) {
  const exportHref = exportText
    ? `data:application/json;charset=utf-8,${encodeURIComponent(exportText)}`
    : "";

  return (
    <section className="panel selection-panel">
      <div className="panel-title">
        <CircleDollarSign size={17} />
        <h2>框选汇总</h2>
      </div>
      <div className="selection-rollup">
        <span>{summary.count}个节点</span>
        <span>{summary.projectCount}个项目</span>
        <span>{summary.gapCount}项待补齐</span>
      </div>
      <Metric label="收入线索" value={formatAmount(summary.incomeAmount) || "无金额"} />
      <Metric label="成本线索" value={formatAmount(summary.costAmount) || "无金额"} />
      <Metric label="项目金额" value={formatAmount(summary.projectAmount) || "无金额"} />
      <Metric label="预计利润" value={formatAmount(summary.profitAmount) || "无金额"} />
      <div className="selection-node-list">
        {nodes.slice(0, 5).map((node) => (
          <span key={node.id}>
            <strong>{node.title}</strong>
            <small>{kindLabel(node.kind)}</small>
          </span>
        ))}
      </div>
      <div className="selection-actions">
        <a download="cyber-office-selection.json" href={exportHref}>
          导出选区
        </a>
        <button onClick={onClear} type="button">
          清空框选
        </button>
      </div>
    </section>
  );
}

function TaskKanbanBoard({
  bills,
  newTaskPriority,
  newTaskProjectId,
  newTaskTitle,
  newTaskUnitId,
  nodeMap,
  onBillSelect,
  onNewTaskPriorityChange,
  onNewTaskProjectChange,
  onNewTaskTitleChange,
  onNewTaskUnitChange,
  onTaskCreate,
  onTaskFocus,
  onTaskStatusChange,
  projects,
  tasks,
  units,
}: {
  bills: BillRecord[];
  newTaskPriority: TaskPriority;
  newTaskProjectId: string;
  newTaskTitle: string;
  newTaskUnitId: string;
  nodeMap: Map<string, GraphNode>;
  onBillSelect: (billId: string) => void;
  onNewTaskPriorityChange: (priority: TaskPriority) => void;
  onNewTaskProjectChange: (projectId: string) => void;
  onNewTaskTitleChange: (title: string) => void;
  onNewTaskUnitChange: (unitId: string) => void;
  onTaskCreate: () => void;
  onTaskFocus: (task: WorkTask) => void;
  onTaskStatusChange: (taskId: string, status: KanbanStatus) => void;
  projects: GraphNode[];
  tasks: WorkTask[];
  units: ClientUnit[];
}) {
  const openTasks = tasks.filter((task) => task.status !== "done").length;
  const totalImpact = tasks.reduce((sum, task) => sum + task.amountImpact, 0);
  const selectedUnit = units.find((unit) => unit.id === newTaskUnitId) ?? units[0];
  const unitProjects = selectedUnit
    ? projects.filter((project) => selectedUnit.projectIds.includes(project.id))
    : projects;
  const availableProjects = unitProjects.length ? unitProjects : projects;

  return (
    <div className="task-board" onClick={(event) => event.stopPropagation()}>
      <div className="task-board-head">
        <div>
          <strong>个人任务看板</strong>
          <span>甲方需求到甲方支付的主流程任务；供应商发票和支付只在成本链里出现</span>
        </div>
        <div className="task-board-metrics">
          <span>{openTasks}项未完成</span>
          <span>{formatAmount(totalImpact)}</span>
        </div>
      </div>
      <form
        className="task-create"
        onSubmit={(event) => {
          event.preventDefault();
          onTaskCreate();
        }}
      >
        <input
          aria-label="新建待办标题"
          onChange={(event) => onNewTaskTitleChange(event.currentTarget.value)}
          placeholder="新建待办：例如补齐甲方需求订单"
          value={newTaskTitle}
        />
        <select
          aria-label="选择甲方"
          onChange={(event) => onNewTaskUnitChange(event.currentTarget.value)}
          value={newTaskUnitId}
        >
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.shortName}
            </option>
          ))}
        </select>
        <select
          aria-label="选择项目"
          onChange={(event) => onNewTaskProjectChange(event.currentTarget.value)}
          value={newTaskProjectId}
        >
          {availableProjects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
            </option>
          ))}
        </select>
        <select
          aria-label="优先级"
          onChange={(event) => onNewTaskPriorityChange(event.currentTarget.value as TaskPriority)}
          value={newTaskPriority}
        >
          <option value="medium">中优先</option>
          <option value="high">高优先</option>
          <option value="low">低优先</option>
        </select>
        <button type="submit">新建待办</button>
      </form>
      <div className="task-columns">
        {KANBAN_COLUMNS.map((column) => {
          const columnTasks = tasks.filter((task) => task.status === column.status);
          return (
            <section
              className="task-column"
              key={column.status}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={(event) => {
                event.preventDefault();
                const taskId = event.dataTransfer.getData("text/plain");
                if (taskId) onTaskStatusChange(taskId, column.status);
              }}
            >
              <header>
                <strong>{column.title}</strong>
                <span>{columnTasks.length}</span>
              </header>
              <p>{column.hint}</p>
              <div className="task-stack">
                {columnTasks.map((task) => (
                  <TaskCard
                    bill={bills.find((item) => item.id === task.billId)}
                    key={task.id}
                    nodeMap={nodeMap}
                    onBillSelect={onBillSelect}
                    onFocus={onTaskFocus}
                    task={task}
                    unit={units.find((item) => item.id === task.unitId)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TaskCard({
  bill,
  nodeMap,
  onBillSelect,
  onFocus,
  task,
  unit,
}: {
  bill?: BillRecord;
  nodeMap: Map<string, GraphNode>;
  onBillSelect: (billId: string) => void;
  onFocus: (task: WorkTask) => void;
  task: WorkTask;
  unit?: ClientUnit;
}) {
  const project = nodeMap.get(task.projectId);

  return (
    <article
      className={`task-card task-priority-${task.priority}`}
      draggable
      onClick={() => onFocus(task)}
      onPointerDown={() => onFocus(task)}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.id);
      }}
    >
      <div className="task-card-top">
        <strong>{task.title}</strong>
        <span>{taskPriorityLabel(task.priority)}</span>
      </div>
      <div className="task-card-meta">
        <span>{project?.title ?? "未绑定项目"}</span>
        <span>{unit?.shortName ?? "未绑定甲方"}</span>
        <span>{task.due}</span>
      </div>
      <button
        onClick={(event) => {
          event.stopPropagation();
          if (bill) onBillSelect(bill.id);
        }}
        onPointerDown={(event) => event.stopPropagation()}
        type="button"
      >
        {bill ? `${bill.businessType}账单 · ${formatAmount(bill.amount - bill.paidAmount)}待收` : "无账单"}
      </button>
      <small>{task.source} · 影响 {formatAmount(task.amountImpact) || "无金额"}</small>
    </article>
  );
}

function WorkflowPanel({
  editing,
  exportText,
  inputRef,
  missingCount,
  onAddStep,
  onExport,
  onGenerate,
  onImport,
  onPickImport,
  onRemoveStep,
  onToggleEditing,
  onUpdateStep,
  steps,
}: {
  editing: boolean;
  exportText: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  missingCount: number;
  onAddStep: () => void;
  onExport: () => void;
  onGenerate: () => void;
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onPickImport: () => void;
  onRemoveStep: (id: string) => void;
  onToggleEditing: () => void;
  onUpdateStep: (id: string, patch: Partial<WorkflowStep>) => void;
  steps: WorkflowStep[];
}) {
  const exportHref = exportText
    ? `data:application/json;charset=utf-8,${encodeURIComponent(exportText)}`
    : "";

  return (
    <section className="panel workflow-panel">
      <div className="panel-title">
        <GitBranch size={17} />
        <h2>工作流</h2>
      </div>
      <div className="workflow-summary">
        <span>{steps.length}步</span>
        <span>{missingCount}项待补齐</span>
      </div>
      <div className="workflow-actions">
        <button onClick={onPickImport} type="button">
          导入
        </button>
        <button onClick={onGenerate} type="button">
          生成
        </button>
        <button onClick={onToggleEditing} type="button">
          {editing ? "完成" : "编辑"}
        </button>
        <button onClick={onExport} type="button">
          导出
        </button>
      </div>
      <input
        accept=".json,application/json"
        hidden
        onChange={onImport}
        ref={inputRef}
        type="file"
      />

      {editing ? (
        <>
          <div className="workflow-list workflow-edit-list">
            {steps.map((step) => (
              <div className="workflow-step workflow-step-edit" key={step.id}>
                <div className="workflow-edit-grid">
                  <input
                    aria-label="流程标题"
                    onChange={(event) => onUpdateStep(step.id, { title: event.currentTarget.value })}
                    value={step.title}
                  />
                  <input
                    aria-label="负责人"
                    onChange={(event) => onUpdateStep(step.id, { owner: event.currentTarget.value })}
                    value={step.owner}
                  />
                  <select
                    aria-label="状态"
                    onChange={(event) => {
                      const nextStatus = event.currentTarget.value;
                      if (isWorkflowStatus(nextStatus)) {
                        onUpdateStep(step.id, { status: nextStatus });
                      }
                    }}
                    value={step.status}
                  >
                    {WORKFLOW_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="文件提示"
                    onChange={(event) =>
                      onUpdateStep(step.id, { fileHint: event.currentTarget.value })
                    }
                    value={step.fileHint}
                  />
                </div>
                <button className="small-button danger-button" onClick={() => onRemoveStep(step.id)} type="button">
                  删除
                </button>
              </div>
            ))}
          </div>
          <button className="ghost-button" onClick={onAddStep} type="button">
            添加工作项
          </button>
        </>
      ) : (
        <div className="workflow-list">
          {steps.map((step, index) => (
            <div className="workflow-step" key={step.id}>
              <span className="workflow-index">{index + 1}</span>
              <div>
                <div className="workflow-step-head">
                  <strong>{step.title}</strong>
                  <i className={`workflow-status workflow-status-${step.status}`}>
                    {statusLabel(step.status)}
                  </i>
                </div>
                <small>{step.owner} · {step.fileHint}</small>
              </div>
            </div>
          ))}
        </div>
      )}
      {exportText && (
        <div className="workflow-export">
          <textarea aria-label="导出JSON" readOnly value={exportText} />
          <a download="cyber-office-workflow.json" href={exportHref}>
            下载JSON
          </a>
        </div>
      )}
    </section>
  );
}

function UnitBillPanel({
  activeBillId,
  activeUnitId,
  clientPresets,
  onClientPreset,
  onClientPresetCreate,
  onBillSelect,
  onUnitSelect,
  projects,
  summaries,
}: {
  activeBillId: string;
  activeUnitId?: string;
  clientPresets: ClientUnit[];
  onClientPreset: (preset: ClientUnit) => void;
  onClientPresetCreate: (draft: ClientPresetDraft) => void;
  onBillSelect: (billId: string) => void;
  onUnitSelect: (unitId: string) => void;
  projects: GraphNode[];
  summaries: UnitBillSummary[];
}) {
  const [draftShortName, setDraftShortName] = useState("");
  const [draftContact, setDraftContact] = useState("");
  const [draftBusiness, setDraftBusiness] = useState<BusinessType | "采购维修">("采购");
  const [draftProjectId, setDraftProjectId] = useState("");
  const activeSummary =
    summaries.find((summary) => summary.unit.id === activeUnitId) ??
    summaries.find((summary) =>
      summary.bills.some((bill) => bill.id === activeBillId || findBillNodeId(bill) === activeBillId),
    ) ??
    summaries[0];
  const totalReceivable = summaries.reduce((sum, summary) => sum + summary.totalAmount, 0);
  const totalPending = summaries.reduce((sum, summary) => sum + summary.pendingAmount, 0);
  const addedUnitIds = new Set(summaries.map((summary) => summary.unit.id));
  const selectedDraftProjectId = draftProjectId || projects[0]?.id || "";
  const canCreatePreset = draftShortName.trim().length > 0 && selectedDraftProjectId.length > 0;

  return (
    <section className="panel unit-bill-panel">
      <div className="panel-title">
        <Building2 size={17} />
        <h2>甲方与账单</h2>
      </div>
      <p>客户/甲方负责需求订单、销货清单签收、我方开票和回款；供应商负责采购、供货、供应商发票和我方付款。</p>
      <div className="unit-rollup">
        <span>
          <small>应收总额</small>
          <strong>{formatAmount(totalReceivable)}</strong>
        </span>
        <span>
          <small>待收</small>
          <strong>{formatAmount(totalPending)}</strong>
        </span>
      </div>
      <div className="client-presets" aria-label="甲方预设快速录入">
        <div>
          <strong>甲方预设</strong>
          <small>常用单位一键加入任务录入</small>
        </div>
        <form
          className="client-preset-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!canCreatePreset) return;
            onClientPresetCreate({
              name: draftShortName.trim(),
              shortName: draftShortName.trim(),
              contact: draftContact.trim(),
              businessTypes: draftBusiness === "采购维修" ? ["采购", "维修"] : [draftBusiness],
              projectIds: [selectedDraftProjectId],
            });
            setDraftShortName("");
            setDraftContact("");
            setDraftBusiness("采购");
            setDraftProjectId(projects[0]?.id ?? "");
          }}
        >
          <input
            aria-label="新增甲方简称"
            onChange={(event) => setDraftShortName(event.currentTarget.value)}
            placeholder="单位简称"
            value={draftShortName}
          />
          <input
            aria-label="甲方联系人"
            onChange={(event) => setDraftContact(event.currentTarget.value)}
            placeholder="联系人"
            value={draftContact}
          />
          <select
            aria-label="预设业务类型"
            onChange={(event) => setDraftBusiness(event.currentTarget.value as BusinessType | "采购维修")}
            value={draftBusiness}
          >
            <option value="采购">采购</option>
            <option value="维修">维修</option>
            <option value="采购维修">采购 / 维修</option>
          </select>
          <select
            aria-label="预设关联项目"
            onChange={(event) => setDraftProjectId(event.currentTarget.value)}
            value={selectedDraftProjectId}
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
          <button disabled={!canCreatePreset} type="submit">
            保存并加入
          </button>
        </form>
        <div className="client-preset-grid">
          {clientPresets.map((preset) => {
            const added = addedUnitIds.has(preset.id);
            return (
              <button
                className={added ? "added" : ""}
                key={preset.id}
                onClick={() => onClientPreset(preset)}
                type="button"
              >
                <span>
                  <strong>{preset.shortName}</strong>
                  <small>{preset.businessTypes.join(" / ")} · {preset.contact}</small>
                </span>
                <i>{added ? "已添加" : "加入"}</i>
              </button>
            );
          })}
        </div>
      </div>
      <div className="unit-switcher">
        {summaries.map((summary) => (
          <button
            className={summary.unit.id === activeSummary.unit.id ? "active" : ""}
            key={summary.unit.id}
            onClick={() => onUnitSelect(summary.unit.id)}
            type="button"
          >
            <span>
              <strong>{summary.unit.shortName}</strong>
              <small>{summary.unit.businessTypes.join(" / ")} · {summary.taskCount}项任务</small>
            </span>
            <i>{formatAmount(summary.pendingAmount)}待收</i>
          </button>
        ))}
      </div>
      <div className="bill-list">
        {activeSummary.bills.length ? (
          activeSummary.bills.map((bill) => (
            <button
              className={bill.id === activeBillId || findBillNodeId(bill) === activeBillId ? "active" : ""}
              key={bill.id}
              onClick={() => onBillSelect(bill.id)}
              type="button"
            >
              <span className={`bill-type bill-type-${bill.businessType === "维修" ? "repair" : "procure"}`}>
                {bill.businessType}
              </span>
              <span>
                <strong>{bill.title}</strong>
                <small>{bill.status} · 截止 {bill.dueDate}</small>
              </span>
              <i>{formatAmount(bill.amount - bill.paidAmount)}</i>
            </button>
          ))
        ) : (
          <div className="bill-empty">
            暂无账单；可先新建待办，后续导入订单、合同或销货清单后自动补齐。
          </div>
        )}
      </div>
    </section>
  );
}

function ProjectSummaryPanel({
  activeId,
  onSelect,
  summaries,
}: {
  activeId: string;
  onSelect: (projectId: string) => void;
  summaries: ProjectSummary[];
}) {
  const activeSummary = summaries.find((summary) => summary.id === activeId) ?? summaries[0];
  const totalAmount = summaries.reduce((sum, summary) => sum + (summary.amount ?? 0), 0);
  const totalGaps = summaries.reduce((sum, summary) => sum + summary.gapCount, 0);
  const totalProfit = summaries.reduce((sum, summary) => sum + summary.profitAmount, 0);

  return (
    <section className="panel project-panel">
      <div className="panel-title">
        <BriefcaseBusiness size={17} />
        <h2>项目汇总</h2>
      </div>
      <div className="project-rollup">
        <span>
          <small>项目金额</small>
          <strong>{formatAmount(totalAmount) || "无金额"}</strong>
        </span>
        <span>
          <small>待补齐</small>
          <strong>{totalGaps}项</strong>
        </span>
        <span>
          <small>预计利润</small>
          <strong>{formatAmount(totalProfit) || "无金额"}</strong>
        </span>
      </div>

      <div className="project-switcher" aria-label="项目入口">
        {summaries.map((summary) => (
          <button
            className={summary.id === activeSummary?.id ? "active" : ""}
            key={summary.id}
            onClick={() => onSelect(summary.id)}
            type="button"
          >
            <span>
              <strong>{summary.title}</strong>
              <small>{summary.subtitle}</small>
            </span>
            <i>{formatAmount(summary.amount) || "无金额"}</i>
          </button>
        ))}
      </div>

      {activeSummary && (
        <div className="project-detail">
          <Metric label="关联线索" value={`${activeSummary.relatedCount}条`} />
          <Metric label="收入线索" value={formatAmount(activeSummary.invoiceAmount) || "无金额"} />
          <Metric label="成本线索" value={formatAmount(activeSummary.costAmount) || "无金额"} />
          <Metric label="预计利润" value={formatAmount(activeSummary.profitAmount) || "无金额"} />
          <Metric label="下一步" value={activeSummary.nextAction} />
        </div>
      )}
    </section>
  );
}

function GraphBubble({
  dimmed,
  dragging,
  emphasized,
  node,
  onContextMenu,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  projectFocused,
  searchMatched,
  selectionHit,
  selected,
}: {
  dimmed: boolean;
  dragging: boolean;
  emphasized: boolean;
  node: GraphNode;
  onContextMenu: (event: React.MouseEvent, node: GraphNode) => void;
  onPointerDown: (event: PointerEvent<HTMLDivElement>, node: GraphNode) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  projectFocused: boolean;
  searchMatched: boolean;
  selectionHit: boolean;
  selected: boolean;
}) {
  const motionStyle = bubbleMotionStyle(node.id);

  return (
    <div
      className={`bubble bubble-${node.kind} ${selected ? "selected" : ""} ${
        dragging ? "dragging" : ""
      } ${projectFocused ? "project-focus" : ""} ${emphasized ? "layer-match" : ""} ${
        searchMatched ? "search-match" : ""
      } ${
        selectionHit ? "selection-hit" : ""
      } ${
        dimmed ? "dimmed" : ""
      }`}
      onContextMenu={(event) => onContextMenu(event, node)}
      onPointerDown={(event) => onPointerDown(event, node)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{
        ...motionStyle,
        left: node.x,
        top: node.y,
        width: node.width,
        minHeight: node.height,
      }}
    >
      <NodeGlyph kind={node.kind} />
      <div className="bubble-copy">
        <strong>{node.title}</strong>
        <span>
          {formatAmount(node.amount)}
          {node.amount && node.subtitle ? " · " : ""}
          {node.subtitle}
        </span>
      </div>
      {node.status && (
        <em className={`status status-${node.statusTone ?? "muted"}`}>
          {node.status}
        </em>
      )}
    </div>
  );
}

const bubbleMotionStyleCache = new Map<string, CSSProperties & Record<string, string>>();

function bubbleMotionStyle(id: string): CSSProperties & Record<string, string> {
  const cached = bubbleMotionStyleCache.get(id);
  if (cached) return cached;

  const seed = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const lift = 4.8 + (seed % 4) * 0.8;
  const drift = ((seed % 5) - 2) * 0.85;
  const scale = 1.024 + (seed % 4) * 0.004;
  const midScale = 1.012 + (seed % 3) * 0.004;
  const duration = 5.2 + (seed % 5) * 0.34;
  const delay = -(seed % 7) * 0.38;

  const style = {
    "--breath-delay": `${delay}s`,
    "--breath-duration": `${duration}s`,
    "--breath-drift": `${drift}px`,
    "--breath-lift": `-${lift}px`,
    "--breath-mid-scale": String(midScale),
    "--breath-scale": String(scale),
  };
  bubbleMotionStyleCache.set(id, style);
  return style;
}

function NodeGlyph({ kind }: { kind: NodeKind }) {
  let Icon: typeof ReceiptText | null = null;
  if (kind === "invoice") Icon = ReceiptText;
  else if (kind === "project") Icon = BriefcaseBusiness;
  else if (kind === "client") Icon = Building2;
  else if (kind === "bill") Icon = WalletCards;
  else if (kind === "repair") Icon = Wrench;
  else if (kind === "task") Icon = ClipboardList;
  else if (kind === "quote" || kind === "contract" || kind === "approval" || kind === "order") {
    Icon = FileCheck2;
  } else if (kind === "purchase") Icon = FileSpreadsheet;
  else if (kind === "delivery" || kind === "activity") Icon = PackageCheck;
  else if (kind === "photo") Icon = FileText;
  else if (kind === "missing") Icon = GitBranch;
  else if (kind === "split") Icon = Split;

  if (!Icon) return null;
  return (
    <span className="file-glyph" aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}

function ContextMenu({
  x,
  y,
  onRun,
}: {
  x: number;
  y: number;
  onRun: (scope: IndexScope) => void;
}) {
  const items: Array<{ label: string; meta: string; scope: IndexScope }> = [
    { label: "索引同项目发票", meta: "项目", scope: "project" },
    { label: "索引本月发票", meta: "时间", scope: "month" },
    { label: "索引同供应商发票", meta: "供应商", scope: "supplier" },
    { label: "索引缺付款凭证发票", meta: "缺口", scope: "missing" },
  ];

  return (
    <div className="context-menu" style={{ left: x, top: y }} onClick={(event) => event.stopPropagation()}>
      {items.map((item) => (
        <button key={item.scope} onClick={() => onRun(item.scope)} type="button">
          <span>{item.label}</span>
          <small>{item.meta}</small>
        </button>
      ))}
    </div>
  );
}

function ClueChips({ items }: { items: string[] }) {
  return (
    <div className="clue-chips">
      {items.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </div>
  );
}

function MiniList({
  icon,
  items,
  tone,
}: {
  icon: string;
  items: string[];
  tone: "ok" | "warn";
}) {
  return (
    <div className={`mini-list mini-list-${tone}`}>
      {items.map((item) => (
        <span key={item}>
          <i>{icon}</i>
          {item}
        </span>
      ))}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function kindLabel(kind: NodeKind) {
  const labels: Record<NodeKind, string> = {
    project: "项目",
    invoice: "发票",
    supplier: "供应商",
    payment: "付款",
    delivery: "供货",
    cloud: "索引云",
    order: "订单",
    purchase: "采购",
    quote: "报价单",
    contract: "合同",
    approval: "资金审批",
    photo: "项目照片",
    activity: "送货/活动",
    client: "甲方单位",
    bill: "账单",
    repair: "维修账单",
    task: "任务",
    missing: "缺口",
    split: "拆分",
  };
  return labels[kind];
}
