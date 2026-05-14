// ============================================================
// Embedding Service (OpenAI text-embedding-3-small + local cache)
// ============================================================

const embeddingCache = new Map<string, number[]>();

/**
 * Get an embedding vector for a text string.
 * Results are cached locally to avoid redundant API calls.
 */
export async function getEmbedding(text: string): Promise<number[]> {
  const cached = embeddingCache.get(text);
  if (cached) return cached;

  const apiKey =
    process.env.OPENAI_EMBEDDING_KEY ||
    process.env.OPENAI_API_KEY ||
    "";
  if (!apiKey) {
    console.warn("No embedding API key configured");
    return [];
  }

  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "text-embedding-3-small",
      input: text,
    }),
  });

  if (!res.ok) {
    console.error(`Embedding error: ${res.status}`);
    return [];
  }

  const data = await res.json();
  const embedding: number[] = data.data[0].embedding;
  embeddingCache.set(text, embedding);
  return embedding;
}

/**
 * Compute cosine similarity between two vectors.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
