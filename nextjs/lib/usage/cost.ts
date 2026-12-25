import type { Model } from "@/lib/schema";
import type { UsageLogDetails } from "@/lib/services/usage";

export type UsageCostLine = {
  label: string;
  units: number;
  cost: number;
};

const perMillion = (units: number, rate: number) => (units * rate) / 1_000_000;

// mirrors fastapi/app/services/pricing_service.py cost_of
export function usageCostLines(model: Model | null, log: UsageLogDetails): UsageCostLine[] {
  if (!model) return [];

  const billableInput = Math.max(
    log.input_tokens - log.cached_input_tokens - log.cache_write_tokens,
    0,
  );
  const billableOutput = Math.max(
    log.output_tokens - log.reasoning_tokens - log.audio_output_tokens - log.image_output_tokens,
    0,
  );

  return [
    { label: "Input tokens", units: log.input_tokens, cost: perMillion(billableInput, model.input_per_1m) },
    { label: "Output tokens", units: log.output_tokens, cost: perMillion(billableOutput, model.output_per_1m) },
    { label: "Cached input", units: log.cached_input_tokens, cost: perMillion(log.cached_input_tokens, model.cached_input_per_1m) },
    { label: "Cache write", units: log.cache_write_tokens, cost: perMillion(log.cache_write_tokens, model.cache_write_per_1m) },
    { label: "Reasoning", units: log.reasoning_tokens, cost: perMillion(log.reasoning_tokens, model.reasoning_per_1m) },
    { label: "Audio input", units: log.audio_input_tokens, cost: perMillion(log.audio_input_tokens, model.audio_input_token_per_1m) },
    { label: "Audio output", units: log.audio_output_tokens, cost: perMillion(log.audio_output_tokens, model.audio_output_token_per_1m) },
    { label: "Image input", units: log.image_input_tokens, cost: perMillion(log.image_input_tokens, model.image_input_token_per_1m) },
    { label: "Image output", units: log.image_output_tokens, cost: perMillion(log.image_output_tokens, model.image_output_token_per_1m) },
    { label: "Images", units: log.image_count, cost: log.image_count * model.image_per_unit },
    { label: "Audio seconds", units: log.audio_seconds, cost: log.audio_seconds * model.audio_per_second },
    { label: "Video seconds", units: log.video_seconds, cost: log.video_seconds * model.video_per_second },
    { label: "Requests", units: log.request_count, cost: log.request_count * model.per_request },
  ];
}
