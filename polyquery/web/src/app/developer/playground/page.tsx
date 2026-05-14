"use client";
import { useState } from "react";
import { api } from "@/lib/api";

export default function PlaygroundPage() {
  const [model, setModel] = useState("openai/gpt-4o-mini");
  const [prompt, setPrompt] = useState("Say hello world");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);

  async function run() {
    setLoading(true);
    const start = Date.now();
    try {
      const data = await api.post("/v1/chat/completions", {
        model,
        messages: [{ role: "user", content: prompt }],
      });
      setResult(data.choices[0].message.content);
      setStats({ tokens: data.usage.total_tokens, latency: Date.now() - start, model: data.model });
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    }
    setLoading(false);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">API Playground</h1>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium mb-1">Model</label>
          <select value={model} onChange={e => setModel(e.target.value)} className="w-full border rounded px-3 py-2 mb-4">
            <option>openai/gpt-4o</option>
            <option>openai/gpt-4o-mini</option>
            <option>anthropic/claude-sonnet-4-6</option>
            <option>google/gemini-2.5-flash</option>
          </select>
          <label className="block text-sm font-medium mb-1">Prompt</label>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={6}
            className="w-full border rounded px-3 py-2 mb-4 font-mono text-sm" />
          <button onClick={run} disabled={loading}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50">
            {loading ? "Running..." : "Run"}
          </button>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Response</label>
          <pre className="bg-white border rounded p-4 min-h-[200px] text-sm whitespace-pre-wrap">{result || "Run a prompt to see the response..."}</pre>
          {stats && (
            <div className="mt-2 text-xs text-gray-500 space-x-4">
              <span>Tokens: {stats.tokens}</span>
              <span>Latency: {stats.latency}ms</span>
              <span>Model: {stats.model}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
