# ServMind — 智能工单与客服服务平台 · 设计文档

> 状态: draft  
> 创建: 2026-05-14

---

## 1. 产品定义

ServMind 是一个 AI 驱动的企业客服服务平台。多渠道工单聚合（Web 表单 + 邮件 + API + 实时聊天），意图自动识别与分类，知识库 RAG 自助问答，智能坐席路由，SLA 追踪，满意度分析。双端架构：Agent Console（坐席管理后台）+ Customer Portal（客户自助门户）。

**核心能力：**
- 多渠道工单 (Web 表单 / 邮件 / API / 实时聊天)
- 意图识别 + 自动分类 + 相似工单去重
- 知识库 RAG 自助问答
- 实时在线聊天 (AI Bot 优先 → 转人工)
- 智能路由分配 (负载均衡 + 技能匹配)
- SLA 时效追踪 + 满意度分析

---

## 2. 技术栈

| 层 | 选型 |
|---|------|
| 后端 | Hono (Bun) |
| 实时 | Socket.IO |
| 前端 | Next.js 14 + TypeScript + TailwindCSS |
| 数据库 | SQLite (better-sqlite3) |
| 客户端存储 | LocalStorage (客户侧偏好、草稿、最近查看) |
| AI | OpenAI / Anthropic API |
| Embedding | text-embedding-3-small |
| 知识库向量 | 内存 HNSW |
| 邮件 | nodemailer (IMAP 监听 + SMTP 发送) |
| 状态管理 | Zustand |
| 图表 | Recharts |

---

## 3. 系统架构

```
┌────────────────────────────────────────────────────────────┐
│                     Channel Layer                           │
│                                                            │
│  Customer Portal              Email Gateway               │
│  ┌──────────────┐            ┌──────────────┐            │
│  │ Web表单提交   │            │ IMAP 监听收件 │            │
│  │ 知识库浏览    │            │ 自动创建工单  │            │
│  │ 工单状态查询  │            │ 邮件回复同步  │            │
│  │ 实时聊天      │            └──────────────┘            │
│  └──────────────┘                                         │
│         │              ┌──────────────┐                   │
│         │              │  API         │                   │
│         │              │  程序化提交   │                   │
│         │              └──────────────┘                   │
│         ▼                     ▼          ▼                │
│  ┌──────────────────────────────────────────────────────┐ │
│  │              Ticket Ingestion Service                 │ │
│  │  标准化 → 去重检查 → 意图识别 → 分类 → 路由        │ │
│  └──────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────┘
                           │
┌────────────────────────────────────────────────────────────┐
│                   Intelligence Layer                        │
│                                                            │
│  Intent Classifier          KB RAG Engine                 │
│  ┌──────────────────┐      ┌──────────────────────┐      │
│  │ LLM 意图识别 +   │      │ Embedding 语义检索    │      │
│  │ 置信度打分       │      │ + LLM 答案生成       │      │
│  │ → 分类 + 标签    │      │ + 引用来源标注       │      │
│  └──────────────────┘      └──────────────────────┘      │
│                                                            │
│  Duplicate Detector        Smart Router                   │
│  ┌──────────────────┐      ┌──────────────────────┐      │
│  │ 新工单 Embedding  │      │ 考虑:                │      │
│  │ → 相似度 > 0.85  │      │ ─ 坐席当前负载       │      │
│  │ → 关联已有工单    │      │ ─ 技能标签匹配       │      │
│  │ → 通知客户 + 坐席 │      │ ─ 历史处理类别       │      │
│  └──────────────────┘      │ → 自动分配最优坐席    │      │
│                            └──────────────────────┘      │
│                                                            │
│  SLA Tracker                Sentiment Analyzer            │
│  ┌──────────────────┐      ┌──────────────────────┐      │
│  │ 按优先级计算到期  │      │ 客户消息情绪分析     │      │
│  │ 30min/2h/24h      │      │ 工单解决后满意度     │      │
│  │ 到期前 15min 提醒 │      │ 坐席评分汇总         │      │
│  │ 超时自动升级      │      │ 趋势分析 + 预警      │      │
│  └──────────────────┘      └──────────────────────┘      │
└────────────────────────────────────────────────────────────┘
```

### API 端点

