export default function DocsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">API Reference</h1>

      <div className="space-y-8">
        <EndpointDoc method="GET" path="/v1/models" desc="List all available models across all providers." />
        <EndpointDoc method="POST" path="/v1/chat/completions" desc="Explicit model routing — specify a model and get completions from that provider." />
        <EndpointDoc method="POST" path="/v1/smart" desc="Smart routing — let PolyQuery automatically pick the best model based on cost, quality, latency, and availability." />
      </div>

      <div className="mt-8 bg-white rounded-lg border p-6">
        <h2 className="text-lg font-semibold mb-3">Authentication</h2>
        <p className="text-sm text-gray-500 mb-2">All API requests require an API key in the Authorization header:</p>
        <pre className="bg-gray-900 text-gray-100 p-3 rounded text-sm"><code>Authorization: Bearer YOUR_API_KEY</code></pre>
      </div>
    </div>
  );
}

function EndpointDoc({ method, path, desc }: { method: string; path: string; desc: string }) {
  const colors: Record<string, string> = { GET: "bg-green-100 text-green-700", POST: "bg-blue-100 text-blue-700" };
  return (
    <div className="border rounded-lg p-6 bg-white">
      <div className="flex items-center gap-3 mb-3">
        <span className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${colors[method]}`}>{method}</span>
        <code className="text-sm font-mono">{path}</code>
      </div>
      <p className="text-gray-500 text-sm">{desc}</p>
    </div>
  );
}
