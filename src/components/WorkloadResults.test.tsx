// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { CostEngineReport } from "@/lib/cost-engine";
import { WorkloadResults } from "./WorkloadResults";

afterEach(cleanup);

function makeReport(params: {
  current: number;
  optimized: number;
  monthlySavings: number;
  annualSavings: number;
  committedCapacity: number;
  status: CostEngineReport["status"];
  shouldSurfaceMeterline: boolean;
}): CostEngineReport {
  const optimizedBeforeMeterline =
    params.optimized + params.committedCapacity;

  return {
    lines: [],
    totals: {
      currentMonthlyCost: params.current,
      optimizedMonthlyCostBeforeMeterline: optimizedBeforeMeterline,
      optimizedMonthlyCostWithMeterline: params.optimized,
      monthlySavingsBeforeMeterline:
        params.current - optimizedBeforeMeterline,
      monthlySavingsWithMeterline: params.monthlySavings,
      annualSavingsWithMeterline: params.annualSavings,
      levers: {
        downgrade: 0,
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
    expect(screen.getByText("$100.00/month")).not.toBeNull();
    expect(
      screen.getByText(/already included in the projected spend and savings/),
    ).not.toBeNull();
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

  it("labels negative savings as a cost increase instead of claiming savings", () => {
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
  });
});
