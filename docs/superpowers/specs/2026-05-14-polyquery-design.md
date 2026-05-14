# PolyQuery — AI 多模型网关 · 设计文档

> 状态: draft  
> 创建: 2026-05-14

---

## 1. 产品定义

PolyQuery 是一个企业级 AI 多模型网关，提供统一 API 端点接入 OpenAI / Anthropic / Google / OpenAI-兼容 等多供应商模型。核心能力：智能路由、语义缓存、成本追踪、Prompt 版本管理、多租户 RBAC。

**两个入口：**
- **Admin Console** — 团队管理、用量监控、路由配置、预算告警
- **Developer Portal** — API 文档、Playground、Key 管理、使用统计

---

## 2. 技术栈

| 层 | 选型 |
|---|------|
| 运行时 | Node.js (Bun) |
| HTTP 框架 | Hono |
| 前端 | Next.js 14 App Router + TypeScript + TailwindCSS |
| 数据库 | SQLite (better-sqlite3) |
| 向量索引 | 内存 HNSW (hnswlib-node) |
| Embedding | text-embedding-3-small |
| 状态管理 | Zustand |
| 图表 | Recharts |
| 实时 | Server-Sent Events |

---

## 3. 系统架构

```
Client Layer
  ├─ Admin Console (Next.js)     → /admin/*
  ├─ Developer Portal (Next.js)  → /developer/*
  └─ API Consumers (HTTP/SDK)    → /v1/*

Gateway Core (Hono)
  ├─ Auth Middleware          → API Key 验证 + 速率限制
  ├─ Router                   → 显式路由 / 智能路由
  ├─ Cache Layer              → L1 精确 + L2 语义
  ├─ Fallback Engine          → 调用失败自动降级
  ├─ Model Adapters           → 统一接口，多供应商适配
  ├─ Cost Tracker             → 每次调用的 token 成本记录
  └─ Audit Logger             → 全量调用日志

Data Layer
  ├─ SQLite (better-sqlite3)  → 用户、租户、Key、用量、预算
  └─ 内存 HNSW               → 语义缓存向量索引
```

### API 端点设计

