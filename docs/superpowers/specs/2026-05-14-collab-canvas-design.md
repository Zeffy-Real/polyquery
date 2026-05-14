# CollabCanvas — 实时协作智能白板 · 设计文档

> 状态: draft  
> 创建: 2026-05-14

---

## 1. 产品定义

CollabCanvas 是一个类 Miro/Figma 的实时协作智能白板。支持多种图形元素、自由画笔、WebSocket 实时同步、AI 驱动的图表生成与布局优化。用户可自由创作或使用模板快速搭建流程图、思维导图、UML 图等。

**核心能力：**
- 富画布引擎 (图形/便签/连线/自由画笔/图片/表格)
- WebSocket 实时多人协作 + Presence 指示
- AI 文本 → 图表生成
- AI 自动布局优化与智能补全
- 模板市场 + 自定义模板
- 导出 (PNG / SVG / PDF)

---

## 2. 技术栈

| 层 | 选型 |
|---|------|
| 前端框架 | Next.js 14 + TypeScript + TailwindCSS |
| 画布引擎 | Fabric.js 6 |
| 实时同步 | Socket.IO (WebSocket) |
| 后端 | Hono (Bun) |
| 数据库 | SQLite (better-sqlite3) |
| AI | OpenAI / Anthropic API |
| 状态管理 | Zustand |
| 富文本 | TipTap (便签编辑) |

---

## 3. 系统架构

```
Browser A ──┐                    ┌── Browser B
            │  WebSocket (Socket.IO)  │
            ▼                    ▼
     ┌──────────────────────────────────┐
     │        Sync Server (Hono)         │
     │  ├─ Room Manager                  │
     │  ├─ Operation Broadcast           │
     │  ├─ Presence Tracker              │
     │  └─ Persistence Layer (SQLite)    │
     └──────────────────────────────────┘
            │                    │
            ▼                    ▼
     ┌──────────────────────────────────┐
     │        AI Service                  │
     │  ├─ Text to Diagram               │
     │  ├─ Layout Optimizer              │
     │  └─ Smart Suggest                 │
     └──────────────────────────────────┘
```

### 协作流程

```
用户 A 拖拽矩形 → Fabric.js 触发 object:modified
  → 序列化为 Operation { type, payload, userId, timestamp }
  → Socket.IO emit → Server
  → Server broadcast 给房间内其他用户
  → 其他客户端接收 → 本地应用 Operation
  → 画布更新
```

### API 端点

| Method | Path | 描述 |
|--------|------|------|
| CRUD | /api/boards | 白板 CRUD |
| GET | /api/boards/:id/state | 获取白板全量状态 (初次加载) |
| WS | /ws/board/:id | 实时操作同步 |
| POST | /api/ai/generate | AI 图表生成 |
| POST | /api/ai/optimize | AI 布局优化 |
| POST | /api/ai/suggest | AI 主动建议 |
| GET | /api/templates | 模板列表 |
| POST | /api/templates | 保存自定义模板 |
| POST | /api/boards/:id/export | 导出画布 (PNG/SVG/PDF) |

---

## 4. 画布引擎

### 4.1 元素类型

| 类型 | 描述 | 属性 |
|------|------|------|
| Shape (Rectangle) | 矩形 | x, y, w, h, fill, stroke, rx (圆角) |
| Shape (Circle) | 圆形/椭圆 | x, y, rx, ry, fill, stroke |
| Shape (Diamond) | 菱形 (流程图决策节点) | x, y, w, h, fill, stroke |
| Shape (Triangle) | 三角形 | x, y, w, h, fill, stroke |
| Line | 连接线 (贝塞尔/折线/直线) | points[], strokeWidth, arrowStart, arrowEnd |
| StickyNote | 便签 | x, y, w, h, color, content (Markdown/RichText) |
| TextBox | 独立文本框 | x, y, w, font, fontSize, content |
| Image | 嵌入图片 | x, y, w, h, src, opacity |
| Table | 表格 | x, y, rows, cols, cells[][] |
| Freehand | 自由画笔路径 | points[], stroke, strokeWidth |
| Group | 元素组合 | children[], 整体 transform |

### 4.2 画布操作

- **选择**: 单选/框选/Shift 多选
- **变换**: 移动/缩放/旋转 (控制手柄)
- **对齐**: 智能辅助线吸附 (6px 阈值)
- **图层**: 置顶/置底/上移一层/下移一层
- **撤销/重做**: 本地 100 步 + 协同操作不入栈
- **快捷键**: Ctrl+Z/Ctrl+C/Ctrl+V/Delete/Ctrl+A/Ctrl+D
- **无限画布**: 缩放 (10%-500%) + 平移 (空格拖拽)

