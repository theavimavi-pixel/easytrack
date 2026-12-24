// EasyTrackNow AI / ETA Predictions Guard (Step 10).
// Enforces the Trust Contract invariant: every model/AI prediction MUST carry
// label 'PREDICTED' and method 'model', never a live label.

import {
  isLive,
  validateObservation,
  type Label,
  type Mode,
  type Observation,
  type Result,
} from '../../contracts/src/trust.ts';

export const MAX_PREDICTION_CONFIDENCE = 0.95;

export interface PredictionInput {
  entityId: string;
  mode: Mode;
  lat: number | null;
  lon: number | null;
  predictedAtMs: number;
  nowMs: number;
  modelSourceId: string;
  confidence: number;
  requestedLabel?: Label;
}

export function assertPredictionLabel(label: Label): { ok: true } | { ok: false; reason: string } {
  if (label !== 'PREDICTED' || isLive(label)) {
    return { ok: false, reason: 'predictions_must_be_labelled_PREDICTED' };
  }
  return { ok: true };
}

export function createPredictionObservation(input: PredictionInput): Result<Observation> {
  if (input.requestedLabel !== undefined) {
    const check = assertPredictionLabel(input.requestedLabel);
    if (!check.ok) {
      return { ok: false, errors: [check.reason] };
    }
  }
  if (!Number.isFinite(input.confidence) || input.confidence < 0 || input.confidence > 1) {
    return { ok: false, errors: ['confidence must be between 0 and 1'] };
  }

  const obs: Observation = {
    entityId: input.entityId,
    mode: input.mode,
    lat: input.lat,
    lon: input.lon,
    observedAt: input.predictedAtMs,
    receivedAt: input.nowMs,
    sourceId: input.modelSourceId,
    method: 'model',
    accuracyM: null,
    confidence: Math.min(input.confidence, MAX_PREDICTION_CONFIDENCE),
    label: 'PREDICTED',
  };

  return validateObservation(obs, input.nowMs);
}
