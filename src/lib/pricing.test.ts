import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import {
  MODEL_PRICING,
  MODEL_PRICING_BY_ID,
  PRICING_CHECKED_DATE,
  PROVIDERS,
  QUALITY_TIER_BY_SIZE,
} from "./pricing";
import {
  MODEL_QUALITY_TIERS_BY_ID,
  MODEL_TIER_EVIDENCE_BY_ID,
  TASK_TIER_MAPPINGS,
  TASK_TYPES,
  getModelQualityTier,
} from "./tiers";

const pricingSourceDoc = readFileSync(
  new URL("../../PRICING_SOURCES.md", import.meta.url),
  "utf8",
);
const modelTiersDoc = readFileSync(
  new URL("../../MODEL_TIERS.md", import.meta.url),
  "utf8",
);

function formatDocumentedRate(rate: number): string {
  return `$${Number(rate.toFixed(3))}`;
}

test("pricing catalog and optimizer tier mappings have exact ID parity", () => {
  const modelIds = MODEL_PRICING.map((model) => model.id).sort();
  const tierIds = Object.keys(MODEL_QUALITY_TIERS_BY_ID).sort();

  assert.equal(new Set(modelIds).size, modelIds.length);
  assert.deepEqual(tierIds, modelIds);
  assert.deepEqual(Object.keys(MODEL_TIER_EVIDENCE_BY_ID).sort(), modelIds);
  assert.deepEqual(Object.keys(MODEL_PRICING_BY_ID).sort(), modelIds);

  for (const model of MODEL_PRICING) {
    assert.equal(MODEL_QUALITY_TIERS_BY_ID[model.id], model.qualityTier);
    assert.equal(model.qualityTier, QUALITY_TIER_BY_SIZE[model.sizeTier]);
  }

  for (const taskType of TASK_TYPES) {
    const mappedIds = Object.keys(
      TASK_TIER_MAPPINGS[taskType].tiersByModelId,
    ).sort();
    assert.deepEqual(mappedIds, modelIds);
  }

  assert.equal(getModelQualityTier("mistral-large-4", "chat"), "frontier");
  assert.equal(getModelQualityTier("mistral-small-4", "chat"), "mid");
  assert.throws(
    () => getModelQualityTier("missing-model", "chat"),
    /Unknown model ID/,
  );
});

test("every provider tier is catalogued or explicitly marked unsupported", () => {
  for (const provider of Object.values(PROVIDERS)) {
    const models = MODEL_PRICING.filter(
      (model) => model.provider === provider.id,
    );

    assert.ok(models.length > 0, `${provider.id} must have priced models`);

    for (const tier of ["flagship", "mid", "small"] as const) {
      const hasModel = models.some((model) => model.sizeTier === tier);
      const unsupportedReason = provider.unsupportedModelTiers?.[tier];

      assert.notEqual(
        hasModel,
        Boolean(unsupportedReason),
        `${provider.id} ${tier} must be either priced or explicitly unsupported`,
      );

      if (unsupportedReason !== undefined) {
        assert.ok(unsupportedReason.trim().length > 0);
      }
    }
  }
});

test("every model tier placement has a cited provider or benchmark source", () => {
  for (const model of MODEL_PRICING) {
    const row = modelTiersDoc
      .split("\n")
      .find((line) => line.includes(`\`${model.id}\``));

    assert.ok(row, `${model.id} must have a tier documentation row`);
    assert.ok(row.includes(`${model.sizeTier} / ${model.qualityTier}`));
    assert.ok(
      row.includes(MODEL_TIER_EVIDENCE_BY_ID[model.id]),
      `${model.id} must cite its catalogued tier evidence URL`,
    );
    assert.match(MODEL_TIER_EVIDENCE_BY_ID[model.id], /^https:\/\//);
  }
});

test("selectable model prices have dated official sources and honest missing-price notes", () => {
  for (const model of MODEL_PRICING) {
    const provider = PROVIDERS[model.provider];

    assert.equal(model.providerName, provider.name);
    assert.equal(model.sourceUrl, provider.pricingUrl);
    assert.equal(new URL(model.sourceUrl).protocol, "https:");
    assert.equal(model.checkedDate, PRICING_CHECKED_DATE);
    assert.notEqual(model.needsManualCheck, true);
    assert.ok(Number.isFinite(model.inputPer1M) && model.inputPer1M > 0);
    assert.ok(Number.isFinite(model.outputPer1M) && model.outputPer1M > 0);

    if (
      model.cachedInputHitPer1M === null ||
      model.cachedInputWritePer1M === null ||
      model.batchMultiplier === null
    ) {
      assert.ok(
        model.pricingNotes?.trim(),
        `${model.id} must explain unpublished cache or batch pricing`,
      );
    }

    if (model.cachedInputHitPer1M !== null) {
      assert.ok(
        Number.isFinite(model.cachedInputHitPer1M) &&
          model.cachedInputHitPer1M >= 0,
      );
    }

    if (model.cachedInputWritePer1M !== null) {
      assert.ok(
        Number.isFinite(model.cachedInputWritePer1M) &&
          model.cachedInputWritePer1M > 0,
      );
    }

    if (model.batchMultiplier !== null) {
      assert.ok(
        Number.isFinite(model.batchMultiplier) &&
          model.batchMultiplier > 0 &&
          model.batchMultiplier <= 1,
      );
    }
  }
});

test("pricing source documentation records every catalog model and its price rules", () => {
  for (const model of MODEL_PRICING) {
    const row = pricingSourceDoc
      .split("\n")
      .find((line) => line.includes(`\`${model.id}\``));

    assert.ok(row, `${model.id} must have a pricing source row`);
    assert.ok(row.includes(formatDocumentedRate(model.inputPer1M)));
    assert.ok(row.includes(formatDocumentedRate(model.outputPer1M)));
    assert.ok(pricingSourceDoc.includes(model.sourceUrl));

    if (model.cachedInputHitPer1M === null) {
      assert.match(row, /Not published/);
    } else {
      assert.ok(row.includes(formatDocumentedRate(model.cachedInputHitPer1M)));
    }

    if (model.cachedInputWritePer1M === null) {
      assert.match(row, /Not published/);
    } else {
      assert.ok(row.includes(formatDocumentedRate(model.cachedInputWritePer1M)));
    }

    if (model.batchMultiplier === null) {
      assert.match(row, /Not published/);
    } else {
      assert.ok(row.includes(String(model.batchMultiplier)));
    }

    for (const rate of [
      model.offPeakInputPer1M,
      model.offPeakOutputPer1M,
      model.offPeakCachedInputHitPer1M,
    ]) {
      if (rate !== undefined) {
        assert.ok(pricingSourceDoc.includes(formatDocumentedRate(rate)));
      }
    }
  }
});
