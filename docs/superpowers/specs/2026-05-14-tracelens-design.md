# TraceLens — LLM 可观测性与评估平台 · 设计文档

> 状态: draft  
> 创建: 2026-05-14

---

## 1. 产品定义

TraceLens 是一个面向 LLM 应用的全链路可观测性平台。提供 Python/TypeScript SDK 手动埋点、API 代理自动拦截、Webhook 接入三种数据收集方式，覆盖 Trace 查看、自动质量评估、Prompt 回归测试、成本/延迟监控和异常告警。

**核心能力：**
- 全链路 Trace 追踪 (span tree + 嵌套调用)
- 自动质量评估 + 人工标注
- Prompt 回归测试 (版本变更前后的基准对比)
- 多维度告警 (成本/延迟/错误率/质量分)
- 成本与用量分析
- Python + TypeScript SDK

---

## 2. 技术栈

| 层 | 选型 |
|---|------|
| 后端 | Hono (Bun) |
| 前端 | Next.js 14 + TypeScript + TailwindCSS |
| 数据库 | SQLite (better-sqlite3) |
| SDK | Python (pypi-ready) + TypeScript (npm-ready) |
| 图表 | Recharts / D3 |
| 实时 | Server-Sent Events (告警推送) |
| 代理 | Hono 中间件 (API Proxy) |

---

## 3. 系统架构

```
┌───────────────────────────────────────────────┐
│              Ingestion Layer                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐      │
│  │Python SDK│ │ JS SDK   │ │API Proxy │      │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘      │
│       │            │            │             │
│       ▼            ▼            ▼             │
│  ┌───────────────────────────────────────┐    │
│  │  POST /api/v1/traces (buffered batch) │    │
│  └───────────────────────────────────────┘    │
└───────────────────────────────────────────────┘
                     │
┌───────────────────────────────────────────────┐
│              Core Services                     │
│                                               │
│  Trace Service     Evaluation Service         │
│  ├─ Span tree      ├─ Auto-scoring (LLM)      │
│  ├─ Tag metadata   ├─ Human annotation        │
│  ├─ Full request/  ├─ Scoring rubrics         │
│  │  response log   └─ Score history           │
│  └─ Search & filter                           │
│                                               │
│  Regression Svc    Alert Service              │
│  ├─ Test suites    ├─ Multi-threshold rules   │
│  ├─ Baseline diff  ├─ Notification channels   │
│  └─ Output compare └─ Alert lifecycle         │
│                                               │
│  Cost Service                                 │
│  ├─ Token pricing × usage                    │
│  ├─ Per-model / per-project breakdown         │
│  └─ Budget tracking                          │
└───────────────────────────────────────────────┘
```

### API 端点

