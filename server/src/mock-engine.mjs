const WORKFLOW_STATUSES = ["done", "active", "missing", "next"];

const DEFAULT_WORKFLOW_STEPS = [
  ["wf-quote", "报价单", "业务", "missing", "报价单 / 报价确认截图"],
  ["wf-contract", "合同 / PO", "业务", "missing", "合同、客户PO、盖章扫描件"],
  ["wf-order", "客户订单", "业务", "done", "订单 / 需求确认 / 客户邮件"],
  ["wf-purchase", "采购记录", "采购", "active", "Excel采购记录 / 多项目拆分明细"],
  ["wf-approval", "资金审批表", "财务", "missing", "付款申请、资金审批、OA截图"],
  ["wf-delivery", "供货 / 送货单", "项目", "active", "供货单、送货单、活动执行单"],
  ["wf-photo", "项目照片", "项目", "missing", "现场照片、安装照片、活动照片"],
  ["wf-acceptance", "验收确认", "项目", "missing", "验收单、客户确认、交付记录"],
  ["wf-invoice", "发票归档", "财务", "active", "PDF发票 / 电子发票"],
  ["wf-payment", "付款凭证", "财务", "missing", "付款回单 / 银行流水"],
  ["wf-profit", "项目利润汇总", "财务", "next", "成本 / 收入 / 利润汇总"],
];

const KIND_TO_WORKFLOW_MATCH = {
  quote: ["报价单"],
  contract: ["合同"],
  order: ["客户订单"],
  purchase: ["采购记录"],
  approval: ["资金审批表"],
  delivery: ["供货", "送货"],
  activity: ["供货", "送货"],
  photo: ["项目照片"],
  invoice: ["发票归档"],
  payment: ["付款凭证"],
};

