# DocuMind — 智能文档合规审查平台 · 设计文档

> 状态: draft  
> 创建: 2026-05-14

---

## 1. 产品定义

DocuMind 是一个面向法律/金融/医疗场景的智能文档审查平台。上传文档 → 自动解析 → 规则引擎 + AI 混合审查 → 风险标注 → 人工复核 → 合规报告生成。支持多源文档接入、自定义审查规则集、语义级条款差异对比。

**核心能力：**
- 多格式文档解析 (PDF/Word/Markdown/图片 OCR)
- 混合审查引擎 (确定性规则 + LLM 语义分析)
- 人工复核工作流 (确认/驳回/批注/审计追溯)
- 语义级版本对比 (条款粒度差异 + 变更影响评估)
- 第三方连接器 (Google Drive / SharePoint / 飞书)

---

## 2. 技术栈

| 层 | 选型 |
|---|------|
| 后端框架 | Python FastAPI |
| 文档解析 | PyMuPDF (PDF) + python-docx (Word) + Tesseract (OCR) + markdown-it |
| AI 服务 | OpenAI / Anthropic API (LLM 分段审查) |
| 前端 | Next.js 14 + TypeScript + TailwindCSS |
| 数据库 | SQLite (SQLAlchemy ORM) |
| 文件存储 | 本地文件系统 (docs/ 目录) |
| 异步任务 | Celery + Redis (文档解析、批量审查) |
| 状态管理 | Zustand |
| 富文本展示 | TipTap / React Markdown |
| 图表 | Recharts |

---

## 3. 系统架构

```
Client Layer
  ├─ Review Workspace (审查工作台)
  ├─ Compliance Dashboard (合规看板)
  ├─ Ruleset Config (规则配置)
  ├─ Connector Management (数据源管理)
  └─ Report Viewer (报告查看)

API Layer (FastAPI)
  ├─ Auth & RBAC
  ├─ Document Service      → 上传、解析、存储
  ├─ Review Service        → 审查任务编排
  ├─ Rule Engine           → 确定性规则检查
  ├─ AI Review Service     → LLM 分段语义审查
  ├─ Diff Service          → 语义版本对比
  ├─ Report Service        → 报告生成 (PDF/HTML/MD)
  ├─ Connector Service     → 第三方文档源接入
  └─ Audit Service         → 操作审计日志

Worker Layer (Celery)
  ├─ Document Parser       → 异步解析大文档
  ├─ AI Review Worker      → 并行分段 LLM 审查
  └─ Report Generator      → 异步报告渲染

Data Layer
  ├─ SQLite                → 业务数据
  └─ File System           → 原始文档 + 生成报告
```

---

## 4. 文档解析管道

```
文件上传
  → 格式识别 (MIME sniff + magic bytes)
  → 病毒扫描 (ClamAV, 可选)
  → 文本提取:
      PDF   → PyMuPDF 提取文本 + 结构 (标题/段落/表格)
      Word  → python-docx 提取文本 + 样式信息
      MD    → markdown-it 解析 AST
      Image → Tesseract OCR → 文本
  → 结构归一化: 统一为 { sections: [{ title, content, page }] }
  → 存储: 原始文件 + 解析结果 JSON
```

### 第三方连接器

| 连接器 | 方式 | 说明 |
|--------|------|------|
| Google Drive | OAuth 2.0 | 选择文件导入 |
| SharePoint | OAuth 2.0 + Graph API | 选择文件导入 |
| 飞书文档 | OAuth 2.0 + 飞书开放 API | 选择文档导入 |
| URL | HTTP GET | 直接抓取网页/在线文档 |
| API | REST | 程序化批量提交 |

---

## 5. 混合审查引擎

### 5.1 确定性规则引擎

基于正则 + 关键词 + 结构化检查，不消耗 LLM token：