| Method | Path | 描述 |
|--------|------|------|
| POST | /api/tickets | 创建工单 |
| GET | /api/tickets | 工单列表 (分页/过滤/排序) |
| GET | /api/tickets/:id | 工单详情 + 对话历史 |
| PATCH | /api/tickets/:id | 更新工单 (状态/优先级/坐席) |
| POST | /api/tickets/:id/reply | 坐席回复 |
| POST | /api/tickets/:id/satisfaction | 客户满意度评价 |
| POST | /api/chat/start | 开始实时聊天 (创建会话) |
| WS | /ws/chat/:session_id | 实时聊天 WebSocket |
| POST | /api/kb/search | 知识库语义检索 |
| CRUD | /api/kb/articles | 知识库文章管理 |
| POST | /api/kb/articles/import | 批量导入 (Markdown/CSV) |
| GET | /api/agents | 坐席列表 |
| GET | /api/agents/:id/stats | 坐席绩效统计 |
| GET | /api/analytics/overview | 工单统计总览 |
| GET | /api/analytics/sla | SLA 达标率分析 |
| GET | /api/analytics/satisfaction | 满意度趋势分析 |
| GET | /api/analytics/categories | 工单分类分布 |
| POST | /api/email/webhook | 邮件网关 Webhook |
| GET | /api/settings | 系统设置 |

---

## 4. 工单生命周期

```
                 ┌──────────┐
                 │   New    │ ← 多渠道创建
                 └────┬─────┘
                      ▼
                 ┌──────────┐
                 │Classified│ ← 意图识别 + 自动分类
                 └────┬─────┘
                      ▼
                 ┌──────────┐
                 │ Assigned │ ← 智能路由分配
                 └────┬─────┘
                      ▼
                 ┌──────────┐
                 │In Progress│ ← 坐席处理中
                 └────┬─────┘
            ┌─────────┼────────┐
            ▼         ▼        ▼
      ┌────────┐ ┌────────┐ ┌──────────┐
      │Pending │ │Escalated│ │Waiting   │
      │等待客户│ │已升级   │ │等待第三方│
      └────┬───┘ └────┬───┘ └────┬─────┘
            │         │          │
            └─────────┼──────────┘
                      ▼
                 ┌──────────┐
                 │ Resolved │
                 └────┬─────┘
                      ▼
                 ┌──────────┐
                 │  Closed  │ ← 客户确认 + 满意度评价
                 └──────────┘
```

---

## 5. 智能功能详解

### 5.1 意图识别与自动分类

```
工单内容 (标题 + 描述)
  → Embedding + LLM 分类:
      预定义类别 (可配置):
      ├─ 账户问题 (登录/注册/密码)
      ├─ 支付/账单
      ├─ 技术故障
      ├─ 功能咨询
      ├─ 投诉/退款
      ├─ 数据请求
      └─ 其他
  → 置信度 < 0.7 → 标记为 "待人工分类"
  → 置信度 ≥ 0.7 → 自动分类 + 标签提取
```

### 5.2 知识库 RAG

```
客户问题 → Embedding → HNSW 检索 Top-3 文章
  → 相似度 ≥ 0.85: 直接返回文章内容
  → 相似度 0.70-0.85: RAG 生成答案 (引用文章)
  → 相似度 < 0.70: 建议 "创建工单咨询"
```

### 5.3 相似工单去重

```
新工单创建 → Embedding (标题+描述)
  → HNSW 检索已有工单 (状态: New/InProgress)
  → 相似度 ≥ 0.85:
      自动关联 → 通知客户 "已有类似工单处理中"
              → 通知坐席 "新工单可能重复"
  → 坐席可手动合并工单
```

### 5.4 智能路由

```
评分 = 负载权重(40%) + 技能匹配(40%) + 历史效率(20%)

负载权重: 1 - (agent_current_tickets / agent_max_capacity)
技能匹配: agent_skills ∩ ticket_categories 的 Jaccard 相似度
历史效率: (agent_avg_resolution_time / team_avg_resolution_time) 归一化

选最高分坐席 → 分配
```

---

## 6. SLA 管理

### 6.1 时效定义

| 优先级 | 首次响应 | 解决时间 |
|--------|----------|----------|
| Urgent | 30 min | 4 hours |
| High | 1 hour | 8 hours |
| Medium | 4 hours | 24 hours |
| Low | 8 hours | 72 hours |

### 6.2 SLA 追踪

- 在每个时间窗口到期前 15 分钟提醒坐席
- 超时自动标记 → 发送升级通知给 Team Lead
- SLA 仪表盘: 实时达标率 / 历史趋势 / 按坐席拆解

---

## 7. 实时聊天

### 7.1 聊天流程

```
客户打开聊天窗口
  → AI Bot 欢迎语 + 询问问题
  → 客户描述问题
  → AI Bot 尝试知识库 RAG 解答
     ├─ 找到答案 → 回答 → 问 "是否解决?" → 是 → 结束
     └─ 未找到 / 客户要求人工 → 创建工单 → 转接人工坐席
  → 坐席接管 → 实时聊天
  → 解决后 → 满意度评价弹窗
```

### 7.2 聊天转接

```
转人工时:
  1. 自动创建工单 (含聊天历史摘要)
  2. 智能路由选择坐席
  3. 坐席收到通知 → 点击接入
  4. WebSocket 切换: AI Bot 离线 → 坐席上线
  5. 坐席可查看历史消息 + 工单上下文
```

---

## 8. 前端页面结构

### Customer Portal (客户门户)

