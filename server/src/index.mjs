import http from "node:http";
import { URL } from "node:url";
import "./env.mjs";
import {
  listProviderPresets,
  normalizeModelConfig,
  publicModelConfig,
  runModelTask,
  validateModelConfigPatch,
} from "./model-adapters.mjs";
import { extractFileClues, generateWorkflow, summarizeProject } from "./mock-engine.mjs";

const HOST = process.env.HOST || process.env.LOCAL_API_HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || process.env.LOCAL_API_PORT || 5174);
const JSON_LIMIT_BYTES = Number(process.env.JSON_LIMIT_BYTES || 4 * 1024 * 1024);
const CORS_ORIGINS = parseOriginList(process.env.CORS_ORIGIN || "http://127.0.0.1:5173");
const LOCAL_API_TOKEN = process.env.CYBER_OFFICE_LOCAL_TOKEN || process.env.LOCAL_API_TOKEN || "";

let modelConfig = normalizeModelConfig({
  provider: process.env.CYBER_OFFICE_PROVIDER || "mock",
  allowModelCalls: process.env.CYBER_OFFICE_ALLOW_MODEL_CALLS === "true",
  allowCloudUpload: process.env.CYBER_OFFICE_ALLOW_CLOUD_UPLOAD === "true",
});

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now();
  const requestId = createRequestId();

  try {
    setCommonHeaders(req, res, requestId);
    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, { error: "origin_not_allowed", requestId });
    }
    if (req.method === "OPTIONS") return sendJson(res, 204, null);

    const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);
    const routeKey = `${req.method || "GET"} ${url.pathname}`;

    if (routeKey === "GET /health") {
      return sendJson(res, 200, {
        ok: true,
        service: "cyber-office-api-prototype",
        version: "0.1.0",
        uptimeSeconds: Math.round(process.uptime()),
        model: publicModelConfig(modelConfig),
      });
    }

    if (routeKey === "GET /api/models/providers") {
      return sendJson(res, 200, { providers: listProviderPresets() });
    }

    if (routeKey === "GET /api/models/config") {
      return sendJson(res, 200, { config: publicModelConfig(modelConfig) });
    }

    if (routeKey === "PUT /api/models/config" || routeKey === "PATCH /api/models/config") {
      const authError = requireLocalToken(req, res);
      if (authError) return authError;

      const body = await readJson(req);
      const errors = validateModelConfigPatch(body);
      if (errors.length) return sendJson(res, 400, { error: "invalid_model_config", details: errors });

      const providerChanged = body.provider && body.provider !== modelConfig.provider;
      modelConfig = normalizeModelConfig(providerChanged ? body : { ...modelConfig, ...body });
      return sendJson(res, 200, { config: publicModelConfig(modelConfig) });
    }

    if (routeKey === "POST /api/models/test") {
      const authError = requireLocalToken(req, res);
      if (authError) return authError;

      const body = await readJson(req);
      const result = await runModelTask("connection_test", body.sample || { ping: "赛博office" }, modelConfig, {
        allowLive: true,
      });
      return sendJson(res, 200, { result, config: publicModelConfig(modelConfig) });
    }

    if (routeKey === "POST /api/clues/extract") {
      const body = await readJson(req);
      const extraction = extractFileClues(body);
      const model = await runModelTask("file_clue_extraction", toModelPayload(body), modelConfig, {
        allowLive: hasValidLocalToken(req),
      });
      return sendJson(res, 200, {
        ...extraction,
        model,
        meta: responseMeta(requestId, startedAt),
      });
    }

    if (routeKey === "POST /api/workflows/generate") {
      const body = await readJson(req);
      const workflow = generateWorkflow(body);
      const model = await runModelTask("workflow_generation", toModelPayload(body), modelConfig, {
        allowLive: hasValidLocalToken(req),
      });
      return sendJson(res, 200, {
        ...workflow,
        model,
        meta: responseMeta(requestId, startedAt),
      });
    }

    if (routeKey === "POST /api/projects/summary") {
      const body = await readJson(req);
      const summary = summarizeProject(body);
      const model = await runModelTask("project_summary", toModelPayload(body), modelConfig, {
        allowLive: hasValidLocalToken(req),
      });
      return sendJson(res, 200, {
        ...summary,
        model,
        meta: responseMeta(requestId, startedAt),
      });
    }

    return sendJson(res, 404, {
      error: "not_found",
      message: `No route for ${routeKey}`,
      routes: [
        "GET /health",
        "GET /api/models/providers",
        "GET /api/models/config",
        "PUT /api/models/config",
        "POST /api/models/test",
        "POST /api/clues/extract",
        "POST /api/workflows/generate",
        "POST /api/projects/summary",
      ],
    });
  } catch (error) {
    const status = error.statusCode || 500;
    return sendJson(res, status, {
      error: status >= 500 ? "internal_error" : "bad_request",
      message: error.message || "Unknown error",
      requestId,
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`cyber-office api prototype listening at http://${HOST}:${PORT}`);
});

function setCommonHeaders(req, res, requestId) {
  const origin = req.headers.origin;
  if (origin && CORS_ORIGINS.has(origin)) {
    res.setHeader("access-control-allow-origin", origin);
  } else if (!origin && CORS_ORIGINS.size === 1) {
    res.setHeader("access-control-allow-origin", [...CORS_ORIGINS][0]);
  }
  res.setHeader("vary", "Origin");
  res.setHeader("access-control-allow-methods", "GET,POST,PUT,PATCH,OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type,x-request-id,x-local-token,authorization");
  res.setHeader("access-control-expose-headers", "x-request-id");
  res.setHeader("x-request-id", requestId);
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  if (payload === null) return res.end();
  res.setHeader("content-type", "application/json; charset=utf-8");
  return res.end(JSON.stringify(payload, null, 2));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > JSON_LIMIT_BYTES) {
        reject(Object.assign(new Error("JSON body too large"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        return resolve(JSON.parse(raw));
      } catch {
        return reject(Object.assign(new Error("Request body must be valid JSON"), { statusCode: 400 }));
      }
    });

    req.on("error", reject);
  });
}

function responseMeta(requestId, startedAt) {
  return {
    requestId,
    durationMs: Date.now() - startedAt,
    localFirst: true,
    remoteContentSent: false,
  };
}

function toModelPayload(payload) {
  return {
    file: payload.file || payload.fileName || null,
    textPreview: typeof payload.text === "string" ? payload.text.slice(0, 800) : "",
    rowsPreview: Array.isArray(payload.rows) ? payload.rows.slice(0, 8) : [],
    selectedNode: payload.selectedNode || null,
    project: payload.project || null,
  };
}

function createRequestId() {
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseOriginList(raw) {
  return new Set(
    String(raw || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  return !origin || CORS_ORIGINS.has(origin);
}

function hasValidLocalToken(req) {
  if (!LOCAL_API_TOKEN) return false;
  const headerToken = req.headers["x-local-token"];
  const auth = req.headers.authorization || "";
  const bearerToken = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  return headerToken === LOCAL_API_TOKEN || bearerToken === LOCAL_API_TOKEN;
}

function requireLocalToken(req, res) {
  if (!LOCAL_API_TOKEN) {
    return sendJson(res, 403, {
      error: "local_token_required",
      message: "Set CYBER_OFFICE_LOCAL_TOKEN or LOCAL_API_TOKEN before changing model settings.",
    });
  }
  if (!hasValidLocalToken(req)) {
    return sendJson(res, 403, { error: "invalid_local_token" });
  }
  return null;
}
