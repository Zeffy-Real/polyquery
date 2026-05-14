# DevPulse AI — 智能运维事故响应平台 · 设计文档

> 状态: draft  
> 创建: 2026-05-14

---

## 1. 产品定义

DevPulse AI 是一个智能运维事故管理平台。聚合来自 PagerDuty / Prometheus / Grafana / 自定义 Webhook 的告警与日志，通过异常检测算法和 LLM 驱动的根因分析，自动构建事故时间线、生成处理 Runbook，并在事后输出复盘报告。

**核心能力：**
- 多源告警/日志聚合 (Webhook + Collector Agent)
- 统计异常检测 + LLM 根因分析
- 事故时间线自动构建
- AI Runbook 生成 (分步处理指导)
- 智能告警分级与路由通知
- Postmortem 事故复盘报告

---

## 2. 技术栈

| 层 | 选型 |
|---|------|
| 后端 | Python FastAPI |
| 异步任务 | Celery + Redis |
| 前端 | Next.js 14 + TypeScript + TailwindCSS |
| 数据库 | SQLite (SQLAlchemy) |
| 日志存储 | 本地文件 (滚动归档) |
| AI | OpenAI / Anthropic API |
| 通知 | Slack / 飞书 / 钉钉 / PagerDuty / Email Webhook |
| 图表 | Recharts / D3 |

---

## 3. 系统架构

```
┌───────────────────────────────────────────────────────┐
│                 Ingestion Layer                        │
│                                                       │
│  Third-Party Webhooks:                                │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐             │
│  │PagerDuty │ │Prometheus│ │ Grafana  │  ...更多     │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘             │
│       │            │            │                     │
│       ▼            ▼            ▼                     │
│  ┌────────────────────────────────────────────────┐  │
│  │  POST /api/webhooks/:source                     │  │
│  │  → 标准化为 AlertEvent                          │  │
│  │  → 存储 + 触发 Incident 流程                     │  │
│  └────────────────────────────────────────────────┘  │
│                                                       │
│  Collector Agent (可选, 轻量 sidecar):                │
│  ┌──────────────────────────────────────────────┐    │
│  │ logtail → filter → buffer → POST /api/logs    │    │
│  └──────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────┘
                         │
┌───────────────────────────────────────────────────────┐
│                  Core Engine                           │
│                                                       │
│  Incident Manager:                                    │
│  AlertEvent 流入 → 去重/聚合 (时间窗口 5min)          │
│  → 新建 Incident 或 关联已有 Incident                 │
│  → 触发 Anomaly Detection + Root Cause Analysis       │
│                                                       │
│  Anomaly Detector:                                    │
│  ┌──────────────────────────────────────────────┐    │
│  │ 统计方法: 滑动窗口均值 + 标准差阈值 (3-sigma)│    │
│  │ 时间序列: 历史趋势对比 (同环比)              │    │
│  │ 频率检测: 事件频率突变检测                    │    │
│  │ LLM 辅助: 对异常日志聚类 + 语义模式识别      │    │
│  └──────────────────────────────────────────────┘    │
│                                                       │
│  Root Cause Analyzer (LLM):                           │
│  ┌──────────────────────────────────────────────┐    │
│  │ 输入: Incident 关联的所有日志 + 告警          │    │
│  │ + 服务拓扑 (可选, 手动配置)                   │    │
│  │ → LLM 分析:                                    │    │
│  │   ├─ 根因假设 (排名, 含置信度)                │    │
│  │   ├─ 证据链 (引用具体日志行)                  │    │
│  │   ├─ 影响范围                                  │    │
│  │   └─ 建议处理步骤                              │    │
│  └──────────────────────────────────────────────┘    │
│                                                       │
│  Timeline Builder:                                    │
│  自动按时间序排列:                                    │
│  ├─ 第一个异常信号                                   │
│  ├─ 告警触发                                         │
│  ├─ 相关服务状态变更                                 │
│  ├─ 人工操作 (通过集成获取)                          │
│  └─ 恢复确认                                         │
│                                                       │
│  Runbook Generator:                                   │
│  基于根因分析结果 + 历史相似事故                      │
│  → LLM 生成分步处理指导:                              │
│     1. 即时止血 (紧急)                               │
│     2. 问题诊断 (收集更多信息)                        │
│     3. 修复步骤                                      │
│     4. 验证步骤                                      │
│     5. 回滚方案                                      │
│                                                       │
│  Postmortem Generator:                                │
│  事故解决后 → 聚合所有数据                            │
│  → LLM 生成结构化复盘报告:                            │
│     ├─ 摘要                                           │
│     ├─ 时间线                                         │
│     ├─ 根因                                           │
│     ├─ 影响 (持续时间 / 影响范围)                     │
│     ├─ 处理过程                                       │
│     ├─ 经验教训                                       │
│     └─ Action Items (带负责人)                        │
│                                                       │
│  Alert Router:                                        │
│  ┌──────────────────────────────────────────────┐    │
│  │ 分级: SEV0 (全员) / SEV1 (值班) / SEV2 (通知)│    │
│  │ 通知: Slack / 飞书 / 钉钉 / PagerDuty         │    │
│  │ 升级: SEV2 持续 30min 未处理 → 升级 SEV1      │    │
│  │ 值班: 对接 PagerDuty / OpsGenie 排班          │    │
│  └──────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────┘
```

