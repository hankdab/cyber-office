import "./env.mjs";

const DEFAULT_CONFIG = {
  provider: "mock",
  routing: "local",
  baseUrl: "local://mock",
  chatModel: "mock-clue-v1",
  embeddingModel: "mock-embedding-v1",
  apiKeyEnv: "",
  allowModelCalls: false,
  allowCloudUpload: false,
  redaction: "metadata-only",
  maxContextChars: 8000,
  monthlyBudgetCents: 0,
};

const MODEL_REQUEST_TIMEOUT_MS = numberOr(process.env.MODEL_REQUEST_TIMEOUT_MS, 25000, 1000, 120000);

const PROVIDER_PRESETS = {
  mock: {
    provider: "mock",
    label: "Mock local rules",
    kind: "local",
    baseUrl: "local://mock",
    chatModel: "mock-clue-v1",
    embeddingModel: "mock-embedding-v1",
    apiKeyEnv: "",
    notes: "默认启发式模拟，不调用外部模型。",
  },
  deepseek: {
    provider: "deepseek",
    label: "DeepSeek",
    kind: "openai-compatible",
    baseUrl: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
    chatModel: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    embeddingModel: process.env.DEEPSEEK_EMBEDDING_MODEL || "",
    apiKeyEnv: "DEEPSEEK_API_KEY",
    notes: "OpenAI-compatible 预设，密钥只从环境变量读取。",
  },
  openai: {
    provider: "openai",
    label: "OpenAI",
    kind: "openai-compatible",
    baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com",
    chatModel: process.env.OPENAI_MODEL || "openai-compatible-chat",
    embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || "openai-compatible-embedding",
    apiKeyEnv: "OPENAI_API_KEY",
    notes: "模型名由环境变量或前端配置提供，服务端不保存明文密钥。",
  },
  ollama: {
    provider: "ollama",
    label: "Ollama",
    kind: "ollama",
    baseUrl: process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
    chatModel: process.env.OLLAMA_MODEL || "llama3.1",
    embeddingModel: process.env.OLLAMA_EMBEDDING_MODEL || "",
    apiKeyEnv: "",
    notes: "本地模型预设，默认仍需显式 allowModelCalls 才会尝试请求。",
  },
};

export function listProviderPresets() {
  return Object.values(PROVIDER_PRESETS).map((preset) => ({ ...preset }));
}

export function normalizeModelConfig(input = {}) {
  const requestedProvider = stringOr(input.provider, DEFAULT_CONFIG.provider);
  const preset = PROVIDER_PRESETS[requestedProvider] ?? PROVIDER_PRESETS.mock;
  const routing = stringOr(input.routing, preset.kind === "ollama" ? "local" : DEFAULT_CONFIG.routing);

  return {
    ...DEFAULT_CONFIG,
    ...pickPresetDefaults(preset),
    provider: preset.provider,
    routing,
    baseUrl: preset.baseUrl,
    chatModel: stringOr(input.chatModel, preset.chatModel),
    embeddingModel: stringOr(input.embeddingModel, preset.embeddingModel),
    apiKeyEnv: preset.apiKeyEnv,
    allowModelCalls: Boolean(input.allowModelCalls),
    allowCloudUpload: Boolean(input.allowCloudUpload),
    redaction: stringOr(input.redaction, DEFAULT_CONFIG.redaction),
    maxContextChars: numberOr(input.maxContextChars, DEFAULT_CONFIG.maxContextChars, 512, 128000),
    monthlyBudgetCents: numberOr(input.monthlyBudgetCents, DEFAULT_CONFIG.monthlyBudgetCents, 0, 100000000),
  };
}

export function publicModelConfig(config) {
  return {
    provider: config.provider,
    routing: config.routing,
    baseUrl: config.baseUrl,
    chatModel: config.chatModel,
    embeddingModel: config.embeddingModel,
    apiKeyEnv: config.apiKeyEnv,
    hasApiKey: Boolean(config.apiKeyEnv && process.env[config.apiKeyEnv]),
    allowModelCalls: config.allowModelCalls,
    allowCloudUpload: config.allowCloudUpload,
    redaction: config.redaction,
    maxContextChars: config.maxContextChars,
    monthlyBudgetCents: config.monthlyBudgetCents,
  };
}

export function validateModelConfigPatch(input = {}) {
  const errors = [];
  if (Object.prototype.hasOwnProperty.call(input, "apiKey")) {
    errors.push("不要通过 API 发送 apiKey；请把密钥放在服务端环境变量中。");
  }
  if (Object.prototype.hasOwnProperty.call(input, "apiKeyEnv")) {
    errors.push("apiKeyEnv 只能使用服务端 provider 预设，不能通过 API 覆盖。");
  }
  if (Object.prototype.hasOwnProperty.call(input, "baseUrl")) {
    errors.push("baseUrl 只能使用服务端 provider 预设，不能通过 API 覆盖。");
  }
  if (Object.prototype.hasOwnProperty.call(input, "forceLive")) {
    errors.push("forceLive 已禁用；真实模型调用必须通过本地 token 授权。");
  }
  if (input.provider && !PROVIDER_PRESETS[input.provider]) {
    errors.push(`未知 provider：${input.provider}`);
  }
  if (input.allowCloudUpload && input.provider === "ollama") {
    errors.push("Ollama 是本地 provider，不需要开启 allowCloudUpload。");
  }
  return errors;
}