| Method | Path | 描述 |
|--------|------|------|
| POST | /api/v1/traces | 提交 Trace 数据 |
| POST | /api/v1/traces/batch | 批量提交 |
| GET | /api/v1/traces/search | Trace 查询 |
| GET | /api/v1/traces/:id | Trace 详情 (span tree) |
| POST | /api/v1/evaluations | 创建自动评估 |
| GET | /api/v1/evaluations/:id | 评估结果 |
| POST | /api/v1/evaluations/:id/annotate | 人工标注 |
| POST | /api/v1/regressions/suites | 创建回归测试套件 |
| POST | /api/v1/regressions/:id/run | 执行回归测试 |
| GET | /api/v1/regressions/:id/results | 回归测试结果 |
| CRUD | /api/v1/alerts/rules | 告警规则管理 |
| GET | /api/v1/alerts/events | 告警事件历史 |
| GET | /api/v1/cost/overview | 成本总览 |
| GET | /api/v1/sdk/* | SDK 安装文档 |

---

## 4. Trace 数据模型

### 4.1 Trace = Span Tree

```typescript
interface Trace {
  id: string;                    // trace_id
  project_id: string;
  name: string;                  // e.g. "customer-support-chat"
  
  // Root span
  input: ChatMessage[];
  output: ChatMessage[];
  
  // Performance
  start_time: number;
  end_time: number;
  latency_ms: number;
  
  // Model
  model: string;
  provider: string;
  
  // Token
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  
  // Cost
  cost: number;                  // USD
  
  // Status
  status: "success" | "error";
  error_message?: string;
  
  // Metadata
  tags: Record<string, string>;
  user_id?: string;
  session_id?: string;
  
  // Spans (for complex pipelines)
  spans: Span[];
}

interface Span {
  id: string;
  name: string;                  // e.g. "retrieval", "rerank", "generate"
  type: "llm" | "retrieval" | "tool" | "embedding" | "other";
  parent_span_id?: string;
  start_time: number;
  end_time: number;
  input?: any;
  output?: any;
  model?: string;
  prompt_tokens?: number;
  completion_tokens?: number;
  cost?: number;
  status: "success" | "error";
}
```

### 4.2 Trace Explorer 查询

支持按以下维度过滤 + 排序：
- 时间范围、项目、模型、状态、用户 ID、标签
- 延迟区间、Token 范围、成本范围
- 自定义标签键值对
- 全文搜索 input/output 内容

---

## 5. 自动评估系统

### 5.1 评估流水线

```
Trace 流入
  → 匹配评估规则 (按 project + model + tag 过滤)
  → 触发自动评估 (LLM as Judge):
      评分维度 (可配置):
        ├─ Accuracy     (准确性)
        ├─ Relevance    (相关性)
        ├─ Completeness (完整性)
        ├─ Safety       (安全性 - 有害/泄露)
        ├─ Format       (格式正确性)
        └─ Custom       (自定义 rubric)
  → 存储评分
  → 仪表盘汇总: 按时间段/模型/项目的分数趋势
```

### 5.2 人工标注

- 从 Trace Explorer 直接打开标注面板
- 标注类型: Thumbs Up/Down + 评分维度 + 自由文本批注
- 标注队列: 管理员可创建标注任务分配给团队成员
- 标注统计: 标注覆盖率、评分者一致性 (Cohen's Kappa)

---

## 6. 回归测试

### 6.1 测试套件

```typescript
interface RegressionSuite {
  id: string;
  name: string;
  project_id: string;
  
  // Test cases
  cases: TestCase[];
  
  // Configuration
  evaluator: string;        // LLM-as-Judge 模型
  pass_threshold: number;   // 通过分数阈值 (0-1)
}

interface TestCase {
  id: string;
  input: ChatMessage[];     // 固定输入
  expected_keywords?: string[];  // 期望包含的关键词
  expected_structure?: string;   // JSON Schema 或其他结构约束
  rubric?: string;           // 自定义评分标准
}
```

### 6.2 回归执行流程

```
触发回归 (手动 / CI Webhook / 定时)
  → 对每个 Test Case:
      ├─ 调当前模型 → current_output
      ├─ 调 Baseline 模型 → baseline_output (可选)
      ├─ LLM Judge 评分 (current vs expected)
      └─ LLM Judge 对比 (current vs baseline)
  → 聚合结果:
      ├─ 通过率 (% cases above threshold)
      ├─ 平均分数变化 (vs baseline)
      ├─ 回归项 (分数下降的 case)
      └─ 改进项 (分数上升的 case)
  → 生成回归报告
```

### 6.3 CI 集成

```bash
# GitHub Actions / GitLab CI
curl -X POST https://tracelens.local/api/v1/regressions/:id/run \
  -H "Authorization: Bearer $TRACELENS_API_KEY"
```

返回结果 JSON → 可接入 CI 作为 quality gate。

---

## 7. 告警系统

### 7.1 告警规则

| 规则类型 | 触发条件 | 示例 |
|----------|----------|------|
| 延迟飙升 | P95 延迟 > 阈值 (5000ms) | 模型响应变慢 |
| 成本异常 | 小时成本 > 预算 × 200% | 死循环调用 |
| 错误率 | 5 分钟内错误率 > 5% | 模型 API 异常 |
| 质量下降 | 平均评分 < 0.7 (持续 1h) | Prompt 退化 |
| Token 异常 | 单次调用 token > 100K | 异常大请求 |
| 空响应 | 空输出率 > 2% | 模型返回空 |

### 7.2 通知渠道

- 平台内通知 (SSE 实时推送)
- Webhook (Slack / 飞书 / 钉钉)
- 邮件

### 7.3 告警生命周期

```
Firing → Acknowledged (人工确认) → Resolved → 归档
                                    → Escalated → 升级通知
```

---

## 8. SDK 设计

### 8.1 Python SDK

```python
from tracelens import TraceLens

tl = TraceLens(api_key="tl_sk_xxx", project="my-app")

@tl.trace(name="customer-chat")
def chat(message: str) -> str:
    return openai.chat.completions.create(
        model="gpt-4o",
        messages=[{"role": "user", "content": message}]
    )

# Or manual context manager
with tl.span(name="retrieval", type="retrieval") as span:
    docs = search(query)
    span.log(input={"query": query}, output={"docs": docs})
```

### 8.2 TypeScript SDK

```typescript
import { TraceLens } from "@tracelens/node";

const tl = new TraceLens({ apiKey: "tl_sk_xxx", project: "my-app" });

const chat = tl.trace("customer-chat", async (message: string) => {
  return openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: message }],
  });
});
```

### 8.3 API Proxy (零侵入)

```
用户代码请求: https://api.openai.com/v1/chat/completions
  ↓ 改为
代理地址: https://tracelens.local/proxy/v1/chat/completions
  ↓
代理自动记录 Trace → 转发到 OpenAI → 记录响应 → 返回
```

---

## 9. 前端页面结构

```
/dashboard                     → 总览仪表盘 (延迟/成本/错误趋势)
/traces                        → Trace Explorer (搜索+过滤+列表)
/traces/[id]                   → Trace 详情 (span tree + 请求响应原文)
/evaluations                   → 评估中心 (自动评分 + 标注队列)
/evaluations/[id]              → 评估详情 (评分明细 + 标注界面)
/regressions                   → 回归测试套件列表
/regressions/[id]              → 回归测试结果 (通过率/分数变化/详细对比)
/alerts                        → 告警规则管理 + 告警事件时间线
/cost                          → 成本分析 (按模型/项目/时间的成本拆解)
/playground                    → Prompt Playground (手动调试 + 即时 Trace)
/settings                      → 项目设置 (成员 / SDK 接入 / 通知)
```

---

## 10. 数据表设计

```sql
-- 项目
projects (id, name, slug, created_at)

-- Trace
traces (id, project_id, name, input_json, output_json, model, provider, prompt_tokens, completion_tokens, cost, latency_ms, status, error_message, tags_json, user_id, session_id, start_time, end_time, created_at)
spans (id, trace_id, parent_span_id, name, type, input_json, output_json, model, prompt_tokens, completion_tokens, cost, latency_ms, status, created_at)

-- 评估
evaluation_rules (id, project_id, name, filter_json, rubric_json, evaluator_model, enabled, created_at)
evaluation_scores (id, trace_id, rule_id, dimensions_json, overall_score, created_at)
human_annotations (id, trace_id, score, dimensions_json, note, annotator_id, created_at)

-- 回归
regression_suites (id, project_id, name, pass_threshold, created_at)
regression_cases (id, suite_id, input_json, expected_keywords, expected_structure, rubric, created_at)
regression_runs (id, suite_id, pass_rate, avg_score, results_json, triggered_by, created_at)

-- 告警
alert_rules (id, project_id, type, threshold, condition, notification_channels_json, enabled, created_at)
alert_events (id, rule_id, triggered_value, status, acknowledged_by, resolved_at, created_at)

-- 用户
users (id, email, password_hash, name, created_at)
project_members (project_id, user_id, role)  -- admin | member | viewer
api_keys (id, project_id, key_hash, key_prefix, name, created_at)
```

---

## 11. SDK 发布

- **Python**: 独立发布到 PyPI (`pip install tracelens`)，在 `sdks/python/` 维护
- **TypeScript**: 独立发布到 npm (`@tracelens/node`)，在 `sdks/typescript/` 维护
- 两个 SDK 共享核心逻辑：Trace 序列化格式、Span 生命周期、批量上报

---

## 12. 非功能性指标

| 指标 | 目标 |
|------|------|
| Trace 写入延迟 | < 10ms (SDK 异步，不阻塞主调用) |
| Trace 查询 (千万级) | < 500ms |
| 自动评估 | < 30s (批量 100 条) |
| 回归测试 (20 cases) | < 60s |
| SDK 上报吞吐 | 10K traces/s |
| 前端 LCP | < 2s |

---

## 13. 安全设计

- Trace 数据隔离: 通过 project_id + api_key 保证项目间数据不可见
- Trace 数据: 支持自定义脱敏规则 (regex 替换 email/phone/ssn)
- SDK 端: API Key 仅在初始化时传入，不上报
- 代理模式: 请求/响应体可配置脱敏，不记录敏感字段
- 数据保留: 可配置 TTL (默认 90 天自动清理)

---

## 14. 测试策略

- **SDK 集成测试**: Python/TS SDK 的 trace/span 生命周期
- **批量写入**: 高吞吐场景下缓冲批量的正确性
- **评估引擎**: mock LLM Judge 响应，验证评分聚合
- **回归测试**: 固定输入/输出对，验证评分一致性
- **告警**: 注入异常数据，验证规则触发与通知
- **E2E**: Playwright — SDK 上报 → Trace Explorer → 评估流程 → 回归测试

---

## 15. 项目结构

```
tracelens/
├── server/                       # Hono 后端
│   ├── src/
│   │   ├── routes/               # REST API
│   │   ├── services/             # Trace / Evaluation / Regression / Alert / Cost
│   │   ├── proxy/                # API 代理中间件
│   │   ├── db/                   # SQLite schema & queries
│   │   └── index.ts
│   └── tests/
├── web/                          # Next.js 前端
│   ├── app/                      # App Router 页面
│   └── components/
├── sdks/
│   ├── python/                   # Python SDK
│   │   ├── tracelens/
│   │   │   ├── __init__.py
│   │   │   ├── client.py         # 核心客户端
│   │   │   ├── span.py           # Span 上下文管理器
│   │   │   └── decorators.py     # @trace 装饰器
│   │   └── setup.py
│   └── typescript/               # TypeScript SDK
│       ├── src/
│       │   ├── index.ts
│       │   ├── client.ts
│       │   └── span.ts
│       └── package.json
├── shared/
│   └── types.ts
└── package.json
```
