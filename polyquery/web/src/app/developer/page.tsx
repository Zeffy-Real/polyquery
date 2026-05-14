export default function DeveloperHome() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-4">Quickstart</h1>
      <div className="bg-gray-900 text-gray-100 rounded-lg p-6 mb-6">
        <p className="text-sm text-gray-400 mb-2"># Use the API directly</p>
        <pre className="text-sm overflow-x-auto"><code>{`curl -X POST http://localhost:3001/v1/chat/completions \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"openai/gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'`}</code></pre>
      </div>
      <div className="bg-gray-900 text-gray-100 rounded-lg p-6 mb-6">
        <p className="text-sm text-gray-400 mb-2"># Smart routing — let PolyQuery pick the best model</p>
        <pre className="text-sm overflow-x-auto"><code>{`curl -X POST http://localhost:3001/v1/smart \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"messages":[{"role":"user","content":"Write a haiku about code"}],"task":"creative"}'`}</code></pre>
      </div>
      <p className="text-gray-500 text-sm">Get your API key from the admin console (Workspaces → Project → + API Key).</p>
    </>
  );
}