```
/portal                        → 首页 (知识库搜索 + 常见问题)
/portal/tickets                → 我的工单
/portal/tickets/new            → 提交工单
/portal/tickets/[id]           → 工单详情
/portal/kb                     → 知识库
/portal/kb/[slug]              → 文章详情
/portal/chat                   → 实时聊天 (可嵌入浮窗)
```

### Agent Console (坐席后台)

```
/admin/dashboard               → 工单统计总览
/admin/tickets                 → 工单队列 (看板视图: 状态列)
/admin/tickets/[id]            → 工单处理 (聊天面板 + 知识库侧栏)
/admin/chat                    → 在线聊天管理 (等候队列)
/admin/kb                      → 知识库文章管理
/admin/kb/new                  → 新建/编辑文章
/admin/agents                  → 坐席管理 + 绩效
/admin/analytics               → 数据分析
/admin/settings                → 系统设置 (SLA/类别/渠道)
```

---

## 9. 数据表设计

```sql
-- 工单
tickets (id, subject, description, status, priority, category, source, customer_email, customer_name, assigned_agent_id, sla_deadline, first_response_at, resolved_at, closed_at, satisfaction_score, satisfaction_feedback, created_at)
ticket_replies (id, ticket_id, author_type, author_id, content, is_internal_note, created_at)
ticket_attachments (id, ticket_id, filename, mime_type, file_path, uploaded_by, created_at)

-- 聊天
chat_sessions (id, customer_id, status, agent_id, summary, ticket_id, started_at, ended_at)
chat_messages (id, session_id, sender_type, sender_id, content, created_at)

-- 知识库
kb_categories (id, name, slug, parent_id, sort_order)
kb_articles (id, title, slug, content, category_id, embedding_id, view_count, helpful_count, not_helpful_count, is_published, created_at, updated_at)

-- 坐席
agents (id, user_id, name, email, skills_json, max_capacity, is_online, current_tickets, avg_resolution_minutes, created_at)

-- 分析
satisfaction_surveys (id, ticket_id, score, feedback, created_at)
sla_logs (id, ticket_id, metric_type, target_at, actual_at, breached, created_at)

-- 设置
settings (key, value, updated_at)

-- 邮件
email_config (id, imap_host, imap_port, smtp_host, smtp_port, username, password_encrypted, polling_interval, enabled)

-- 意图
intent_categories (id, name, description, examples_json, sort_order, is_active)
```

---

## 10. 安全设计

- 客户门户: 通过邮箱 + 工单 ID 验证身份（无需注册登录）
- 坐席后台: JWT 认证 + RBAC (Admin / Agent / Viewer)
- 实时聊天: WebSocket 连接验证 JWT Token
- 邮件: IMAP/SMTP 密码 AES-256 加密存储
- 知识库: 已发布文章公开可读，草稿仅坐席可见
- 附件: 类型白名单，大小限制 20MB

---

## 11. 非功能性指标

| 指标 | 目标 |
|------|------|
| 工单创建响应 | < 200ms |
| 知识库检索 | < 100ms |
| 聊天消息延迟 | < 50ms |
| 意图识别 | < 2s |
| 相似工单检测 | < 500ms |
| 邮件轮询间隔 | 30s |
| 前端 LCP | < 2s |

---

## 12. 测试策略

- **工单生命周期**: 创建 → 分类 → 分配 → 处理 → 关闭 全流程
- **意图识别**: 标注测试集，验证 Top-1 准确率 ≥ 85%
- **知识库 RAG**: 检索 Recall@3 ≥ 90%，生成答案准确性
- **实时聊天**: WebSocket 连接/断线重连/消息顺序一致性
- **SLA**: 模拟超时场景，验证升级通知触发
- **去重**: 提交相似工单，验证关联与通知
- **E2E**: Playwright — 客户提交工单 → 坐席处理 → 满意度评价

---

## 13. 项目结构

```
servmind/
├── server/                      # Hono 后端
│   ├── src/
│   │   ├── routes/              # REST API
│   │   ├── ws/                  # WebSocket (聊天)
│   │   ├── services/            # Ticket / KB / Chat / Intent / SLA / Analytics
│   │   ├── email/               # IMAP 监听 + SMTP 发送
│   │   ├── db/                  # SQLite schema & queries
│   │   └── index.ts
│   └── tests/
├── web/                         # Next.js 前端
│   ├── app/
│   │   ├── portal/              # Customer Portal 页面
│   │   └── admin/               # Agent Console 页面
│   ├── components/
│   │   ├── chat/                # 聊天组件 (可嵌入浮窗)
│   │   ├── kb/                  # 知识库组件
│   │   └── tickets/             # 工单组件
│   └── lib/
│       ├── chat-client.ts       # Socket.IO 聊天客户端
│       └── localstore.ts        # LocalStorage 工具
├── shared/
│   └── types.ts
└── package.json
```
