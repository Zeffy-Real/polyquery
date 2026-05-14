# PolyQuery — 企业级 AI 多模型网关

> 一个 API 接入所有 AI 模型。智能路由、语义缓存、预算管控，面向中文用户的企业级 AI 网关解决方案。

[![License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![Bun](https://img.shields.io/badge/runtime-Bun-orange)](https://bun.sh)
[![Next.js](https://img.shields.io/badge/framework-Next.js%2014-black)](https://nextjs.org)

<p align="center">
  <img src="./screenshots/06-admin-login.png" alt="管理后台登录" width="48%">
  <img src="./screenshots/01-developer-home.png" alt="开发者门户" width="48%">
</p>

## 项目简介

PolyQuery 是一个企业级 AI 多模型网关，提供统一的 API 端点来访问 OpenAI、Anthropic、Google Gemini 及各类兼容接口的 AI 模型。内置智能路由、多级缓存、故障转移、成本追踪和多租户 RBAC 权限管理。

**作者：**[Zeffy-Real](https://github.com/Zeffy-Real)

## 核心功能

| 功能 | 说明 |
|------|------|
| **多模型接入** | 统一接入 OpenAI、Anthropic、Google Gemini、OpenAI 兼容接口 |
| **Mock 演示模式** | 内置 Mock 适配器，无需真实 API 密钥即可完整体验所有功能 |
| **智能路由** | 根据成本、质量、延迟和实时可用性自动选择最佳模型 |
| **多级缓存** | L1 精确缓存（LRU）+ L2 语义相似度缓存，大幅降低延迟与成本 |
| **故障转移** | 多级回退链，提供商故障时自动切换，附带完整跟踪日志 |
| **成本追踪** | 按 Token 精确计费，月度预算监控与告警 |
| **多租户 RBAC** | 组织 → 工作空间 → 项目 → API 密钥，四级权限体系 |
| **管理控制台** | 仪表盘、工作空间/项目管理、用量日志（中文界面） |
| **开发者门户** | API Playground、在线文档、密钥管理、用量统计（中文界面） |

## 技术栈

| 层 | 技术 |
|----|------|
| **网关服务器** | [Hono](https://hono.dev) + [Bun](https://bun.sh) |
| **管理前端** | [Next.js 14](https://nextjs.org) + TypeScript（App Router） |
| **数据库** | SQLite（`bun:sqlite`） |
| **共享类型** | TypeScript（Monorepo `shared/`） |
| **截图方案** | Chrome Headless（1440×900 PNG） |

## 项目结构

```
polyquery/
├── gateway/                 # Hono API 网关（端口 3001）
│   └── src/
│       ├── adapters/        # 模型适配器（OpenAI, Anthropic, Google, Mock）
│       ├── cache/           # L1 + L2 缓存
│       ├── core/            # 路由引擎、故障转移、加密
│       ├── db/              # 数据库 Schema 与种子数据
│       ├── middleware/      # 认证、限流、审计日志
│       ├── routes/          # API 路由（v1 网关 + admin 管理）
│       └── services/        # 租户管理、用量追踪
├── web/                     # Next.js 14 前端（端口 3000）
│   └── src/
│       ├── app/
│       │   ├── admin/       # 管理控制台（登录/仪表盘/工作空间）
│       │   └── developer/   # 开发者门户（文档/Playground/密钥/统计）
│       ├── components/      # 共享组件（布局/侧边栏）
│       └── lib/             # API 客户端、认证上下文
├── shared/                  # 共享 TypeScript 类型定义
└── screenshots/             # 项目截图
```

## 快速开始

### 环境要求

- [Bun](https://bun.sh) ≥ 1.3
- Windows / macOS / Linux

### 安装与启动

```bash
# 1. 克隆仓库
git clone https://github.com/Zeffy-Real/polyquery.git
cd polyquery

# 2. 安装依赖
bun install

# 3. 启动网关（终端 1）
cd gateway
bun run src/index.ts

# 4. 启动前端（终端 2）
cd web
bunx next dev -p 3000
```

### 访问地址

| 服务 | 地址 |
|------|------|
| 网关 API | http://localhost:3001 |
| 健康检查 | http://localhost:3001/health |
| 管理控制台 | http://localhost:3000/admin |
| 开发者门户 | http://localhost:3000/developer |

### 演示账号

| 字段 | 值 |
|------|-----|
| 邮箱 | `admin@polyquery.local` |
| 密码 | `admin123` |

## API 示例

### 列出模型（Mock 演示无需 API 密钥）

```bash
curl http://localhost:3001/v1/models
```

### 对话补全

```bash
curl -X POST http://localhost:3001/v1/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mock/gpt-4o",
    "messages": [{"role": "user", "content": "你好，请介绍一下自己"}]
  }'
```

### 智能路由

```bash
curl -X POST http://localhost:3001/v1/smart \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "写一首关于编程的诗"}],
    "taskType": "creative",
    "priority": "quality"
  }'
```

## 页面截图

| 页面 | 预览 |
|------|------|
| 开发者门户 | ![开发者门户](./screenshots/01-developer-home.png) |
| API 文档 | ![API 文档](./screenshots/02-developer-docs.png) |
| Playground | ![Playground](./screenshots/03-developer-playground.png) |
| 密钥管理 | ![密钥管理](./screenshots/04-developer-keys.png) |
| 用量统计 | ![用量统计](./screenshots/05-developer-stats.png) |
| 管理后台登录 | ![管理后台登录](./screenshots/06-admin-login.png) |
| 管理仪表盘 | ![管理仪表盘](./screenshots/07-admin-dashboard.png) |
| 工作空间 | ![工作空间](./screenshots/08-admin-workspaces.png) |

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `GATEWAY_PORT` | `3001` | 网关服务器端口 |
| `DATABASE_PATH` | `./data/polyquery.db` | SQLite 数据库路径 |
| `OPENAI_API_KEY` | - | OpenAI API 密钥（可选，使用 Mock 时无需配置） |
| `ANTHROPIC_API_KEY` | - | Anthropic API 密钥（可选） |
| `GOOGLE_API_KEY` | - | Google Gemini API 密钥（可选） |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | 前端 API 地址 |

## 许可证

MIT © [Zeffy-Real](https://github.com/Zeffy-Real)