### API 端点

| Method | Path | 描述 |
|--------|------|------|
| POST | /api/webhooks/pagerduty | PagerDuty Webhook |
| POST | /api/webhooks/prometheus | Prometheus AlertManager Webhook |
| POST | /api/webhooks/grafana | Grafana Alerting Webhook |
| POST | /api/webhooks/custom | 自定义 Webhook |
| POST | /api/logs | Collector 日志推送 |
| GET | /api/incidents | 事故列表 |
| GET | /api/incidents/active | 活跃事故 |
| POST | /api/incidents | 手动创建事故 |
| GET | /api/incidents/:id | 事故详情 + 时间线 |
| POST | /api/incidents/:id/analyze | 触发 AI 根因分析 |
| GET | /api/incidents/:id/runbook | AI 处理建议 |
| POST | /api/incidents/:id/resolve | 标记为已解决 |
| GET | /api/incidents/:id/postmortem | 复盘报告 |
| GET | /api/analytics/overview | 事故统计 (MTTR/频率/趋势) |
| GET | /api/services | 服务拓扑管理 |
| CRUD | /api/escalation-policies | 告警升级策略 |

---

## 4. 异常检测算法

### 4.1 统计基线检测

```
滑动窗口: 60min
粒度: 1min 桶
阈值: mean ± 3 × stddev

对每个监控指标:
  current_value = 最近 1min 事件计数
  baseline_window = 过去 60min (不含当前)
  μ = mean(baseline_window)
  σ = stddev(baseline_window)
  
  if |current_value - μ| > 3σ:
    → Anomaly Flag (z-score 记录)
```

### 4.2 频率突变检测

```
泊松分布模型:
  时间窗口内事件数 ~ Poisson(λ)
  λ = 历史平均频率
  P(X >= current_count) < 0.001 → 异常
```

### 4.3 LLM 辅助聚类

```
异常日志行 → Embedding → K-Means 聚类 (K=5)
            → 每类提取代表日志
            → LLM 总结每类的语义模式
            → 标记: "DB连接超时" / "内存溢出" / "网络不可达" 等
```

---

## 5. 事故生命周期

```
                ┌──────────┐
                │  Alert   │
                │ 触发     │
                └────┬─────┘
                     ▼
                ┌──────────┐
                │ Triggered│ ← 去重/聚合 (5min)
                └────┬─────┘
                     ▼
                ┌──────────┐
                │Acknowledged│ ← 值班人确认
                └────┬─────┘
                     ▼
             ┌───────────────┐
             │  Investigating│ ← AI 根因分析
             └───────┬───────┘
                     ▼
             ┌───────────────┐
             │   Mitigating  │ ← 执行 Runbook
             └───────┬───────┘
                     ▼
             ┌───────────────┐
             │    Resolved   │
             └───────┬───────┘
                     ▼
             ┌───────────────┐
             │  Postmortem   │ ← AI 生成复盘报告
             └───────────────┘
```

---

## 6. 前端页面结构

