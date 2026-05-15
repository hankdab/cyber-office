# 部署说明

本文档覆盖赛博office 当前 React/Vite 前端 demo 的本地开发、生产构建、静态部署和 Docker 部署流程。当前 Docker 镜像只服务前端 `dist/` 静态文件；后端 agent 后续补齐 `server/` 后，可按本文末尾的组合部署位置接入。

## 环境要求

- Node.js 20 或更高版本。
- npm，项目已包含 `package-lock.json`，默认使用 `npm ci` 安装依赖。
- Docker / Docker Compose 为可选项，仅 Docker 部署需要。
- 如需接入 DeepSeek、OpenAI、Ollama 或本地 OpenAI-compatible API，先复制 `.env.example` 为 `.env`，再填入本机配置。

重要约束：

- `VITE_` 开头的变量会被打进浏览器产物，只能放公开配置，不能放 API Key。
- DeepSeek/OpenAI 等真实密钥应留给后端服务读取。当前纯前端 demo 不应直接携带云端 API Key。
- `CYBER_OFFICE_LOCAL_TOKEN` 是本机 API 的管理 token，至少在开启模型配置修改或真实模型调用前设置。
- 静态部署需要支持 SPA fallback，即未知路径回退到 `index.html`。

## 本地开发

```bash
cp .env.example .env
scripts/dev.sh
```

脚本会检查 Node.js、npm 和依赖目录；如果没有 `node_modules/`，会先执行 `npm ci`。默认开发地址：

```text
http://127.0.0.1:5173
```

也可以直接使用项目已有脚本：

```bash
npm ci
npm run dev
```

## 生产构建与本地预览

生产构建：

```bash
scripts/build.sh
```

构建完成后产物位于：

```text
dist/
```

本地预览生产产物：

```bash
scripts/preview.sh
```

默认预览地址：

```text
http://127.0.0.1:4173
```

## 静态部署

适合 Nginx、Caddy、Apache、对象存储、CDN 源站等只托管静态文件的环境。

```bash
scripts/deploy-static.sh /var/www/cyber-office
```

脚本会在缺少 `dist/index.html` 时自动构建，然后把 `dist/` 同步到目标目录。服务器侧至少需要：

- Web root 指向同步后的目标目录。
- `/assets/` 可长期缓存。
- 其他前端路由回退到 `index.html`。
- 后续如果接后端 API，可把 `/api/` 反向代理到后端服务。

仓库里的 `nginx.conf` 已包含上述前端静态服务配置和后端代理占位块。

## Docker 部署

当前 Dockerfile 使用两阶段构建：

1. `node:22-alpine` 安装依赖并执行 `npm run build`。
2. `nginx:1.27-alpine` 只复制并服务 `dist/`。

单独构建镜像：

```bash
scripts/docker-build.sh
```

运行容器：

```bash
docker run --rm -p 8080:80 cyber-office-web:local
```

访问：

```text
http://127.0.0.1:8080
```

使用 Docker Compose：

```bash
cp .env.example .env
WEB_PORT=8080 docker compose up --build -d
```

停止：

```bash
docker compose down
```

健康检查地址：

```text
http://127.0.0.1:8080/healthz
```

注意：Vite 环境变量在构建阶段写入前端产物。修改 `.env` 后如果变量以 `VITE_` 开头，需要重新执行 `docker compose up --build -d` 或重新构建镜像。

## AI 与本地 API 配置

`.env.example` 已覆盖以下配置区域：

- DeepSeek：`DEEPSEEK_BASE_URL`、`DEEPSEEK_API_KEY`、`DEEPSEEK_MODEL`
- OpenAI：`OPENAI_BASE_URL`、`OPENAI_API_KEY`、`OPENAI_MODEL`、`OPENAI_EMBEDDING_MODEL`
- Ollama：`OLLAMA_BASE_URL`、`OLLAMA_MODEL`
- 本地 OpenAI-compatible 服务：`LOCAL_AI_BASE_URL`、`LOCAL_AI_API_KEY`、`LOCAL_AI_MODEL`
- 本地业务 API：`LOCAL_API_HOST`、`LOCAL_API_PORT`、`CORS_ORIGIN`、`CYBER_OFFICE_LOCAL_TOKEN`，默认 `http://127.0.0.1:5174`
- 前端公开配置：`VITE_PUBLIC_API_BASE_URL`、`VITE_AI_PROVIDER`、`VITE_AI_BASE_URL`、`VITE_LOCAL_API_BASE_URL`

真实 API Key 不要提交到 Git。前端只读取公开配置，后端服务读取无 `VITE_` 前缀的密钥变量，并会自动加载项目根目录 `.env` 或 `server/.env`。

## 后端组合部署预留

后续如果 `server/` 补齐，可以按这个位置组合：

1. 在 `docker-compose.yml` 中启用或补全 `cyber-office-server` 服务。
2. 在 `.env` 中填写 DeepSeek/OpenAI/Ollama/本地 API 的服务端变量。
3. 在 `nginx.conf` 中启用 `/api/` 反向代理块。
4. 前端构建时把 `VITE_PUBLIC_API_BASE_URL` 设为 `/api` 或实际 API 网关地址。

示例：

```bash
VITE_PUBLIC_API_BASE_URL=/api docker compose up --build -d
```
