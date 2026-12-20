// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SavingsLeverChart } from "./SavingsLeverChart";

afterEach(cleanup);

describe("SavingsLeverChart", () => {
  it("shows sequential levers, negative impacts, and Meterline separately", () => {
    render(
      <SavingsLeverChart
        levers={{
          downgrade: 40,
          caching: 20,
          batch: -5,
          routing: 0,
          committedCapacity: 12,
        }}
      />,
    );

    expect(screen.getByText("Savings contribution by lever")).not.toBeNull();
    expect(
      screen.getByText("Model change (downgrade or upgrade)"),
    ).not.toBeNull();
    expect(screen.getByText("Prompt caching")).not.toBeNull();
    expect(screen.getByText("Batch processing")).not.toBeNull();
    expect(screen.getByText("Intelligent routing")).not.toBeNull();
    expect(screen.getByText("$40.00/month saved")).not.toBeNull();
    expect(screen.getByText("$20.00/month saved")).not.toBeNull();
    expect(screen.getByText("$5.00/month added cost")).not.toBeNull();
    expect(screen.getByText("$0.00/month · no change")).not.toBeNull();
    expect(
      screen
        .getAllByRole("listitem")
        .map((row) => row.firstElementChild?.textContent),
    ).toEqual([
      "Model change (downgrade or upgrade)",
      "Intelligent routing",
      "Prompt caching",
      "Batch processing",
    ]);

    expect(screen.getByText("Meterline committed capacity")).not.toBeNull();
    expect(screen.getByText("$12.00")).not.toBeNull();
    expect(
      screen.getByText(/not part of the four bars.*already included/i),
    ).not.toBeNull();
    expect(screen.getByText(/Do not add it again/)).not.toBeNull();
  });

  it("scales each bar to the largest absolute lever impact", () => {
    render(
      <SavingsLeverChart
        levers={{
          downgrade: 40,
          caching: 20,
          batch: -5,
          routing: 0,
          committedCapacity: 0,
        }}
      />,
    );

    const largestBar = screen
      .getByText("Model change (downgrade or upgrade)")
      .closest("li")
      ?.querySelector('div[aria-hidden="true"] > div');
    const halfWidthBar = screen
      .getByText("Prompt caching")
      .closest("li")
      ?.querySelector('div[aria-hidden="true"] > div');

    expect(largestBar?.getAttribute("style")).toContain("width: 100%");
    expect(halfWidthBar?.getAttribute("style")).toContain("width: 50%");
  });

  it("does not imply committed-capacity savings when the amount is zero", () => {
    render(
      <SavingsLeverChart
        levers={{
          downgrade: 0,
          caching: 0,
          batch: 0,
          routing: 0,
          committedCapacity: 0,
        }}
      />,
    );

    expect(
      screen.getByText(/No committed-capacity savings are modeled/),
    ).not.toBeNull();
    expect(screen.getByText("$0.00")).not.toBeNull();
  });
});