```
/dashboard                       → 实时事故面板 (活跃事故、统计卡片)
/incidents                       → 事故列表 (过滤: 状态/严重级/时间)
/incidents/[id]                  → 事故详情
├─ 顶部: 事故标题 / 状态 / 严重级
├─ 左侧: 时间线 (事件/操作/分析 按时间序)
├─ 中间: 根因分析面板 (LLM 分析结果)
├─ 右侧: Runbook (处理建议步骤)
└─ 下方: 关联日志查看器
/incidents/[id]/postmortem       → 复盘报告 (可编辑、导出 PDF)
/services                        → 服务拓扑图管理
/escalation-policies             → 升级策略配置
/integrations                    → 第三方集成管理 (Webhook 配置)
/settings                        → 通知渠道、值班表
```

---

## 7. 数据表设计

```sql
-- 事故
incidents (id, title, severity, status, source, source_ref, started_at, resolved_at, mttr_minutes, created_at)
incident_events (id, incident_id, type, source, raw_json, timestamp, created_at)
incident_timeline (id, incident_id, entry_type, description, source, timestamp)

-- 分析
root_cause_analyses (id, incident_id, hypotheses_json, evidence_json, confidence, created_at)
runbooks (id, incident_id, steps_json, status, generated_at)

-- 日志
log_entries (id, incident_id, source, level, message, timestamp, metadata_json)

-- 服务
services (id, name, description, dependencies_json, owner_team, created_at)

-- 告警
alert_rules (id, name, metric, threshold, window_minutes, enabled, created_at)
alert_events (id, rule_id, incident_id, value, threshold, triggered_at)

-- 升级
escalation_policies (id, name, steps_json, created_at)

-- 复盘
postmortems (id, incident_id, summary, timeline_md, root_cause_md, impact_md, lessons_md, action_items_json, status, created_at)

-- 用户
users (id, email, password_hash, name, role, created_at)
oncall_schedules (id, user_id, rotation_json, timezone, created_at)
```

---

## 8. 通知格式化

### Slack / 飞书 消息模板

```
🚨 [SEV1] 订单服务 API 延迟飙升

📊 当前状态: P95 延迟 4200ms (基线 200ms)
⏱ 开始时间: 2026-05-14 14:32 UTC
🔗 详情: https://devpulse.local/incidents/inc_abc123

🤖 AI 初步分析: 数据库连接池耗尽，可能根因为 14:28 的 DB 主从切换

建议操作:
1. 立即: 扩容连接池 (runbook step 1)
2. 检查: DB 主从同步状态 (runbook step 2)
```

---

## 9. 非功能性指标

| 指标 | 目标 |
|------|------|
| Webhook 接收延迟 | < 100ms |
| 异常检测延迟 | < 30s (窗口聚合后) |
| 根因分析 (LLM) | < 30s |
| 事故列表加载 | < 500ms |
| 日志检索 (10K 行) | < 200ms |
| 前端 LCP | < 2s |

---

## 10. 安全设计

- Webhook URL: 每源独立 secret token，HMAC 签名验证
- 日志数据: 支持脱敏规则 (自动替换 IP / email / phone / API Key)
- Collector Agent: 只读权限运行，日志读取 + HTTP POST 输出
- RBAC: Admin（全局配置）/ Operator（事故处理）/ Viewer（只读）

---

## 11. 测试策略

- **Webhook**: 各源 (PagerDuty/Prometheus/Grafana) 的 payload 解析正确性
- **异常检测**: 注入已知异常序列，验证触发准确率与误报率
- **根因分析**: mock LLM 响应，验证 hypotheses 解析 + timeline 构建
- **Runbook**: 验证分步格式与历史事故相似度检索
- **Postmortem**: 验证报告结构完整性
- **E2E**: Playwright — Webhook → Incident 创建 → 分析 → Runbook → 复盘

---

## 12. 项目结构

```
devpulse-ai/
├── backend/
│   ├── app/
│   │   ├── api/                # FastAPI 路由
│   │   ├── services/           # Incident / Anomaly / RCA / Runbook / Postmortem / Alert
│   │   ├── models/             # SQLAlchemy 模型
│   │   ├── schemas/            # Pydantic schema
│   │   ├── integrations/       # PagerDuty / Prometheus / Grafana / Slack / Feishu
│   │   ├── workers/            # Celery 任务
│   │   └── core/               # 配置、安全
│   ├── collector/              # 轻量 Collector Agent
│   │   ├── main.py
│   │   └── config.yaml
│   ├── tests/
│   └── requirements.txt
├── web/                        # Next.js 前端
│   ├── app/
│   └── components/
└── package.json
```