export async function runModelTask(task, payload, config, options = {}) {
  const adapter = createAdapter(config);
  return adapter.run(task, payload, options);
}

function createAdapter(config) {
  const preset = PROVIDER_PRESETS[config.provider] ?? PROVIDER_PRESETS.mock;
  if (preset.kind === "openai-compatible") return new OpenAICompatibleAdapter(config);
  if (preset.kind === "ollama") return new OllamaAdapter(config);
  return new MockAdapter(config);
}

class MockAdapter {
  constructor(config) {
    this.config = config;
  }

  async run(task) {
    return {
      provider: this.config.provider,
      model: this.config.chatModel,
      mode: "mock",
      task,
      called: false,
      reason: "local-rules",
      message: "使用本地启发式规则生成结果，未调用外部模型。",
    };
  }
}

class OpenAICompatibleAdapter {
  constructor(config) {
    this.config = config;
  }

  async run(task, payload, options = {}) {
    const shouldCall = Boolean(options.allowLive && this.config.allowModelCalls);
    if (!shouldCall) return dryRun(this.config, task, modelCallBlockReason(options));
    if (!this.config.allowCloudUpload) return dryRun(this.config, task, "allowCloudUpload=false");

    const apiKey = this.config.apiKeyEnv ? process.env[this.config.apiKeyEnv] : "";
    if (!apiKey) return dryRun(this.config, task, `missing env ${this.config.apiKeyEnv || "API_KEY"}`);

    const body = {
      model: this.config.chatModel,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "你是赛博office的本地优先业务图谱助手。只返回 JSON，所有判断都要保留置信度、理由和来源。",
        },
        {
          role: "user",
          content: JSON.stringify({ task, payload: truncatePayload(payload, this.config.maxContextChars) }),
        },
      ],
      temperature: 0.2,
    };

    const { response, data } = await fetchJsonWithTimeout(chatCompletionsUrl(this.config.baseUrl), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    return {
      provider: this.config.provider,
      model: this.config.chatModel,
      mode: "live",
      task,
      called: true,
      ok: response.ok,
      status: response.status,
      content: data?.choices?.[0]?.message?.content ?? "",
    };
  }
}

class OllamaAdapter {
  constructor(config) {
    this.config = config;
  }

  async run(task, payload, options = {}) {
    const shouldCall = Boolean(options.allowLive && this.config.allowModelCalls);
    if (!shouldCall) return dryRun(this.config, task, modelCallBlockReason(options));

    const { response, data } = await fetchJsonWithTimeout(`${trimSlash(this.config.baseUrl)}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: this.config.chatModel,
        stream: false,
        format: "json",
        messages: [
          {
            role: "system",
            content:
              "你是赛博office的本地业务图谱助手。只返回 JSON，包含 confidence、reason、source。",
          },
          {
            role: "user",
            content: JSON.stringify({ task, payload: truncatePayload(payload, this.config.maxContextChars) }),
          },
        ],
      }),
    });

    return {
      provider: this.config.provider,
      model: this.config.chatModel,
      mode: "live",
      task,
      called: true,
      ok: response.ok,
      status: response.status,
      content: data?.message?.content ?? "",
    };
  }
}

function dryRun(config, task, reason) {
  return {
    provider: config.provider,
    model: config.chatModel,
    mode: "dry-run",
    task,
    called: false,
    reason,
    message: "适配器已就绪，但当前配置不会发送模型请求。",
  };
}

async function fetchJsonWithTimeout(url, init) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MODEL_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  } catch (error) {
    if (error?.name === "AbortError") {
      return {
        response: { ok: false, status: 504 },
        data: { error: "model_request_timeout", timeoutMs: MODEL_REQUEST_TIMEOUT_MS },
      };
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function modelCallBlockReason(options) {
  if (!options.allowLive) return "local token required for live model calls";
  return "allowModelCalls=false";
}

function pickPresetDefaults(preset) {
  return {
    baseUrl: preset.baseUrl,
    chatModel: preset.chatModel,
    embeddingModel: preset.embeddingModel,
    apiKeyEnv: preset.apiKeyEnv,
  };
}

function stringOr(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function numberOr(value, fallback, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function trimSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function chatCompletionsUrl(baseUrl) {
  const normalized = trimSlash(baseUrl);
  if (normalized.endsWith("/v1")) return `${normalized}/chat/completions`;
  return `${normalized}/v1/chat/completions`;
}

function truncatePayload(payload, maxChars) {
  const serialized = JSON.stringify(payload);
  if (serialized.length <= maxChars) return payload;
  return {
    truncated: true,
    maxChars,
    preview: serialized.slice(0, maxChars),
  };
}