export function extractFileClues(payload = {}) {
  const file = normalizeFile(payload);
  const text = normalizeText(payload.text || payload.content || "");
  const rows = normalizeRows(payload.rows || payload.spreadsheetRows || payload.sheetRows || []);
  const source = [file.name, text, rows.flat().join(" ")].filter(Boolean).join("\n");
  const kind = inferDocumentKind(file.name, source);
  const purchaseLines = parsePurchaseRows(rows);
  const rowAmount = purchaseLines.reduce((total, line) => total + line.amount, 0);
  const amount = rowAmount || inferAmount(source);
  const project = inferProjectFromPurchaseLines(purchaseLines) || inferProject(source);
  const supplier = inferSupplierFromPurchaseLines(purchaseLines) || inferSupplier(source);
  const customer = inferCustomer(source);
  const invoiceNo = inferByPatterns(source, [
    /发票(?:号码|号)?[:：\s-]*([A-Z0-9]{6,20})/i,
    /invoice\s*(?:no\.?|#)?[:：\s-]*([A-Z0-9-]{6,24})/i,
  ]);
  const contractNo = inferByPatterns(source, [
    /合同(?:编号|号)?[:：\s-]*([A-Z0-9-]{5,24})/i,
    /contract\s*(?:no\.?|#)?[:：\s-]*([A-Z0-9-]{5,24})/i,
  ]);
  const date = inferDate(source);
  const clues = [];

  addClue(clues, "document_type", kind.label, kind.kind, kind.confidence, "file-name");
  addClue(clues, "project", project, project, project === "未分项目" ? 0.42 : 0.84, "text");
  addClue(clues, "supplier", supplier, supplier, supplier ? 0.78 : 0, "text");
  addClue(clues, "customer", customer, customer, customer ? 0.74 : 0, "text");
  addClue(clues, "amount", amount ? `¥${amount.toLocaleString("zh-CN")}` : "", amount, amount ? 0.82 : 0, "text");
  addClue(clues, "date", date, date, date ? 0.68 : 0, "text");
  addClue(clues, "invoice_no", invoiceNo, invoiceNo, invoiceNo ? 0.86 : 0, "text");
  addClue(clues, "contract_no", contractNo, contractNo, contractNo ? 0.86 : 0, "text");

  purchaseLines.forEach((line, index) => {
    addClue(
      clues,
      "purchase_line",
      `${line.project} / ${line.item} / ${line.supplier} / ¥${line.amount.toLocaleString("zh-CN")}`,
      line,
      line.project === "未分项目" ? 0.62 : 0.8,
      `sheet-row-${index + 1}`,
    );
  });

  const gaps = inferGaps(kind.kind, clues, purchaseLines);
  const nextActions = inferNextActions(kind.kind, gaps, purchaseLines);
  const graphDraft = buildGraphDraft({ file, kind: kind.kind, project, supplier, amount, purchaseLines, gaps });

  return {
    traceId: createId("trace"),
    sourceFile: file,
    documentType: kind.kind,
    businessType: inferBusinessType(kind.kind),
    confidence: round(kind.confidence),
    summary: buildExtractionSummary(kind.kind, project, supplier, amount, purchaseLines),
    clues,
    gaps,
    nextActions,
    graphDraft,
    reviewRequired: gaps.length > 0 || purchaseLines.some((line) => line.project === "未分项目"),
  };
}

export function generateWorkflow(payload = {}) {
  const context = payload.context || {};
  const sourceExtraction = payload.extraction || context.extraction || null;
  const clues = normalizeClues(payload.clues || context.clues || sourceExtraction?.clues || []);
  const selectedNode = payload.selectedNode || context.selectedNode || guessSelectedNode(sourceExtraction, clues);
  const kind = selectedNode?.kind || sourceExtraction?.documentType || inferKindFromClues(clues);
  const steps = cloneWorkflowSteps(payload.template?.steps || DEFAULT_WORKFLOW_STEPS);
  const matches = KIND_TO_WORKFLOW_MATCH[kind] || [];
  const sourceName = sourceExtraction?.sourceFile?.name || selectedNode?.title || payload.project?.name || "当前线索";

  for (const step of steps) {
    if (matches.some((match) => step.title.includes(match))) {
      step.status = kind === "payment" ? "active" : "done";
      step.reason = "当前线索已命中该流程节点";
      step.sourceClueIds = clues.slice(0, 3).map((clue) => clue.id);
    }
  }

  const explicitGaps = normalizeStrings(payload.gaps || sourceExtraction?.gaps || []);
  for (const gap of explicitGaps) {
    addWorkflowStep(steps, gap, "missing", "待分配", "由线索倒推");
  }

  const explicitNext = normalizeStrings(payload.nextActions || sourceExtraction?.nextActions || []);
  for (const action of explicitNext) {
    addWorkflowStep(steps, action, "next", "系统建议", "后置流程");
  }

  const projectClue = clues.find((clue) => clue.type === "project")?.value;
  const workflowName = `${projectClue && projectClue !== "未分项目" ? projectClue : "赛博office"}工作流`;

  return {
    workflowId: createId("workflow"),
    name: workflowName,
    source: sourceName,
    generatedAt: new Date().toISOString(),
    steps,
    missingCount: steps.filter((step) => step.status === "missing").length,
    activeCount: steps.filter((step) => step.status === "active").length,
    reviewRequired: true,
    notes: ["AI/规则只生成草稿，启用前需要人工确认。", "模板变更应保存版本快照，不能静默改写历史实例。"],
  };
}

export function summarizeProject(payload = {}) {
  const nodes = Array.isArray(payload.nodes) ? payload.nodes : [];
  const edges = Array.isArray(payload.edges) ? payload.edges : [];
  const clues = normalizeClues(payload.clues || []);
  const workflowSteps = normalizeWorkflowInput(payload.workflow?.steps || payload.steps || []);
  const projectName =
    payload.project?.name ||
    clues.find((clue) => clue.type === "project" && clue.value && clue.value !== "未分项目")?.value ||
    nodes.find((node) => node.kind === "project")?.title ||
    "未命名项目";

  const amounts = collectAmounts(nodes, clues);
  const revenue = sumByKind(amounts, ["order", "contract", "project", "quote"]);
  const cost = sumByKind(amounts, ["purchase", "delivery", "supplier"]);
  const invoices = sumByKind(amounts, ["invoice"]);
  const payments = sumByKind(amounts, ["payment"]);
  const missingSteps = workflowSteps.filter((step) => step.status === "missing");
  const activeSteps = workflowSteps.filter((step) => step.status === "active");
  const risks = buildRisks({ revenue, cost, invoices, payments, missingSteps, clues, nodes });

  return {
    projectId: payload.project?.id || createId("project"),
    name: projectName,
    generatedAt: new Date().toISOString(),
    totals: {
      revenue,
      cost,
      invoices,
      payments,
      profitEstimate: revenue - cost,
      paymentGap: Math.max(0, invoices - payments),
    },
    graphStats: {
      nodes: nodes.length,
      edges: edges.length,
      clues: clues.length,
      isolatedNodes: countIsolatedNodes(nodes, edges),
    },
    workflow: {
      total: workflowSteps.length,
      missing: missingSteps.length,
      active: activeSteps.length,
      done: workflowSteps.filter((step) => step.status === "done").length,
      next: workflowSteps.filter((step) => step.status === "next").length,
    },
    missingEvidence: missingSteps.map((step) => ({
      title: step.title,
      owner: step.owner || "待分配",
      fileHint: step.fileHint || "待补充文件",
    })),
    risks,
    nextActions: buildSummaryActions(risks, missingSteps, activeSteps),
    sourceCounts: countClueTypes(clues),
  };
}

function normalizeFile(payload) {
  const directName = typeof payload.fileName === "string" ? payload.fileName : "";
  const file = isRecord(payload.file) ? payload.file : {};
  return {
    id: stringOr(file.id, createId("file")),
    name: stringOr(file.name, directName || "未命名文件"),
    mimeType: stringOr(file.mimeType, payload.mimeType || "application/octet-stream"),
    size: Number(file.size || payload.size || 0) || 0,
    lastModified: stringOr(file.lastModified, payload.lastModified || ""),
  };
}

function normalizeText(value) {
  if (Array.isArray(value)) return value.map((item) => String(item ?? "")).join("\n");
  return String(value ?? "");
}

function normalizeRows(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(Array.isArray).map((row) => row.map((cell) => (cell == null ? "" : cell)));
}

function inferDocumentKind(fileName, source) {
  const normalized = `${fileName}\n${source}`.toLowerCase();
  const checks = [
    ["quote", "报价单", ["报价", "quote"]],
    ["contract", "合同", ["合同", "contract", "po"]],
    ["order", "客户订单", ["订单", "order"]],
    ["approval", "资金审批", ["审批", "资金", "approval"]],
    ["purchase", "采购记录", ["采购", "purchase"]],
    ["photo", "项目照片", ["照片", "现场", "photo", "image", ".jpg", ".png"]],
    ["activity", "活动执行", ["活动", "执行", "event"]],
    ["delivery", "供货/送货单", ["供货", "送货", "delivery"]],
    ["payment", "付款凭证", ["付款", "回单", "流水", "payment"]],
    ["invoice", "发票", ["发票", "invoice"]],
  ];
  for (const [kind, label, keywords] of checks) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      return { kind, label, confidence: kind === "invoice" ? 0.88 : 0.82 };
    }
  }
  return { kind: "invoice", label: "发票", confidence: 0.52 };
}

