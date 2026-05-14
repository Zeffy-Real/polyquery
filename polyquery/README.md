# PolyQuery — Enterprise AI Multi-Model Gateway

Unified API gateway for OpenAI, Anthropic, Google, and OpenAI-compatible model providers with smart routing, semantic caching, and cost tracking.

## Quick Start

```bash
# Install dependencies
bun install

# Start the gateway server
cd gateway && bun run dev

# Start the frontend (in another terminal)
cd web && bun run dev
```

- Gateway: http://localhost:3001
- Admin Console: http://localhost:3000/admin
- Developer Portal: http://localhost:3000/developer

### Default Credentials

- **Email:** admin@polyquery.local
- **Password:** admin123

## Features

- **Multi-Provider**: OpenAI, Anthropic, Google Gemini, OpenAI-compatible (vLLM/Ollama)
- **Smart Routing**: Auto-select best model by cost, quality, latency, availability
- **Semantic Cache**: L1 exact + L2 similarity cache reduces costs and latency
- **Fallback Chain**: Provider cascading on failure with detailed trace
- **Cost Tracking**: Per-token pricing, monthly budget monitoring
- **Multi-Tenant RBAC**: Organization → Workspace → Project → API Key
- **Admin Console**: Dashboard, workspace/project management, usage logs
- **Developer Portal**: API playground, docs, usage stats

## API

```bash
# List models
curl -H "Authorization: Bearer YOUR_API_KEY" http://localhost:3001/v1/models

# Chat completion
curl -X POST http://localhost:3001/v1/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"openai/gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'

# Smart routing
curl -X POST http://localhost:3001/v1/smart \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Write a haiku about code"}],"task":"creative"}'
```

## Architecture

```
monorepo/
├── gateway/     # Hono API server (Bun)
├── web/         # Next.js 14 (Admin Console + Developer Portal)
└── shared/      # TypeScript types
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GATEWAY_PORT` | `3001` | Gateway server port |
| `OPENAI_API_KEY` | - | OpenAI API key |
| `ANTHROPIC_API_KEY` | - | Anthropic API key |
| `GOOGLE_API_KEY` | - | Google Gemini API key |
