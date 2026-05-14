"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function DeveloperHome() {
  const [models, setModels] = useState(0);
  const [providers, setProviders] = useState(0);

  useEffect(() => {
    api.get<any>("http://localhost:3001/v1/models")
      .then(d => {
        setModels(d.data?.length || 10);
        setProviders(new Set(d.data?.map((m: any) => m.provider)).size || 4);
      })
      .catch(() => { setModels(10); setProviders(4); });
  }, []);

  return (
    <>
      {/* Hero */}
      <div className="section-header">
        <h1>PolyQuery 开发者门户</h1>
        <p>一个 API 接入所有 AI 模型。智能路由、主动缓存、永不担心提供商中断。</p>
      </div>

      {/* Quickstart */}
      <div className="code-block mb-6">
        <span style={{color:"#6c7086"}}># 安装并调用 PolyQuery —— 一个端点，所有模型</span><br/>
        <span style={{color:"#cba6f7"}}>curl</span> <span style={{color:"#a6e3a1"}}>-X POST http://localhost:3001/v1/chat/completions</span> \<br/>
        &nbsp;&nbsp;<span style={{color:"#cba6f7"}}>-H</span> <span style={{color:"#a6e3a1"}}>"Authorization: Bearer 你的_API_密钥"</span> \<br/>
        &nbsp;&nbsp;<span style={{color:"#cba6f7"}}>-H</span> <span style={{color:"#a6e3a1"}}>"Content-Type: application/json"</span> \<br/>
        &nbsp;&nbsp;<span style={{color:"#cba6f7"}}>-d</span> <span style={{color:"#a6e3a1"}}>&apos;{"{"}"model": "mock/gpt-4o", "messages": [{"{"}"role": "user", "content": "你好"{"]"}]{"}"}&apos;</span>
      </div>

      <div style={{display:"flex", gap:12, marginBottom:40}}>
        <a href="/developer/playground" className="btn btn-primary btn-lg">试用 Playground</a>
        <a href="/developer/docs" className="btn btn-secondary btn-lg">查看 API 文档</a>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8" style={{gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))"}}>
        <div className="stat-card">
          <div className="stat-icon bg-brand-50"><span style={{fontSize:20}}>&#x25A3;</span></div>
          <div className="stat-label">可用模型</div>
          <div className="stat-value">{models}</div>
          <div className="stat-sub">覆盖所有提供商</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-green-50"><span style={{fontSize:20}}>&#x21C5;</span></div>
          <div className="stat-label">AI 提供商</div>
          <div className="stat-value">{providers}</div>
          <div className="stat-sub">OpenAI · Anthropic · Google · Mock</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-amber-50"><span style={{fontSize:20}}>&#x26A1;</span></div>
          <div className="stat-label">智能路由</div>
          <div className="stat-value">自动</div>
          <div className="stat-sub">每次请求选择最佳模型</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-red-50"><span style={{fontSize:20}}>&#x2194;</span></div>
          <div className="stat-label">故障转移</div>
          <div className="stat-value">3 级</div>
          <div className="stat-sub">自动切换备用模型</div>
        </div>
      </div>

      {/* Features */}
      <div className="grid grid-cols-3 gap-4">
        <div className="feature-card">
          <div className="feature-icon bg-brand-50"><span>&#x2B21;</span></div>
          <h3>多模型网关</h3>
          <p>通过统一的 API 端点访问 OpenAI、Anthropic、Google 及兼容提供商的所有模型。</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon bg-green-50"><span>&#x2606;</span></div>
          <h3>智能路由</h3>
          <p>根据任务类型、成本约束和实时提供商健康状态，自动选择最优模型。</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon bg-amber-50"><span>&#x2302;</span></div>
          <h3>预算管控</h3>
          <p>按项目设置月度支出上限，自动告警和熔断，杜绝意外账单。</p>
        </div>
      </div>
    </>
  );
}
