export default function DocsPage() {
  return (
    <div>
      <div className="section-header">
        <h1>API 参考文档</h1>
        <p>PolyQuery API 完整文档 —— 认证方式、端点说明、请求参数与响应格式。</p>
      </div>

      {/* 认证 */}
      <div className="card p-6 mb-6">
        <h2 style={{fontSize:18, fontWeight:600, marginBottom:12}}>认证方式</h2>
        <p style={{fontSize:14, color:"var(--gray-500)", marginBottom:16, lineHeight:1.7}}>
          所有 API 请求需要提供 API 密钥，通过 Authorization 请求头传递。密钥在管理控制台的工作空间 → 项目 → API 密钥中创建和管理。
        </p>
        <div className="code-block">
          <span style={{color:"#6c7086"}}>Authorization</span>: <span style={{color:"#a6e3a1"}}>Bearer poly_sk_xxxxxxxxxxxxxxxxxxxxxxxx</span>
        </div>
      </div>

      {/* 端点列表 */}
      <h2 style={{fontSize:18, fontWeight:600, marginBottom:16, marginTop:32}}>API 端点</h2>

      <div style={{display:"flex", flexDirection:"column", gap:16}}>
        <EndpointDoc
          method="GET" path="/v1/models"
          desc="列出所有已配置提供商中的可用模型。"
          example={`curl http://localhost:3001/v1/models \\
  -H "Authorization: Bearer 你的_API_密钥"`}
          response={`{
  "object": "list",
  "data": [
    { "provider": "openai", "model": "openai/gpt-4o" },
    { "provider": "anthropic", "model": "anthropic/claude-sonnet-4-6" }
  ],
  "budget": { "used": 0, "limit": 100, "withinBudget": true }
}`}
        />

        <EndpointDoc
          method="POST" path="/v1/chat/completions"
          desc="向指定模型发送对话补全请求。支持所有标准对话参数，兼容 OpenAI 格式。"
          example={`curl -X POST http://localhost:3001/v1/chat/completions \\
  -H "Authorization: Bearer 你的_API_密钥" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "mock/gpt-4o",
    "messages": [{"role": "user", "content": "你好，世界！"}],
    "temperature": 0.7,
    "max_tokens": 1024
  }'`}
          response={`{
  "id": "chatcmpl-mock-1715690200000",
  "object": "chat.completion",
  "model": "mock/gpt-4o",
  "choices": [{
    "index": 0,
    "message": { "role": "assistant", "content": "你好！这是模拟回复……" },
    "finish_reason": "stop"
  }],
  "usage": { "prompt_tokens": 15, "completion_tokens": 40, "total_tokens": 55 }
}`}
        />

        <EndpointDoc
          method="POST" path="/v1/smart"
          desc="让 PolyQuery 根据你的任务类型、预算和性能偏好自动选择最佳模型。"
          example={`curl -X POST http://localhost:3001/v1/smart \\
  -H "Authorization: Bearer 你的_API_密钥" \\
  -H "Content-Type: application/json" \\
  -d '{
    "messages": [{"role": "user", "content": "写一首诗"}],
    "taskType": "creative",
    "priority": "quality"
  }'`}
          response={`{
  "id": "chatcmpl-...",
  "model": "mock/claude-sonnet",
  "choices": [{ "message": { "content": "……" } }],
  "route_info": {
    "provider": "mock",
    "model": "mock/claude-sonnet",
    "scores": { "cost": 0.8, "quality": 0.95, "latency": 0.7, "composite": 0.86 }
  }
}`}
        />
      </div>

      {/* 速率限制 */}
      <div className="card p-6 mt-6" style={{borderLeft:"4px solid var(--amber-500)"}}>
        <h3 style={{fontSize:16, fontWeight:600, marginBottom:8}}>速率限制</h3>
        <p style={{fontSize:13, color:"var(--gray-500)", lineHeight:1.7}}>
          每个 API 密钥有独立的速率限制，默认为每分钟 100 次请求。超出限制后将返回 <code style={{background:"var(--gray-100)", padding:"1px 5px", borderRadius:3}}>429 Too Many Requests</code> 响应。联系工作空间管理员可调整限制。
        </p>
      </div>
    </div>
  );
}

function EndpointDoc({ method, path, desc, example, response }: {
  method: string; path: string; desc: string; example: string; response: string;
}) {
  return (
    <div className="endpoint-card">
      <div className="endpoint-header">
        <span className={`endpoint-method method-${method}`}>{method}</span>
        <code className="endpoint-path">{path}</code>
      </div>
      <div className="endpoint-body">
        <p style={{marginBottom:16}}>{desc}</p>
        <p style={{fontSize:11, fontWeight:600, color:"var(--gray-400)", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6}}>请求示例</p>
        <div className="code-block" style={{marginBottom:16}}>
          <pre style={{fontFamily:"inherit", whiteSpace:"pre-wrap"}}>{example}</pre>
        </div>
        <p style={{fontSize:11, fontWeight:600, color:"var(--gray-400)", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6}}>响应示例</p>
        <div className="code-block">
          <pre style={{fontFamily:"inherit", whiteSpace:"pre-wrap"}}>{response}</pre>
        </div>
      </div>
    </div>
  );
}