function inferBusinessType(kind) {
  if (["purchase", "delivery", "payment", "approval"].includes(kind)) return "cost-control";
  if (["quote", "contract", "order", "invoice"].includes(kind)) return "revenue-evidence";
  if (["photo", "activity"].includes(kind)) return "delivery-evidence";
  return "general-evidence";
}

function inferAmount(source) {
  const explicit = source.match(/[¥￥]?\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,})(?:\.\d+)?\s*(?:元|RMB|CNY)?/i);
  if (!explicit) return 0;
  const parsed = Number(explicit[1].replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function inferProject(source) {
  const match = source.match(/[A-ZＡ-Ｚ]项目|[\u4e00-\u9fa5]{1,8}项目/u);
  return match?.[0] || "未分项目";
}

function inferProjectFromPurchaseLines(lines) {
  const projects = [...new Set(lines.map((line) => line.project).filter((value) => value && value !== "未分项目"))];
  if (projects.length > 1) return "多项目";
  return projects[0] || "";
}

function inferSupplier(source) {
  return inferByPatterns(source, [
    /供应商[:：\s-]*([\u4e00-\u9fa5A-Za-z0-9（）()·.-]{2,24})/u,
    /(供应商[\u4e00-\u9fa5甲乙丙丁A-Z0-9]{1,12})/u,
    /vendor[:：\s-]*([A-Za-z0-9 ._-]{2,32})/i,
  ]);
}

function inferSupplierFromPurchaseLines(lines) {
  const suppliers = [...new Set(lines.map((line) => line.supplier).filter((value) => value && value !== "未知供应商"))];
  if (suppliers.length > 1) return "多供应商";
  return suppliers[0] || "";
}

function inferCustomer(source) {
  return inferByPatterns(source, [
    /客户[:：\s-]*([\u4e00-\u9fa5A-Za-z0-9（）()·.-]{2,24})/u,
    /(客户[\u4e00-\u9fa5甲乙丙丁A-Z0-9]{1,12})/u,
    /customer[:：\s-]*([A-Za-z0-9 ._-]{2,32})/i,
  ]);
}

function inferDate(source) {
  const match = source.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/);
  if (!match) return "";
  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function inferByPatterns(source, patterns) {
  for (const pattern of patterns) {
    const match = source.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

function parsePurchaseRows(rows) {
  const headerIndex = rows.findIndex((row) => row.some((cell) => String(cell ?? "").trim()));
  if (headerIndex < 0) return [];
  const headers = rows[headerIndex].map((cell) => String(cell ?? "").trim());
  const projectCol = findColumn(headers, ["项目", "project"]);
  const itemCol = findColumn(headers, ["物品", "品名", "名称", "材料", "item", "material"]);
  const supplierCol = findColumn(headers, ["供应商", "supplier", "vendor"]);
  const amountCol = findColumn(headers, ["金额", "合计", "小计", "总价", "amount", "total"]);
  if (itemCol < 0 && amountCol < 0) return [];

  return rows.slice(headerIndex + 1).flatMap((row) => {
    const item = cellText(row[itemCol]);
    const amount = cellNumber(row[amountCol]);
    if (!item && !amount) return [];
    return [
      {
        project: projectCol >= 0 ? cellText(row[projectCol]) || "未分项目" : "未分项目",
        item: item || "未命名物品",
        supplier: supplierCol >= 0 ? cellText(row[supplierCol]) || "未知供应商" : "未知供应商",
        amount,
      },
    ];
  });
}

function findColumn(headers, keywords) {
  return headers.findIndex((header) =>
    keywords.some((keyword) => header.toLowerCase().includes(keyword.toLowerCase())),
  );
}

function cellText(value) {
  return String(value ?? "").trim();
}

function cellNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(cellText(value).replace(/[¥￥,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function addClue(clues, type, label, value, confidence, source) {
  if (!label || confidence <= 0) return;
  clues.push({
    id: createId(type.replace(/_/g, "-")),
    type,
    label,
    value,
    confidence: round(confidence),
    source,
  });
}

function inferGaps(kind, clues, purchaseLines) {
  const clueTypes = new Set(clues.map((clue) => clue.type));
  const gaps = [];
  if (["invoice", "delivery", "purchase"].includes(kind) && !clueTypes.has("contract_no")) gaps.push("合同 / PO");
  if (["invoice", "purchase", "delivery"].includes(kind)) gaps.push("资金审批表");
  if (["invoice", "purchase"].includes(kind)) gaps.push("验收确认");
  if (kind === "invoice") gaps.push("付款凭证");
  if (purchaseLines.some((line) => line.project === "未分项目")) gaps.push("采购明细项目归属确认");
  return [...new Set(gaps)];
}

function inferNextActions(kind, gaps, purchaseLines) {
  const actions = [];
  if (kind === "order" || kind === "contract") actions.push("采购记录", "供货 / 送货单", "发票归档");
  if (kind === "invoice") actions.push("项目利润汇总", "付款状态核对");
  if (kind === "purchase" && purchaseLines.length > 1) actions.push("多项目成本拆分", "供应商发票匹配");
  if (gaps.length) actions.push("缺失材料督办");
  return [...new Set(actions)];
}

function buildGraphDraft({ file, kind, project, supplier, amount, purchaseLines, gaps }) {
  const fileNode = makeNode("file", file.id, "file", file.name, "原始文件", 0);
  const nodes = [fileNode, makeNode("project", project, "project", project, "候选项目", amount)];
  const edges = [{ from: fileNode.id, to: `project:${project}`, relation: "mentions" }];

  if (supplier) {
    nodes.push(makeNode("supplier", supplier, "supplier", supplier, "候选供应商", 0));
    edges.push({ from: fileNode.id, to: `supplier:${supplier}`, relation: "mentions" });
  }

  if (kind !== "project") {
    const evidenceId = `${kind}:${file.id}`;
    nodes.push(makeNode(kind, evidenceId, kind, file.name, kindLabel(kind), amount));
    edges.push({ from: evidenceId, to: fileNode.id, relation: "source_file" });
    edges.push({ from: `project:${project}`, to: evidenceId, relation: "has_evidence" });
  }

  purchaseLines.forEach((line, index) => {
    const lineId = `purchase-line:${index + 1}:${line.item}`;
    nodes.push(makeNode("project", line.project, "project", line.project, "明细候选项目", line.amount));
    nodes.push(makeNode("purchase-line", lineId, "purchase", line.item, `${line.supplier} / ${line.project}`, line.amount));
    edges.push({ from: fileNode.id, to: lineId, relation: "contains_line" });
    edges.push({ from: lineId, to: `project:${line.project}`, relation: "candidate_cost_to" });
  });

  gaps.forEach((gap) => {
    nodes.push(makeNode("missing", `missing:${gap}`, "missing", gap, "待补齐", 0));
    edges.push({ from: `project:${project}`, to: `missing:${gap}`, relation: "needs" });
  });

  return { nodes: uniqueBy(nodes, "id"), edges };
}

function makeNode(prefix, id, kind, title, subtitle, amount) {
  return {
    id: String(id).startsWith(`${prefix}:`) ? String(id) : `${prefix}:${id}`,
    kind,
    title,
    subtitle,
    amount,
  };
}

function kindLabel(kind) {
  return (
    {
      quote: "报价单",
      contract: "合同",
      order: "客户订单",
      purchase: "采购记录",
      approval: "资金审批",
      delivery: "供货/送货",
      activity: "活动执行",
      photo: "项目照片",
      invoice: "发票",
      payment: "付款凭证",
      missing: "缺失项",
      file: "文件",
      project: "项目",
      supplier: "供应商",
    }[kind] || "业务节点"
  );
}

function buildExtractionSummary(kind, project, supplier, amount, purchaseLines) {
  const pieces = [`识别为${kindLabel(kind)}`, `候选项目：${project}`];
  if (supplier) pieces.push(`供应商：${supplier}`);
  if (amount) pieces.push(`金额：¥${amount.toLocaleString("zh-CN")}`);
  if (purchaseLines.length) pieces.push(`采购明细：${purchaseLines.length}条`);
  return pieces.join("，");
}

function cloneWorkflowSteps(inputSteps) {
  return normalizeWorkflowInput(inputSteps.length ? inputSteps : DEFAULT_WORKFLOW_STEPS);
}

function normalizeWorkflowInput(inputSteps) {
  return inputSteps
    .map((step, index) => {
      if (Array.isArray(step)) {
        const [id, title, owner, status, fileHint] = step;
        return { id, title, owner, status, fileHint };
      }
      return step;
    })
    .filter(isRecord)
    .map((step, index) => ({
      id: stringOr(step.id, `wf-${index + 1}`),
      title: stringOr(step.title, "未命名流程"),
      owner: stringOr(step.owner, "待分配"),
      status: WORKFLOW_STATUSES.includes(step.status) ? step.status : "next",
      fileHint: stringOr(step.fileHint, "待补充文件"),
      reason: stringOr(step.reason, ""),
      sourceClueIds: Array.isArray(step.sourceClueIds) ? step.sourceClueIds : [],
    }));
}

function addWorkflowStep(steps, title, status, owner, fileHint) {
  const normalized = title.replace(/\s/g, "");
  const exists = steps.some((step) => {
    const stepTitle = step.title.replace(/\s/g, "");
    return stepTitle.includes(normalized) || normalized.includes(stepTitle);
  });
  if (exists) return;
  steps.push({
    id: createId("wf-gen"),
    title,
    owner,
    status,
    fileHint,
    reason: "根据当前上下文自动补充",
    sourceClueIds: [],
  });
}

function normalizeClues(clues) {
  if (!Array.isArray(clues)) return [];
  return clues.filter(isRecord).map((clue, index) => ({
    id: stringOr(clue.id, `clue-${index + 1}`),
    type: stringOr(clue.type, "unknown"),
    label: stringOr(clue.label, ""),
    value: clue.value ?? clue.label ?? "",
    confidence: Number.isFinite(Number(clue.confidence)) ? Number(clue.confidence) : 0,
    source: stringOr(clue.source, ""),
  }));
}

function guessSelectedNode(extraction, clues) {
  if (!extraction) return null;
  return {
    id: extraction.sourceFile?.id || "current-file",
    kind: extraction.documentType || inferKindFromClues(clues),
    title: extraction.sourceFile?.name || "当前文件",
  };
}

function inferKindFromClues(clues) {
  const docType = clues.find((clue) => clue.type === "document_type");
  return typeof docType?.value === "string" ? docType.value : "invoice";
}

function collectAmounts(nodes, clues) {
  const amounts = [];
  nodes.filter(isRecord).forEach((node) => {
    const amount = Number(node.amount);
    if (Number.isFinite(amount) && amount > 0) {
      amounts.push({ kind: stringOr(node.kind, "unknown"), amount });
    }
  });
  clues.forEach((clue) => {
    if (clue.type === "amount") {
      const amount = Number(clue.value);
      if (Number.isFinite(amount) && amount > 0) amounts.push({ kind: "invoice", amount });
    }
    if (clue.type === "purchase_line" && isRecord(clue.value)) {
      const amount = Number(clue.value.amount);
      if (Number.isFinite(amount) && amount > 0) amounts.push({ kind: "purchase", amount });
    }
  });
  return amounts;
}

function sumByKind(amounts, kinds) {
  return amounts
    .filter((item) => kinds.includes(item.kind))
    .reduce((total, item) => total + item.amount, 0);
}

function buildRisks({ revenue, cost, invoices, payments, missingSteps, clues, nodes }) {
  const risks = [];
  if (missingSteps.length) {
    risks.push({ level: "warn", title: "流程材料未补齐", detail: `${missingSteps.length}个节点仍缺证据` });
  }
  if (invoices > payments) {
    risks.push({ level: "warn", title: "发票付款缺口", detail: `发票金额比付款凭证多 ¥${(invoices - payments).toLocaleString("zh-CN")}` });
  }
  if (revenue && cost && cost / revenue > 0.8) {
    risks.push({ level: "warn", title: "利润空间偏低", detail: "已识别成本超过收入的80%" });
  }
  if (clues.some((clue) => clue.type === "project" && clue.value === "未分项目")) {
    risks.push({ level: "review", title: "项目归属待确认", detail: "存在未分项目线索，需要人工确认" });
  }
  if (!nodes.length && !clues.length) {
    risks.push({ level: "muted", title: "缺少沙盘上下文", detail: "当前汇总仅为占位结果" });
  }
  return risks;
}

function buildSummaryActions(risks, missingSteps, activeSteps) {
  const actions = [];
  if (missingSteps.length) actions.push("按负责人督办缺失材料");
  if (activeSteps.length) actions.push("确认进行中节点是否已有文件可归档");
  if (risks.some((risk) => risk.title.includes("付款"))) actions.push("核对付款回单与银行流水");
  if (risks.some((risk) => risk.title.includes("项目归属"))) actions.push("框选采购明细并确认项目拆分");
  if (!actions.length) actions.push("导出项目证据链草稿");
  return actions;
}

function countIsolatedNodes(nodes, edges) {
  const linked = new Set();
  edges.filter(isRecord).forEach((edge) => {
    if (edge.from) linked.add(edge.from);
    if (edge.to) linked.add(edge.to);
  });
  return nodes.filter((node) => node?.id && !linked.has(node.id)).length;
}

function countClueTypes(clues) {
  return clues.reduce((counts, clue) => {
    counts[clue.type] = (counts[clue.type] || 0) + 1;
    return counts;
  }, {});
}

function normalizeStrings(values) {
  if (!Array.isArray(values)) return [];
  return values.map((value) => String(value ?? "").trim()).filter(Boolean);
}

function uniqueBy(items, key) {
  const seen = new Set();
  return items.filter((item) => {
    const value = item[key];
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

function stringOr(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function round(value) {
  return Math.round(value * 100) / 100;
}