### 4.3 连线智能路由

```
用户拖拽连线端点
  → A* 算法计算避障路径 (避开其他元素)
  → 默认折线，建议贝塞尔平滑
  → 端点吸附到形状边缘中点
```

---

## 5. 实时同步

### 5.1 操作模型

```typescript
interface Operation {
  id: string;           // nanoid
  type: string;         // "object:added" | "object:modified" | "object:removed"
  payload: {
    objectId: string;
    data?: Partial<CanvasObject>;  // 增量数据
  };
  userId: string;
  timestamp: number;
}
```

### 5.2 同步策略

- **初始加载**: GET /api/boards/:id/state → 全量 JSON
- **增量同步**: WebSocket 操作广播，last-write-wins
- **冲突处理**: 后到达的操作覆盖（LWW），小团队足够
- **离线缓冲**: 断线期间操作入队列，重连后回放
- **心跳**: 15s ping/pong，超时 45s 标记离线

### 5.3 Presence

每个在线用户在画布上显示：
- **光标位置** (实时跟随)
- **选中对象边框** (其他用户选择的元素用对应颜色高亮)
- **视口指示器** (右上角显示其他用户的视口位置)

### 5.4 房间管理

```sql
board_rooms (board_id, active_users[], created_at)
-- 内存中维护，定期持久化到 SQLite
```

---

## 6. AI Copilot

### 6.1 文本 → 图表生成

```
用户输入 Natural Language:
"用户注册流程: 用户填写表单 → 系统验证邮箱 → 验证通过则创建账户并发欢迎邮件,
 验证失败则提示错误"

→ LLM 解析为结构化图表描述:
{
  type: "flowchart",
  nodes: [
    { id: "1", type: "rounded_rect", label: "用户填写表单", pos: {x:0,y:0} },
    { id: "2", type: "diamond", label: "邮箱验证", pos: {x:0,y:100} },
    { id: "3", type: "rect", label: "创建账户", pos: {x:-120,y:200} },
    { id: "4", type: "rect", label: "发欢迎邮件", pos: {x:120,y:200} },
    { id: "5", type: "rect", label: "提示错误", pos: {x:0,y:300} }
  ],
  edges: [
    { from: "1", to: "2" },
    { from: "2", to: "3", label: "通过" },
    { from: "2", to: "5", label: "失败" },
    { from: "3", to: "4" }
  ]
}

→ 画布渲染 (自动布局 + 连线)
```

**支持图表类型:**
- 流程图 (Flowchart)
- 时序图 (Sequence Diagram) → 转为 UML 风格渲染
- ER 图 (Entity-Relation Diagram)
- 类图 (UML Class Diagram)
- 思维导图 (Mind Map) → 树形分支布局
- 架构图 (Architecture Diagram) → 框 + 箭头

### 6.2 智能布局优化

```
用户选中混乱区域 → 点击 "AI 优化布局"
  → 提取选中元素的关系图
  → LLM 计算最优布局:
      - 力导向算法 (force-directed) 减少交叉
      - 层级布局 (layered) 适合流程图
      - 环形布局 (circular) 适合关系图
  → 平滑动画过渡到新位置
```

### 6.3 智能补全

用户画出不完整的流程图 → AI 检测缺失：
- 没有错误处理分支的决策节点 → 建议添加
- 缺少"结束"节点 → 自动补齐
- 未完成的连线 → 自动连接最近节点

### 6.4 AI 侧边栏交互

```
┌──────────────────────────────────┐
│  💬 AI Copilot                    │
│  ──────────────────────────────── │
│  > 帮我画一个OAuth 2.0流程图      │
│                                    │
│  🤖 Sure, 已生成在画布中心.        │
│                                    │
│  > 加上 PKCE 扩展                 │
│  🤖 已在授权码流程后添加PKCE步骤   │
│                                    │
│  > 把整体颜色调为蓝色系            │
│  🤖 Done.                         │
└──────────────────────────────────┘
```

---

## 7. 模板系统

### 7.1 模板类型

| 类别 | 模板 |
|------|------|
| 流程图 | 用户注册流程、订单处理流程、Bug 生命周期、审批流转 |
| 思维导图 | 产品规划、会议纪要、读书笔记、头脑风暴 |
| UML | 类图、时序图、ER 图、用例图 |
| 通用 | 组织架构图、SWOT 分析、用户旅程图、看板 |
| 架构 | 微服务架构、数据管道、部署拓扑图 |

### 7.2 模板市场

- 用户可发布自定义模板到公共市场
- 模板数据: 名称、描述、类别、缩略图、下载次数、评分
- 一键从模板创建新白板

---

## 8. 导出

