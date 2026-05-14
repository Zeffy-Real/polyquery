import type { SmartRouteRequest, ModelScore } from "@polyquery/shared";
import { registry } from "../adapters/registry";
import { MODEL_PRICING, getQuality } from "./pricing";

interface Metrics {
  latencies: number[];
  errors: boolean[];
}

type WeightConfig = { cost: number; quality: number; latency: number; availability: number };

export class RouterEngine {
  private metrics = new Map<string, Metrics>();
  private weights: WeightConfig = { cost: 0.40, quality: 0.30, latency: 0.20, availability: 0.10 };

  record(model: string, latencyMs: number, success: boolean): void {
    let m = this.metrics.get(model);
    if (!m) {
      m = { latencies: [], errors: [] };
      this.metrics.set(model, m);
    }
    m.latencies.push(latencyMs);
    m.errors.push(success);
    if (m.latencies.length > 100) {
      m.latencies.shift();
      m.errors.shift();
    }
  }

  smartRoute(request: SmartRouteRequest): ModelScore[] {
    const task = request.taskType || "general";
    this.adjustWeights(task);

    const models = registry.getModels();
    const maxCost = request.constraints?.maxCost;
    const maxLatency = request.constraints?.maxLatency;

    const scores: ModelScore[] = [];
    for (const { provider, model } of models) {
      const cost1k = this.estimateCost1k(model);
      if (maxCost !== undefined && cost1k !== null && cost1k > maxCost) continue;
      if (maxLatency !== undefined) {
        const avg = this.avgLatency(model);
        if (avg > 0 && avg > maxLatency) continue;
      }

      const c = this.scoreCost(model);
      const q = this.scoreQuality(model);
      const l = this.scoreLatency(model);
      const a = this.scoreAvailability(model);
      const total = c * this.weights.cost + q * this.weights.quality + l * this.weights.latency + a * this.weights.availability;

      scores.push({
        providerName: provider as ModelScore["providerName"],
        model,
        costScore: c,
        qualityScore: q,
        latencyScore: l,
        compositeScore: total,
      });
    }

    scores.sort((a, b) => b.compositeScore - a.compositeScore);
    return scores;
  }

  private adjustWeights(task: string): void {
    const creative = /writing|creative|brainstorm|generat|translat/i;
    const simple = /classif|sentiment|extract|summar/i;
    if (creative.test(task)) {
      this.weights = { cost: 0.25, quality: 0.50, latency: 0.15, availability: 0.10 };
    } else if (simple.test(task)) {
      this.weights = { cost: 0.60, quality: 0.15, latency: 0.15, availability: 0.10 };
    } else {
      this.weights = { cost: 0.40, quality: 0.30, latency: 0.20, availability: 0.10 };
    }
  }

  private scoreCost(model: string): number {
    const short = model.split("/").pop() || model;
    const price = MODEL_PRICING[short]?.inputPricePer1M ?? 10;
    return Math.max(0, Math.min(1, 1 - price / 15));
  }

  private scoreQuality(model: string): number {
    return getQuality(model);
  }

  private scoreLatency(model: string): number {
    const avg = this.avgLatency(model);
    return avg === 0 ? 1 : Math.max(0, 1 - avg / 5000);
  }

  private scoreAvailability(model: string): number {
    const m = this.metrics.get(model);
    if (!m || m.errors.length === 0) return 0.95;
    return m.errors.filter(Boolean).length / m.errors.length;
  }

  private avgLatency(model: string): number {
    const m = this.metrics.get(model);
    if (!m || m.latencies.length === 0) return 0;
    const sorted = [...m.latencies].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.5)];
  }

  private estimateCost1k(model: string): number | null {
    const short = model.split("/").pop() || model;
    const p = MODEL_PRICING[short];
    return p ? (p.inputPricePer1M + p.outputPricePer1M) / 1000 : null;
  }
}

export const routerEngine = new RouterEngine();
