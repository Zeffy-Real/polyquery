export const MODEL_PRICING: Record<string, { inputPricePer1M: number; outputPricePer1M: number }> = {
  "gpt-4o": { inputPricePer1M: 2.50, outputPricePer1M: 10.00 },
  "gpt-4o-mini": { inputPricePer1M: 0.15, outputPricePer1M: 0.60 },
  "gpt-4.1": { inputPricePer1M: 2.00, outputPricePer1M: 8.00 },
  "o1": { inputPricePer1M: 15.00, outputPricePer1M: 60.00 },
  "o3-mini": { inputPricePer1M: 1.10, outputPricePer1M: 4.40 },
  "claude-opus-4-7": { inputPricePer1M: 15.00, outputPricePer1M: 75.00 },
  "claude-sonnet-4-6": { inputPricePer1M: 3.00, outputPricePer1M: 15.00 },
  "claude-haiku-4-5": { inputPricePer1M: 0.80, outputPricePer1M: 4.00 },
  "gemini-2.5-pro": { inputPricePer1M: 1.25, outputPricePer1M: 10.00 },
  "gemini-2.5-flash": { inputPricePer1M: 0.15, outputPricePer1M: 0.60 },
};

export const MODEL_QUALITY: Record<string, number> = {
  "gpt-4o": 0.90, "gpt-4o-mini": 0.60, "gpt-4.1": 0.88, "o1": 0.95, "o3-mini": 0.82,
  "claude-opus-4-7": 0.95, "claude-sonnet-4-6": 0.85, "claude-haiku-4-5": 0.55,
  "gemini-2.5-pro": 0.88, "gemini-2.5-flash": 0.50,
};

export function calculateCost(model: string, promptTokens: number, completionTokens: number): number {
  const shortModel = model.split("/").pop() || model;
  const p = MODEL_PRICING[shortModel];
  if (!p) return 0;
  return (promptTokens / 1_000_000) * p.inputPricePer1M + (completionTokens / 1_000_000) * p.outputPricePer1M;
}

export function getQuality(model: string): number {
  const shortModel = model.split("/").pop() || model;
  return MODEL_QUALITY[shortModel] ?? 0.5;
}