| Method | Path | 描述 |
|--------|------|------|
| POST | /v1/chat/completions | 统一聊天接口（显式路由） |
| POST | /v1/smart | 智能路由入口 |
| GET | /v1/models | 可用模型列表及实时状态 |
| POST | /admin/auth/login | Admin 登录 |
| GET | /admin/dashboard/overview | 用量总览数据 |
| CRUD | /admin/workspaces/* | 工作空间管理 |
| CRUD | /admin/projects/* | 项目管理 |
| CRUD | /admin/api-keys/* | API Key 管理 |
| CRUD | /admin/routing-rules/* | 路由规则管理 |
| GET | /admin/prompts/* | Prompt 版本管理 |
| GET | /admin/cost/* | 成本分析与报表 |
| GET | /admin/logs/* | 调用日志检索 |
| GET | /developer/docs/* | API 文档（OpenAPI） |
| POST | /developer/playground | Playground 调用（沙箱） |
| GET | /developer/stats | 个人用量统计 |

---

## 4. 智能路由策略

### 4.1 显式路由

```
POST /v1/chat/completions
{
  "model": "openai/gpt-4o",
  "messages": [...],
  "temperature": 0.7
}
```

- 格式: `provider/model_name`
- 网关仅做：认证 → 限流 → 适配器转发 → 日志

### 4.2 智能路由

```
POST /v1/smart
{
  "task": "translation",         // 任务类型标识
  "quality": "high",             // low | medium | high | best
  "max_cost_per_1k": 0.03,      // 可选：成本上限
  "max_latency_ms": 3000,       // 可选：延迟上限
  "messages": [...]
}
```

### 4.3 评分算法

每个候选模型 4 维加权评分，取最高分：

| 维度 | 默认权重 | 数据来源 |
|------|---------|----------|
| 成本 | 40% | 供应商公开价格 × 实时汇率 |
| 质量 | 30% | 历史评估数据 / 默认基准 |
| 延迟 | 20% | 滑动窗口近 100 次 P50 延迟 |
| 可用率 | 10% | 滑动窗口近 100 次成功率 |

**自适应调整：** 创作类任务质量→50%、成本→25%；简单分类任务成本→60%、质量→15%。

### 4.4 Fallback 链

```
主模型失败 → 同供应商降级 (gpt-4o→gpt-4o-mini)
          → 异供应商切换 (OpenAI→Anthropic)
          → 本地模型兜底 (Ollama/vLLM)
          → 返回降级响应 (含 fallback_trace)
```

最多 3 次尝试，超时递减：30s → 15s → 8s。

---

## 5. 分级缓存

### L1 — 精确缓存

- Key: SHA256(model + sorted_messages_json + params)
- 命中直接返回，不走模型调用
- 存储: 内存 LRU Map (max 10,000)
- TTL: 可配置，默认 1h

### L2 — 语义缓存

- 请求 Embedding → HNSW 检索 top-5
- 余弦相似度 ≥ 0.92 → 复用响应
- 存储: 内存 HNSW 索引 (max 50,000, dim=1536)
- 写入: 异步批量写入，不阻塞主请求

### 缓存运维

- 热门 Prompt 自动提升: 3 次同语义请求 → L1 预热
- 管理后台: 命中率图表、按模型/任务维度下钻
- 手动清除: 按模型、时间范围、全量

---

## 6. 多租户 & RBAC

### 模型层级

```
Organization → Workspace → Project → APIKey
```

### 角色权限矩阵

| 权限 | Owner | Admin | Member | Viewer | Developer |
|------|-------|-------|--------|--------|-----------|
| 管理成员 | ✓ | ✓ | | | |
| CRUD APIKey | ✓ | ✓ | ✓ | | |
| 配置路由规则 | ✓ | ✓ | ✓ | | |
| 查看用量/费用 | ✓ | ✓ | ✓ | ✓ | |
| 设置预算告警 | ✓ | ✓ | | | |
| API Playground | ✓ | ✓ | ✓ | ✓ | ✓ |
| 调用 API | ✓ | ✓ | ✓ | | ✓ |
| 访问文档站 | | | | | ✓ |

### 预算继承

```
Project 预算 (可选) → Workspace 预算 (可选) → Organization 预算 (必填)
校验顺序: 先消费 Project 预算，再向上累加校验
超预算行为: 返回 429，Admin 可配置为软限制 (仅告警)
```

---

## 7. 适配器设计

### 统一接口

```typescript
interface ModelAdapter {
  readonly provider: string;
  readonly models: string[];
  
  chat(request: ChatRequest): Promise<ChatResponse>;
  stream(request: ChatRequest): AsyncGenerator<ChatChunk>;
  checkHealth(): Promise<HealthStatus>;
}

interface HealthStatus {
  available: boolean;
  latency_ms: number;
  success_rate_1h: number;
  last_error?: string;
}
```

### 适配器清单

| Adapter | 协议 | 说明 |
|---------|------|------|
| OpenAIAdapter | OpenAI REST API | gpt-4o, gpt-4o-mini, o1, etc. |
| AnthropicAdapter | Anthropic Messages API | Claude Opus 4.7, Sonnet 4.6, etc. |
| GoogleAdapter | Google AI Gemini API | gemini-2.5-pro, etc. |
| OpenAICompatAdapter | OpenAI-compatible endpoint | vLLM, Ollama, LiteLLM, etc. |

### 请求/响应标准化

所有适配器输入/输出统一为 OpenAI Chat Completion 格式（业界事实标准），非 OpenAI 供应商在适配器内部做格式转换。

---

## 8. 成本追踪 & 预算

### 定价模型数据

系统内建各模型定价表（可后台更新）：

| 模型 | Input $/1M tokens | Output $/1M tokens |
|------|-------------------|--------------------|
| gpt-4o | 2.50 | 10.00 |
| gpt-4o-mini | 0.15 | 0.60 |
| claude-opus-4-7 | 15.00 | 75.00 |
| claude-sonnet-4-6 | 3.00 | 15.00 |
| gemini-2.5-pro | 1.25 | 10.00 |

### 成本计算流程

```
调用完成 → 读取 response.usage (prompt_tokens + completion_tokens)
        → 查定价表 → 计算本次成本
        → 写入 usage_records 表
        → 更新 Project/Workspace/Org 累计消费
        → 检查预算阈值 (80%/90%/100%) → 触发告警
```

### 预算告警

- 阈值: 80%（提醒）/ 90%（警告）/ 100%（拦截或告警）
- 通知: Admin Console 内通知 + Webhook（Slack/飞书/邮件）
- 预算周期: 月，每月 1 日重置

---

## 9. Prompt 版本管理

### 功能

- 创建/编辑/删除 Prompt 模板（支持 `{{variable}}` 占位符）
- 版本历史: 每次修改自动保存旧版本，支持回滚
- A/B 测试: 绑定 2 个 Prompt 版本到同一路由规则，按流量比例分流
- 评估: 记录各版本的 token 消耗、延迟、成功率

### 数据模型

```sql
prompts (id, project_id, name, current_version, created_at)
prompt_versions (id, prompt_id, version, content, created_by, created_at)
prompt_ab_tests (id, project_id, version_a_id, version_b_id, traffic_split, started_at, ended_at)
```

---

## 10. Developer Portal

### API Playground

- 沙箱环境，调用不计费（或单独限额）
- 支持选择模型、输入 messages、选择 Prompt 模板
- 实时显示响应、token 用量、延迟、成本估算
- 代码示例一键复制（curl / Python / JavaScript / Go）

### API 文档

- 基于 OpenAPI 3.0 自动生成
- 每个端点显示请求/响应示例
- 显示调用者自己的 API Key，示例即时可用

---

## 11. 前端路由 & 页面结构

### Admin Console

```
/admin                          → 重定向到 Dashboard
/admin/dashboard                → 用量总览（图表）
/admin/workspaces              → Workspace 列表
/admin/workspaces/[id]          → Workspace 详情 & Projects
/admin/workspaces/[id]/projects/[pid] → Project 详情 & Keys
/admin/routing                  → 路由规则管理
/admin/prompts                  → Prompt 模板库
/admin/prompts/[id]             → Prompt 详情 & 版本历史
/admin/cost                     → 成本中心（报表 & 预算）
/admin/logs                     → 调用日志检索
/admin/settings                 → 组织设置 & 成员管理
```

### Developer Portal

```
/developer                      → 首页 & Quickstart
/developer/docs                 → API 参考文档
/developer/playground           → API Playground
/developer/keys                 → 我的 API Keys
/developer/stats                → 我的用量统计
```

---

## 12. 数据表设计

```sql
-- 租户
organizations (id, name, slug, plan, budget_monthly, created_at)
workspaces (id, org_id, name, budget_monthly, rate_limit, created_at)
projects (id, workspace_id, name, default_model, budget_monthly, created_at)

-- 认证
api_keys (id, project_id, key_hash, key_prefix, name, role, rate_limit, expires_at, last_used_at, is_active, created_at)
users (id, email, password_hash, name, created_at)
user_roles (user_id, scope_type, scope_id, role)  -- scope: org|workspace|project

-- 调用
usage_records (id, api_key_id, project_id, model, provider, prompt_tokens, completion_tokens, cost, latency_ms, cached, fallback_used, fallback_trace, status, error, created_at)

-- 预算
budget_alerts (id, scope_type, scope_id, threshold_pct, action, webhook_url, enabled)

-- 路由
routing_rules (id, project_id, name, task_filter, model_constraints, fallback_chain, priority, enabled)

-- Prompt
prompts (id, project_id, name, current_version, created_at)
prompt_versions (id, prompt_id, version, content, created_by, created_at)
prompt_ab_tests (id, project_id, version_a_id, version_b_id, traffic_split, started_at, ended_at)
```

---

## 13. 安全设计

- API Key: 生成时返回明文一次，存储 SHA256 hash，前端只展示前缀 (poly_sk_xxxx...xxxx)
- 速率限制: 全局 1000 req/min + 每 Key 可配置，滑动窗口
- 输入校验: messages 长度上限 (100k chars)、temperature 范围 [0, 2]
- CORS: API 端点开放，Admin/Developer 端点限制同源
- SQLite: 使用 WAL 模式 + 参数化查询防注入

---

## 14. 部署模式

- 开发: `bun run dev` 启动 Hono + Next.js
- 单机部署: SQLite + 内存缓存 = 零外部依赖
- 上线建议: 反向代理 (Nginx/Caddy) + HTTPS
- 数据库: 以 SQLite 为准，架构预留 PostgreSQL 切换接口（export DB_DRIVER=postgres）

---

## 15. 非功能性指标

| 指标 | 目标 |
|------|------|
| API 请求延迟 (无缓存) | < 额外 50ms 网关开销 |
| API 请求延迟 (L1 缓存命中) | < 10ms |
| 语义缓存检索 | < 30ms |
| 并发能力 | 1000 req/s 单机 |
| 前端 LCP | < 2s |
| 前端 Lighthouse | ≥ 90 |

---

## 16. 测试策略

- **单元测试**: 适配器、路由算法、缓存逻辑、成本计算
- **集成测试**: 完整请求生命周期、Fallback 链、预算校验
- **E2E**: Playwright — Admin Console 核心流程、Developer Portal Playground
- **负载测试**: k6 — 缓存命中率与并发吞吐量

---

## 17. 项目结构

仓库根目录 (`mid-level-claude-projects/`) 下 6 个独立项目文件夹：

```
mid-level-claude-projects/
├── polyquery/              # AI 多模型网关
├── documind/               # 文档合规审查平台
├── collab-canvas/          # 实时协作智能白板
├── tracelens/              # LLM 可观测性平台
├── devpulse-ai/            # 智能运维事故响应
├── servmind/               # 智能工单客服平台
└── docs/
    └── superpowers/
        └── specs/          # 所有设计文档
```

**PolyQuery 内部结构：**

```
polyquery/
├── gateway/                # Hono API 网关
│   ├── src/
│   │   ├── adapters/       # 模型供应商适配器
│   │   ├── cache/          # L1 + L2 缓存
│   │   ├── core/           # 路由引擎、fallback、限流
│   │   ├── db/             # SQLite schema & queries
│   │   ├── middleware/     # Auth、限流、日志
│   │   ├── routes/         # API 端点
│   │   └── index.ts
│   └── tests/
├── web/                    # Next.js 前端
│   ├── app/
│   │   ├── admin/          # Admin Console 页面
│   │   ├── developer/      # Developer Portal 页面
│   │   └── layout.tsx
│   └── components/
├── shared/                 # 共享类型 & 工具
│   └── types.ts
└── package.json
```