- **PNG**: Fabric.js toDataURL → 下载 (含当前视口或全部内容)
- **SVG**: Fabric.js toSVG → 矢量格式
- **PDF**: jsPDF → 分页导出 (长画布自动分页)
- **JSON**: 画布完整 JSON，可重新导入

---

## 9. 前端页面结构

```
/                             → Landing Page
/boards                       → 我的白板列表
/boards/[id]                  → 白板编辑器 (主页面)
├─ 顶部工具栏 (绘图工具 / 撤销重做 / 缩放 / AI)
├─ 左侧: 元素面板 + 模板面板
├─ 中心: 无限画布
├─ 右侧: AI Copilot 面板
└─ 底部: 协作状态栏 (在线头像 / 分享按钮)
/templates                    → 模板市场
/templates/[id]               → 模板预览
```

---

## 10. 白板编辑器布局

```
┌──────────────────────────────────────────────────────┐
│ [Logo] [Toolbar: Select|Shape|Line|Text|Brush|...]   │
│ [Undo|Redo] [Zoom: 100% ▼] [Share] [Export ▼]  [•••]│
├────┬──────────────────────────────────┬────────────────┤
│    │                                  │  AI Copilot    │
│ 元 │         Infinite Canvas          │  ──────────    │
│ 素 │                                  │  聊天窗口      │
│ 面 │      ██████████                  │                │
│ 板 │      █  Login  █                 │  输入框        │
│    │      ██████████                  │                │
│    │          │                       │  Suggestions:  │
│ 模 │     ┌────┴────┐                  │  • 优化布局    │
│ 板 │  ┌──┴──┐   ┌──┴──┐              │  • 添加异常处理│
│ 面 │  │Valid│   │Fail │              │  • 美化配色    │
│ 板 │  └─────┘   └─────┘              │                │
│    │                                  │                │
├────┴──────────────────────────────────┴────────────────┤
│ 👤👤👤 3 online  │  Shared  │  Last saved 2 min ago    │
└──────────────────────────────────────────────────────┘
```

---

## 11. 数据表设计

```sql
users (id, email, password_hash, name, avatar, created_at)

boards (id, title, description, thumbnail, is_template, is_public, owner_id, created_at, updated_at)
board_state (board_id, canvas_json, version, updated_at)

board_collaborators (board_id, user_id, permission)  -- read | write | admin

templates (id, name, description, category, thumbnail, canvas_json, author_id, downloads, rating, is_official, created_at)

operations_log (id, board_id, operation_json, user_id, created_at)
```

---

## 12. 安全设计

- 白板访问: owner + collaborator 权限检查
- 模板市场: 公开模板仅读取权限
- WebSocket: 连接时验证 JWT token
- 操作日志: append-only，防止篡改
- 画布状态: 每 30s 自动保存快照

---

## 13. 非功能性指标

| 指标 | 目标 |
|------|------|
| WebSocket 延迟 (同区域) | < 50ms |
| 画布渲染 (500 元素) | < 2s 首帧 |
| AI 图表生成 | < 10s |
| 布局优化 | < 5s |
| 并发协作 | 20 人/房间 |
| 导出 (100 元素 → PNG) | < 5s |
| 前端 LCP | < 2s |

---

## 14. 测试策略

- **画布引擎**: 元素 CRUD 操作、序列化/反序列化往返
- **实时同步**: WebSocket mock，验证操作广播与接收
- **冲突处理**: 同时编辑同一元素，验证 LWW 一致性
- **AI 生成**: mock LLM 响应，验证 JSON → Fabric 渲染
- **模板**: 模板创建 → 应用到新白板 → 验证还原度
- **E2E**: Playwright — 两人同时编辑白板的完整协同场景

---

## 15. 项目结构

```
collab-canvas/
├── server/                    # Hono + Socket.IO 后端
│   ├── src/
│   │   ├── routes/            # REST API
│   │   ├── ws/                # WebSocket 房间管理
│   │   ├── ai/                # AI 服务 (文本→图表/布局/建议)
│   │   ├── db/                # SQLite schema & queries
│   │   └── index.ts
│   └── tests/
├── web/                       # Next.js 前端
│   ├── app/                   # App Router 页面
│   ├── components/
│   │   ├── canvas/            # Fabric.js 封装
│   │   ├── toolbar/           # 工具栏
│   │   ├── ai-panel/          # AI Copilot 面板
│   │   ├── templates/         # 模板浏览器
│   │   └── collaboration/     # Presence 指示器
│   └── lib/
│       ├── canvas-engine.ts   # Fabric.js 初始化 & 操作
│       └── sync-client.ts     # Socket.IO 客户端封装
├── shared/
│   └── types.ts
└── package.json
```
