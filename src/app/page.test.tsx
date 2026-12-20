// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./page";
import { getModelsForProvider } from "@/lib/workload-form";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("plain-English workload intake", () => {
  it("loads inferred values for review and calculates only after form submission", async () => {
    const user = userEvent.setup();
    const anthropicModel = getModelsForProvider("anthropic")[0];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          lines: [
            {
              label: "Support conversations",
              providerId: "anthropic",
              modelId: anthropicModel.id,
              requestsPerMonth: 40_000,
              avgInputTokens: 1_500,
              avgOutputTokens: 350,
              taskType: "chat",
              qualityRequirement: "good enough is fine",
              repeatedPrefixShare: 0.4,
              batchShare: 0,
              inferredFields: ["requestsPerMonth", "taskType"],
            },
          ],
        }),
      }),
    );

    render(<Home />);
    expect(screen.queryByText("Current monthly spend")).toBeNull();

    await user.type(
      screen.getByRole("textbox", { name: "Workload description" }),
      "40,000 support conversations each month",
    );
    await user.click(
      screen.getByRole("button", { name: "Draft from description" }),
    );

    expect(
      await screen.findByText(
        "Draft loaded below. Review or edit the values before calculating savings.",
      ),
    ).not.toBeNull();
    expect(
      document.querySelector('[data-inferred-field="requestsPerMonth"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('[data-inferred-field="taskType"]'),
    ).not.toBeNull();
    expect(screen.queryByText("Current monthly spend")).toBeNull();

    await user.clear(screen.getByLabelText(/Requests \/ month/));
    await waitFor(() => {
      expect(
        document.querySelector('[data-inferred-field="requestsPerMonth"]'),
      ).toBeNull();
    });
    await user.type(screen.getByLabelText(/Requests \/ month/), "50000");
    expect(
      document.querySelector('[data-inferred-field="taskType"]'),
    ).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Calculate savings" }));
    expect(await screen.findByText("Current monthly spend")).not.toBeNull();
  });

  it("keeps manual entry available when the intake endpoint requests fallback", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          code: "AI_DISABLED",
          error: "AI intake is not configured.",
          fallback: "manual",
        }),
      }),
    );

    render(<Home />);
    await user.type(
      screen.getByRole("textbox", { name: "Workload description" }),
      "A support workload",
    );
    await user.click(
      screen.getByRole("button", { name: "Draft from description" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "You can still enter or edit the workload manually below.",
    );
    expect(screen.getAllByLabelText("Provider").length).toBeGreaterThan(0);
    expect(
      (
        screen.getByRole("button", {
          name: "Calculate savings",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
});