| 规则类别 | 示例 |
|----------|------|
| 日期格式 | 检测不规范的日期格式 (YYYY/MM/DD vs YYYY年MM月DD日) |
| 金额一致性 | 大小写金额是否一致 (壹万元整 vs 10000) |
| 必要条款存在 | 保密条款、违约责任、争议解决等是否缺失 |
| 编号连续性 | 条款编号是否连续、跳号 |
| 签名/印章 | 签名区域是否存在 (PDF 结构检查) |
| 金额单位 | 检测金额单位混用 (万元 + 元 并存) |

规则使用 JSON DSL 定义，可热插拔：

```json
{
  "id": "amount_consistency",
  "name": "金额大小写一致性",
  "severity": "critical",
  "pattern": "人民币\\s*(壹|贰|叁|肆|伍|陆|柒|捌|玖|拾|佰|仟|万|亿|零|元|角|分|整)+",
  "check": "compare_with_numeric",
  "description_template": "第{page}页: 大写金额与数字金额不一致"
}
```

### 5.2 AI 语义审查

确定性规则通过后，文档分段并行调 LLM 做语义级审查：

```
文档 → 按章程/条款/段落分片 (每片 ≤ 4000 chars, 带 overlap 200 chars)
     → N 个分片并行调用 LLM (max concurrency: 5)
     → 每个分片独立审查:
         {
           "rules": [<应用审查规则集>],
           "content": "<分片文本>",
           "context": "<前后各 200 chars 上下文>"
         }
     → 返回: { risks: [{ type, severity, location, description, suggestion, excerpt }] }
     → 聚合去重 (相邻分片可能产生重复风险)
```

### 5.3 风险等级

| 等级 | 颜色 | 含义 | 示例 |
|------|------|------|------|
| Critical | 红 | 法律/合规红线 | 缺失必备条款、金额不一致 |
| High | 橙 | 重大风险 | 表述歧义可能导致争议 |
| Medium | 黄 | 建议修改 | 表述不够明确、格式不标准 |
| Low | 蓝 | 优化建议 | 措辞可优化、风格建议 |

---

## 6. 人工复核工作流

```
AI 初审完成 → 风险项列表
            → 复核人逐条处理:
                ├─ 确认 (Accept)     → 风险入最终报告
                ├─ 驳回 (Dismiss)    → 带驳回理由
                ├─ 补充 (Add Note)   → 添加批注，不改状态
                └─ 修改 (Override)   → 手动调整风险描述/等级
            → 全部复核完成
            → 生成最终审查报告
```

### 审计追溯

每次操作记录: 操作人、时间、动作、新旧值、备注。

- 审查历史时间线: 谁在何时对哪个风险做了什么
- 报告版本: 每次生成报告自动存档，支持历史报告对比

---

## 7. 语义级文档对比 (DocuDiff)

### 7.1 差异检测

```
文档 A (旧版) + 文档 B (新版)
  → 文本对齐 (diff_match_patch 行级)
  → 变更段落提取
  → 每条变更送 LLM 分类:
      - "substantive"   → 实质条款变更 (权利义务变化)
      - "wording"       → 措辞优化 (意思不变)
      - "formatting"    → 格式调整 (排版/标点)
  → 条款级归属: 每条变更关联到具体条款编号
```

### 7.2 变更影响评估

当变更标记为 "substantive" 时，LLM 进一步分析：
- 影响范围: 仅本条款 / 关联条款 / 整份合同
- 风险方向: 对甲方有利 / 对乙方有利 / 中性
- 摘要: 一句话说明变更的实际含义

### 7.3 对比视图

- 左右分栏: 旧版 | 新版
- 差异高亮: 绿色(新增) / 红色(删除) / 黄色(修改)
- 侧边栏: 变更清单，按严重程度排序
- 点击跳转: 点变更条目 → 自动滚动到文档对应位置

---

## 8. 审查报告

### 8.1 报告结构

```
1. 文档信息 (名称、类型、页数、审查时间)
2. 总览摘要 (总风险数、各等级分布)
3. 风险明细 (按等级分组，每组内按出现顺序)
   每条: 位置引用 + 原文摘录 + 问题描述 + 建议修改 + 等级 + 复核状态
4. 合规评分 (0-100, 基于加权风险数)
5. 附录: 使用的审查规则集清单
```

