// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type {
  CostEngineReport,
  WorkloadLineResult,
} from "@/lib/cost-engine";
import { WorkloadResults } from "./WorkloadResults";

afterEach(cleanup);

function makeLine(
  overrides: Partial<WorkloadLineResult> = {},
): WorkloadLineResult {
  return {
    lineId: "support-chat",
    label: "Customer support",
    taskType: "chat",
    qualityRequirement: "cheapest that works",
    currentModel: {
      id: "gpt-4o",
      name: "GPT-4o",
      providerName: "OpenAI",
      qualityTier: "frontier",
      needsManualCheck: false,
    },
    recommendedModel: {
      id: "gpt-4o-mini",
      name: "GPT-4o mini",
      providerName: "OpenAI",
      qualityTier: "light",
      needsManualCheck: false,
    },
    currentMonthlyCost: 250,
    optimizedMonthlyCostBeforeMeterline: 125,
    optimizedMonthlyCostWithMeterline: 100,
    monthlySavingsBeforeMeterline: 125,
    monthlySavingsWithMeterline: 150,
    annualSavingsWithMeterline: 1_800,
    levers: {
      downgrade: 100,
      caching: 10,
      batch: 5,
      routing: 10,
      committedCapacity: 25,
    },
    routingAssumption: {
      easyShare: 0.3,
      routedModelName: "GPT-4o mini",
      rationale: "Assumed routing rationale.",
    },
    reason: "Switching to GPT-4o mini meets the task quality requirement.",
    topThreeOptions: [
      {
        modelId: "gpt-4o-mini",
        modelName: "GPT-4o mini",
        providerName: "OpenAI",
        qualityTier: "light",
        monthlyCost: 80,
        monthlySavingsVsCurrent: 170,
        tradeoffNote: "Run evals on edge cases before production use.",
        needsManualCheck: false,
      },
      {
        modelId: "claude-3-5-haiku",
        modelName: "Claude 3.5 Haiku",
        providerName: "Anthropic",
        qualityTier: "mid",
        monthlyCost: 95,
        monthlySavingsVsCurrent: 155,
        tradeoffNote: "Spot-check complex outputs.",
        needsManualCheck: true,
      },
      {
        modelId: "gpt-4o",
        modelName: "GPT-4o",
        providerName: "OpenAI",
        qualityTier: "frontier",
        monthlyCost: 250,
        monthlySavingsVsCurrent: 0,
        tradeoffNote: "Your current model.",
        needsManualCheck: false,
      },
    ],
    isAlreadyEfficient: false,
    appliedOrder: [],
    ...overrides,
  };
}

function makeReport(params: {
  current: number;
  optimized: number;
  monthlySavings: number;
  annualSavings: number;
  committedCapacity: number;
  status: CostEngineReport["status"];
  shouldSurfaceMeterline: boolean;
  lines?: CostEngineReport["lines"];
}): CostEngineReport {
  const optimizedBeforeMeterline =
    params.optimized + params.committedCapacity;

  return {
    lines: params.lines ?? [],
    totals: {
      currentMonthlyCost: params.current,
      optimizedMonthlyCostBeforeMeterline: optimizedBeforeMeterline,
      optimizedMonthlyCostWithMeterline: params.optimized,
      monthlySavingsBeforeMeterline:
        params.current - optimizedBeforeMeterline,
      monthlySavingsWithMeterline: params.monthlySavings,
      annualSavingsWithMeterline: params.annualSavings,
      levers: {
        downgrade: params.current - optimizedBeforeMeterline,
        caching: 0,
        batch: 0,
        routing: 0,
        committedCapacity: params.committedCapacity,
      },
    },
    status: params.status,
    shouldSurfaceMeterline: params.shouldSurfaceMeterline,
    appliedOrderRationale: "",
  };
}

