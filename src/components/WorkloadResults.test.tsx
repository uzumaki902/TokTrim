// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CostEngineReport,
  WorkloadLineInput,
  WorkloadLineResult,
} from "@/lib/cost-engine";
import { WorkloadResults } from "./WorkloadResults";

const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (originalClipboardDescriptor) {
    Object.defineProperty(
      navigator,
      "clipboard",
      originalClipboardDescriptor,
    );
  } else {
    Reflect.deleteProperty(navigator, "clipboard");
  }
  window.history.replaceState(null, "", "/");
});

function makeLeadResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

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

  it("submits a valid lead and reports successful email delivery", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/?w=share-payload");
    const fetchMock = vi.fn().mockResolvedValue(
      makeLeadResponse(201, { ok: true, emailSent: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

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
    await user.click(screen.getByText("Tell me when prices drop for my stack"));
    await user.type(screen.getByLabelText(/Email/), "person@example.com");
    await user.type(screen.getByLabelText("Company (optional)"), "Example Co");
    await user.type(screen.getByLabelText("Role (optional)"), "Engineering");
    await user.selectOptions(
      screen.getByLabelText("Monthly LLM spend (optional)"),
      "$1,000-$5,000/month",
    );
    await user.click(screen.getByRole("button", { name: "Save my details" }));

    expect(
      await screen.findByText(
        "Your details are saved. The savings summary was sent by email.",
      ),
    ).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/leads",
      expect.objectContaining({ method: "POST" }),
    );
    const [, options] = fetchMock.mock.calls[0];
    const payload = JSON.parse(options.body);
    expect(payload).toMatchObject({
      email: "person@example.com",
      companyName: "Example Co",
      role: "Engineering",
      monthlySpendBand: "$1,000-$5,000/month",
      annualSavingsLabel: "$300.00 estimated annual savings",
    });
    expect(new URL(payload.reportUrl).searchParams.get("w")).toBe(
      "share-payload",
    );
  });

  it("creates and copies an opaque report URL and shares only fixed text on X", async () => {
    const user = userEvent.setup();
    const slug = "a".repeat(32);
    const privateLabel = "Customer Example Sensitive Team";
    const workloadLines: WorkloadLineInput[] = [
      {
        id: "line-1",
        label: privateLabel,
        modelId: "claude-sonnet-5.5",
        requestsPerMonth: 10_000,
        avgInputTokens: 700,
        avgOutputTokens: 120,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0.2,
        batchShare: 0,
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      makeLeadResponse(201, { ok: true, slug }),
    );
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <WorkloadResults
        report={makeReport({
          current: 250,
          optimized: 100,
          monthlySavings: 150,
          annualSavings: 1_800,
          committedCapacity: 25,
          status: "moderate-savings",
          shouldSurfaceMeterline: false,
          lines: [makeLine()],
        })}
        workloadLines={workloadLines}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Create share link" }));

    const shareInput = (await screen.findByRole("textbox", {
      name: "Share link",
    })) as HTMLInputElement;
    expect(shareInput.value).toBe(`http://localhost:3000/r/${slug}`);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/reports",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ lines: workloadLines }),
      }),
    );

    const xIntent = new URL(
      (
        screen.getByRole("link", { name: "Share on X" }) as HTMLAnchorElement
      ).href,
    );
    expect(xIntent.hostname).toBe("x.com");
    expect(xIntent.searchParams.get("url")).toBe(shareInput.value);
    expect(xIntent.searchParams.get("text")).toBe(
      "I created an LLM workload cost estimate with TokTrim.",
    );
    expect(xIntent.toString()).not.toContain(privateLabel);

    await user.click(screen.getByRole("button", { name: "Copy share link" }));
    expect(writeText).toHaveBeenCalledWith(shareInput.value);
    expect(await screen.findByRole("status")).not.toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      "Share link copied.",
    );
  });

  it("shows a safe message if a public share link cannot be created", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        makeLeadResponse(503, {
          error: "private database connection and stack trace",
        }),
      ),
    );

    render(
      <WorkloadResults
        report={makeReport({
          current: 250,
          optimized: 100,
          monthlySavings: 150,
          annualSavings: 1_800,
          committedCapacity: 25,
          status: "moderate-savings",
          shouldSurfaceMeterline: false,
          lines: [makeLine()],
        })}
        workloadLines={[
          {
            id: "line-1",
            label: "Support",
            modelId: "claude-sonnet-5.5",
            requestsPerMonth: 10_000,
            avgInputTokens: 700,
            avgOutputTokens: 120,
            taskType: "chat",
            qualityRequirement: "good enough is fine",
            repeatedPrefixShare: 0.2,
            batchShare: 0,
          },
        ]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Create share link" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("couldn’t create a share link");
    expect(alert.textContent).not.toContain("private database");
  });

  it("announces loading and disables the form while the request is pending", async () => {
    const user = userEvent.setup();
    let resolveFetch!: (value: ReturnType<typeof makeLeadResponse>) => void;
    const pendingResponse = new Promise<ReturnType<typeof makeLeadResponse>>(
      (resolve) => {
        resolveFetch = resolve;
      },
    );
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(pendingResponse));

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

    await user.click(screen.getByText("Tell me when prices drop for my stack"));
    await user.type(screen.getByLabelText(/Email/), "person@example.com");
    await user.click(screen.getByRole("button", { name: "Save my details" }));

    expect(await screen.findByText("Saving your details...")).not.toBeNull();
    expect(
      (
        screen.getByRole("button", { name: "Saving..." }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    resolveFetch(makeLeadResponse(201, { ok: true, emailSent: true }));
    expect(
      await screen.findByText(
        "Your details are saved. The savings summary was sent by email.",
      ),
    ).not.toBeNull();
  });

  it("treats email delivery failure as a saved-lead success", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        makeLeadResponse(201, {
          ok: true,
          emailSent: false,
          note: "Lead saved, but the confirmation email could not be sent.",
        }),
      ),
    );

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

    await user.click(screen.getByText("Tell me when prices drop for my stack"));
    await user.type(screen.getByLabelText(/Email/), "person@example.com");
    await user.click(screen.getByRole("button", { name: "Save my details" }));

    expect(
      await screen.findByText(
        "Lead saved, but the confirmation email could not be sent.",
      ),
    ).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    {
      status: 400,
      body: { ok: false, code: "INVALID_LEAD", error: "Check the email." },
      expected: "Check the email.",
      role: "alert",
    },
    {
      status: 429,
      body: { ok: false, code: "RATE_LIMITED", error: "private details" },
      expected: "Too many submissions. Please wait a minute and try again.",
      role: "alert",
    },
    {
      status: 503,
      body: { ok: false, code: "LEAD_SAVE_FAILED", error: "database detail" },
      expected: "We couldn’t save your details right now. Please try again.",
      role: "alert",
    },
  ])(
    "shows a safe form error for HTTP $status",
    async ({ status, body, expected, role }) => {
      const user = userEvent.setup();
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(makeLeadResponse(status, body)),
      );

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

      await user.click(
        screen.getByText("Tell me when prices drop for my stack"),
      );
      await user.type(screen.getByLabelText(/Email/), "person@example.com");
      await user.click(screen.getByRole("button", { name: "Save my details" }));

      expect((await screen.findByRole(role)).textContent).toContain(expected);
    },
  );

  it("labels negative savings honestly and activates its signup form", async () => {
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
    await user.click(screen.getByText("Tell me when prices drop for my stack"));
    expect(
      (screen.getByLabelText(/Email/) as HTMLInputElement).required,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", { name: "Save my details" }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("renders the lead-capture form without any savings alert", () => {
    render(
      <WorkloadResults
        report={makeReport({
          current: 2_500,
          optimized: 1_000,
          monthlySavings: 1_500,
          annualSavings: 18_000,
          committedCapacity: 0,
          status: "high-savings",
          shouldSurfaceMeterline: false,
        })}
      />,
    );

    expect(
      screen.queryByText("Explore Meterline for committed-capacity savings"),
    ).toBeNull();
    expect(
      screen.queryByText("This workload is already efficient at current prices"),
    ).toBeNull();
    expect(
      screen.getByText("Tell me when prices drop for my stack"),
    ).not.toBeNull();
    expect(
      (screen.getByLabelText(/Email/) as HTMLInputElement).required,
    ).toBe(true);
  });
});