### 8.2 导出格式

- **PDF**: 正式提交用，排版精美，含封面和目录
- **HTML**: 在线预览，支持折叠/展开和高亮跳转
- **Markdown**: 开发者友好，方便集成到 CI/CD / GitHub

---

## 9. 前端页面结构

```
/dashboard                    → 文档总览 & 审查统计
/documents                    → 文档列表
/documents/upload             → 上传/导入文档
/documents/[id]               → 文档详情 (预览 + 元数据)
/review/[id]                  → 审查工作台 (核心页面)
                              ├─ 左侧: 文档查看器 (PDF/MD 渲染)
                              ├─ 右侧: 风险列表面板
                              └─ 底部: 复核操作栏
/review/[id]/report           → 审查报告
/diff/[docA]/[docB]           → 文档对比视图
/rulesets                     → 审查规则集管理
/rulesets/[id]                → 规则集编辑 (规则 CRUD + 排序)
/connectors                   → 第三方连接器管理
/settings                     → 空间设置 (成员、通知)
```

---

## 10. 数据表设计

```sql
-- 文档
documents (id, title, format, page_count, file_path, parsed_json, source, source_ref, status, uploaded_by, created_at)

-- 审查
reviews (id, document_id, ruleset_id, status, risk_summary, compliance_score, created_by, created_at, completed_at)
review_risks (id, review_id, rule_id, type, severity, location, excerpt, description, suggestion, review_status, reviewed_by, reviewed_at, reviewer_note)
review_audit_log (id, review_id, action, old_value, new_value, operator, created_at)

-- 规则
rulesets (id, name, description, rules_json, is_default, created_by, created_at)
ruleset_versions (id, ruleset_id, version, rules_json, created_at)

-- 对比
document_diffs (id, doc_a_id, doc_b_id, changes_json, summary, created_by, created_at)

-- 连接器
connectors (id, provider, access_token_encrypted, refresh_token_encrypted, expires_at, is_active, created_by, created_at)

-- 用户
users (id, email, password_hash, name, role, created_at)
```

---

## 11. 安全设计

- 文件上传: 类型白名单 (PDF/Word/MD/图片)，大小限制 50MB
- OCR 图片: 处理完成后立即删除临时图片
- OAuth Token: AES-256 加密存储
- 审计日志: append-only，不可删除
- 输入校验: 文件名、规则 JSON、报告参数全量校验

---

## 12. 非功能性指标

| 指标 | 目标 |
|------|------|
| 文档解析 (50 页 PDF) | < 15s |
| AI 审查 (50 页, 5 并发) | < 60s |
| 报告生成 | < 10s |
| 语义 Diff (2 份 20 页合同) | < 30s |
| 前端 LCP | < 2s |
| OCR 准确率 | ≥ 95% (中文) |

---

## 13. 测试策略

- **文档解析**: 各格式样本文件测试，断言提取文本完整性
- **规则引擎**: 每条规则独立测试用例，覆盖命中/未命中
- **AI 审查**: mock LLM 响应，验证分片/聚合/去重逻辑
- **复核工作流**: 状态机测试，覆盖所有转换路径
- **语义 Diff**: 准备已知差异的文档对，验证分类准确率
- **E2E**: Playwright — 上传→审查→复核→报告 完整流程

---

## 14. 项目结构

```
documind/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI 路由
│   │   ├── services/       # 业务逻辑 (doc_parser, rule_engine, ai_review, diff, report)
│   │   ├── models/         # SQLAlchemy 模型
│   │   ├── schemas/        # Pydantic 请求/响应 schema
│   │   ├── workers/        # Celery 任务
│   │   └── core/           # 配置、安全、依赖
│   ├── tests/
│   └── requirements.txt
├── web/                    # Next.js 前端
│   ├── app/                # App Router 页面
│   └── components/         # React 组件
└── package.json
```