describe("WorkloadResults", () => {
  it("shows headline metrics and prominently explains the Meterline threshold", () => {
    render(
      <WorkloadResults
        report={makeReport({
          current: 2_500,
          optimized: 500,
          monthlySavings: 2_000,
          annualSavings: 24_000,
          committedCapacity: 100,
          status: "high-savings",
          shouldSurfaceMeterline: true,
          lines: [makeLine()],
        })}
      />,
    );

    expect(screen.getByText("Current monthly spend")).not.toBeNull();
    expect(
      screen.getByText("Projected optimized monthly spend"),
    ).not.toBeNull();
    expect(screen.getByText("Projected annual savings")).not.toBeNull();
    expect(screen.getByText("$2,500.00")).not.toBeNull();
    expect(screen.getByText("$500.00")).not.toBeNull();
    expect(screen.getByText("$24,000.00")).not.toBeNull();
    expect(screen.getByText(/Projected monthly savings:/)).not.toBeNull();
    expect(screen.getByText("$2,000.00")).not.toBeNull();
    expect(screen.getByText("Explore Meterline for committed-capacity savings"))
      .not.toBeNull();
    expect(screen.getByText("Savings contribution by lever")).not.toBeNull();
    expect(screen.getByText("Meterline committed capacity")).not.toBeNull();
    expect(screen.getByText(/Do not add it again/)).not.toBeNull();
    expect(
      screen.getByText(/included in projected spend and savings/),
    ).not.toBeNull();
    expect(screen.getByText("Customer support")).not.toBeNull();
    expect(screen.getByText("Current model")).not.toBeNull();
    expect(screen.getAllByText("GPT-4o", { exact: true }).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("$250.00/month", { exact: true }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Switch to GPT-4o mini.")).not.toBeNull();
    expect(screen.getByText("$100.00/month projected")).not.toBeNull();
    expect(screen.getByText("$150.00/month")).not.toBeNull();
    expect(
      screen.getByText(
        "Switching to GPT-4o mini meets the task quality requirement.",
      ),
    ).not.toBeNull();
    expect(screen.getByText("Top qualifying model options")).not.toBeNull();
    expect(
      screen.getByText(
        "Monthly list-price estimates before caching, batching, routing, or committed-capacity discounts.",
      ),
    ).not.toBeNull();
    expect(screen.getByText("$80.00/month")).not.toBeNull();
    const optionsHeading = screen.getByRole("heading", {
      name: "Top qualifying model options",
    });
    const optionsList = optionsHeading.parentElement?.querySelector("ul");
    expect(optionsList?.children.length).toBe(3);
    expect(screen.getByText("Claude 3.5 Haiku")).not.toBeNull();
    expect(screen.getByText("$95.00/month")).not.toBeNull();
    expect(screen.getByText(/Anthropic · mid/)).not.toBeNull();
    expect(screen.getByText("Spot-check complex outputs.")).not.toBeNull();
    expect(
      screen.getAllByText("GPT-4o", { exact: true }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/OpenAI · light/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Run evals on edge cases before production use.",
      ),
    ).not.toBeNull();
  });

  it("does not claim a model change or savings when a line is already optimal", () => {
    const currentModel = {
      id: "gpt-4o-mini",
      name: "GPT-4o mini",
      providerName: "OpenAI",
      qualityTier: "light" as const,
      needsManualCheck: false,
    };
    render(
      <WorkloadResults
        report={makeReport({
          current: 20,
          optimized: 20,
          monthlySavings: 0,
          annualSavings: 0,
          committedCapacity: 0,
          status: "already-efficient",
          shouldSurfaceMeterline: false,
          lines: [
            makeLine({
              currentModel,
              recommendedModel: currentModel,
              currentMonthlyCost: 20,
              optimizedMonthlyCostBeforeMeterline: 20,
              optimizedMonthlyCostWithMeterline: 20,
              monthlySavingsBeforeMeterline: 0,
              monthlySavingsWithMeterline: 0,
              annualSavingsWithMeterline: 0,
              isAlreadyEfficient: true,
              reason:
                "GPT-4o mini is already the lowest-cost qualifying model for chat.",
            }),
          ],
        })}
      />,
    );

    expect(screen.getByText("Keep GPT-4o mini.")).not.toBeNull();
    expect(screen.getByText("No monthly savings projected")).not.toBeNull();
    expect(screen.getByText("$0.00/month")).not.toBeNull();
    expect(
      screen.getByText(
        "GPT-4o mini is already the lowest-cost qualifying model for chat.",
      ),
    ).not.toBeNull();
  });

  it("describes a frontier-locked upgrade as an upgrade, not a downgrade", () => {
    const currentModel = {
      id: "gpt-4o-mini",
      name: "GPT-4o mini",
      providerName: "OpenAI",
      qualityTier: "light" as const,
      needsManualCheck: false,
    };
    const recommendedModel = {
      id: "gpt-4o",
      name: "GPT-4o",
      providerName: "OpenAI",
      qualityTier: "frontier" as const,
      needsManualCheck: false,
    };
    render(
      <WorkloadResults
        report={makeReport({
          current: 200,
          optimized: 230,
          monthlySavings: -30,
          annualSavings: -360,
          committedCapacity: 0,
          status: "higher-cost-required",
          shouldSurfaceMeterline: false,
          lines: [
            makeLine({
              qualityRequirement: "must stay frontier",
              currentModel,
              recommendedModel,
              currentMonthlyCost: 200,
              optimizedMonthlyCostWithMeterline: 230,
              monthlySavingsWithMeterline: -30,
              annualSavingsWithMeterline: -360,
              reason:
                "Switching to GPT-4o is required to meet frontier quality.",
            }),
          ],
        })}
      />,
    );

    expect(
      screen.getByText("To meet frontier quality, switch to GPT-4o."),
    ).not.toBeNull();
    expect(
      screen.getByText("Projected monthly cost increase"),
    ).not.toBeNull();
    expect(
      screen.getByText(
        "Switching to GPT-4o is required to meet frontier quality.",
      ),
    ).not.toBeNull();
    expect(screen.queryByText(/downgrade the current model/i)).toBeNull();
  });

  it("honestly marks low savings and shows the inactive price-alert signup shell", async () => {
    const user = userEvent.setup();
    render(
      <WorkloadResults
        report={makeReport({
          current: 2_500,
          optimized: 2_475,
          monthlySavings: 25,
          annualSavings: 300,
          committedCapacity: 0,
          status: "already-efficient",
          shouldSurfaceMeterline: false,
        })}
      />,
    );

    expect(
      screen.getByText("This workload is already efficient at current prices"),
    ).not.toBeNull();
    expect(screen.getByText(/Estimated savings are under/)).not.toBeNull();
    expect(
      screen.getByText("Tell me when prices drop for my stack"),
    ).not.toBeNull();
    await user.click(
      screen.getByText("Tell me when prices drop for my stack"),
    );
    expect(
      (screen.getByLabelText("Email address") as HTMLInputElement).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Notify me when available",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(screen.getByText(/does not collect or send contact details/))
      .not.toBeNull();
  });

  it("labels negative savings honestly and keeps the alert shell inactive", async () => {
    const user = userEvent.setup();
    render(
      <WorkloadResults
        report={makeReport({
          current: 2_500,
          optimized: 2_750,
          monthlySavings: -250,
          annualSavings: -3_000,
          committedCapacity: 0,
          status: "higher-cost-required",
          shouldSurfaceMeterline: false,
        })}
      />,
    );

    expect(screen.getByText("Projected annual cost increase")).not.toBeNull();
    expect(screen.getByText("$3,000.00")).not.toBeNull();
    expect(screen.getByText("Projected monthly cost increase:")).not.toBeNull();
    expect(
      screen.getByText(
        "No savings are projected at this quality requirement",
      ),
    ).not.toBeNull();
    expect(screen.getByText(/not presenting that increase as savings/))
      .not.toBeNull();
    expect(
      screen.getByText("Tell me when prices drop for my stack"),
    ).not.toBeNull();
    await user.click(
      screen.getByText("Tell me when prices drop for my stack"),
    );
    expect(
      (screen.getByLabelText("Email address") as HTMLInputElement).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Notify me when available",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
