"use client";
import { useState } from "react";

const PROVIDERS: Record<string, { color: string; label: string; models: string[] }> = {
  mock:    { color: "#a78bfa", label: "Mock（演示）", models: ["mock/gpt-4o", "mock/claude-sonnet", "mock/gemini-pro"] },
  openai:  { color: "#10a37f", label: "OpenAI",       models: ["openai/gpt-4o", "openai/gpt-4o-mini", "openai/gpt-4.1", "openai/o1", "openai/o3-mini"] },
  anthropic:{ color: "#d4a574", label: "Anthropic",    models: ["anthropic/claude-opus-4-7", "anthropic/claude-sonnet-4-6", "anthropic/claude-haiku-4-5"] },
  google:  { color: "#4285f4", label: "Google",        models: ["google/gemini-2.5-pro", "google/gemini-2.5-flash"] },
};

const API_BASE = "http://localhost:3001";

export default function PlaygroundPage() {
  const [model, setModel] = useState("mock/gpt-4o");
  const [prompt, setPrompt] = useState("请用一段话解释什么是 API 网关。");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(512);
  const [apiKey, setApiKey] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<{ tokens: number; latency: number; model: string; cost: string } | null>(null);
  const [error, setError] = useState("");

  async function run() {
    setLoading(true);
    setError("");
    setResult("");
    const start = Date.now();
    try {
      const res = await fetch(`${API_BASE}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey || "poly_sk_demo"}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          temperature,
          max_tokens: maxTokens,
        }),
      });
      const data = await res.json();
      if (data.error) { setError(data.error.message || data.error); setResult(""); setStats(null); }
      else {
        setResult(data.choices?.[0]?.message?.content || JSON.stringify(data));
        const costEst = data.usage ? `¥${((data.usage.total_tokens / 1000) * 0.014).toFixed(4)}` : "¥0.0000";
        setStats({
          tokens: data.usage?.total_tokens || 0,
          latency: Date.now() - start,
          model: data.model || model,
          cost: costEst,
        });
      }
    } catch (e: any) {
      setError(e.message);
      setResult("");
      setStats(null);
    }
    setLoading(false);
  }

  return (
    <div>
      <div className="section-header">
        <h1>API Playground</h1>
        <p>在线测试模型和参数。Mock 模型无需真实 API 密钥即可体验完整流程。</p>
      </div>

      <div style={{display:"grid", gridTemplateColumns:"480px 1fr", gap:24}}>
        {/* 左侧面板 - 配置 */}
        <div style={{display:"flex", flexDirection:"column", gap:20}}>
          {/* API 密钥 */}
          <div>
            <label style={{fontSize:12, fontWeight:600, color:"var(--gray-500)", display:"block", marginBottom:6}}>API 密钥</label>
            <input
              type="text" value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="poly_sk_...（留空使用演示密钥）"
              style={{fontFamily:"monospace", fontSize:13}}
            />
          </div>

          {/* 模型选择 */}
          <div>
            <label style={{fontSize:12, fontWeight:600, color:"var(--gray-500)", display:"block", marginBottom:8}}>选择模型</label>
            <div style={{display:"flex", flexDirection:"column", gap:6, maxHeight:280, overflowY:"auto"}}>
              {Object.entries(PROVIDERS).map(([provider, info]) => (
                <div key={provider}>
                  <div style={{fontSize:11, fontWeight:600, color:"var(--gray-400)", padding:"4px 0", display:"flex", alignItems:"center", gap:6}}>
                    <span style={{width:8, height:8, borderRadius:"9999px", background:info.color, display:"inline-block"}} />
                    {info.label}
                  </div>
                  {info.models.map(m => (
                    <div
                      key={m}
                      className={`model-option ${model === m ? "selected" : ""}`}
                      onClick={() => setModel(m)}
                    >
                      <span className="provider-badge" style={{background:info.color}} />
                      <span style={{fontSize:13, fontFamily:"monospace", flex:1}}>{m}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* 参数 */}
          <div style={{display:"flex", gap:16}}>
            <div style={{flex:1}}>
              <label style={{fontSize:12, fontWeight:600, color:"var(--gray-500)", display:"block", marginBottom:4}}>温度</label>
              <input type="number" value={temperature} onChange={e => setTemperature(+e.target.value)} min={0} max={2} step={0.1} />
            </div>
            <div style={{flex:1}}>
              <label style={{fontSize:12, fontWeight:600, color:"var(--gray-500)", display:"block", marginBottom:4}}>最大 Token 数</label>
              <input type="number" value={maxTokens} onChange={e => setMaxTokens(+e.target.value)} min={1} max={4096} />
            </div>
          </div>

          {/* 提示词 */}
          <div>
            <label style={{fontSize:12, fontWeight:600, color:"var(--gray-500)", display:"block", marginBottom:6}}>提示词</label>
            <textarea
              value={prompt} onChange={e => setPrompt(e.target.value)}
              rows={5}
              style={{fontFamily:"monospace", fontSize:13, resize:"vertical"}}
            />
          </div>

          <button onClick={run} disabled={loading} className="btn btn-primary btn-lg" style={{width:"100%"}}>
            {loading ? (
              <><span className="animate-spin" style={{display:"inline-block", width:16, height:16, border:"2px solid rgba(255,255,255,.3)", borderTopColor:"#fff", borderRadius:"50%"}} /> 运行中...</>
            ) : "发送请求"}
          </button>

          {stats && (
            <div className="card p-4 animate-fade-in">
              <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:8}}>
                <div><span style={{fontSize:11, color:"var(--gray-400)"}}>Token 数</span><br/><span style={{fontWeight:600}}>{stats.tokens}</span></div>
                <div><span style={{fontSize:11, color:"var(--gray-400)"}}>延迟</span><br/><span style={{fontWeight:600}}>{stats.latency}ms</span></div>
                <div><span style={{fontSize:11, color:"var(--gray-400)"}}>模型</span><br/><span style={{fontWeight:600, fontSize:12, fontFamily:"monospace"}}>{stats.model}</span></div>
                <div><span style={{fontSize:11, color:"var(--gray-400)"}}>预估费用</span><br/><span style={{fontWeight:600}}>{stats.cost}</span></div>
              </div>
            </div>
          )}
        </div>

        {/* 右侧面板 - 响应 */}
        <div>
          <div style={{fontSize:12, fontWeight:600, color:"var(--gray-500)", marginBottom:8}}>
            响应结果
            {loading && <span className="animate-pulse" style={{marginLeft:8, color:"var(--brand-500)"}}>接收中……</span>}
          </div>
          {error ? (
            <div className="card p-4" style={{borderLeft:"4px solid var(--red-500)", background:"var(--red-50)"}}>
              <p style={{fontSize:13, color:"var(--red-500)", fontFamily:"monospace", whiteSpace:"pre-wrap"}}>{error}</p>
            </div>
          ) : result ? (
            <div className="card p-5" style={{minHeight:200}}>
              <div className="animate-fade-in" style={{fontSize:14, lineHeight:1.75, whiteSpace:"pre-wrap"}}>{result}</div>
            </div>
          ) : (
            <div className="card p-5 empty-state" style={{minHeight:200, display:"flex", alignItems:"center", justifyContent:"center"}}>
              <div>
                <div className="empty-icon">&#x25A3;</div>
                <p>选择模型并点击「发送请求」，响应将显示在这里。</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
