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
      "You can continue editing it manually below.",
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

  it.each([
    ["AI_TIMEOUT", "timed out"],
    ["AI_PROVIDER_ERROR", "could not process this workload"],
    ["RATE_LIMITED", "temporarily rate-limited"],
    ["DAILY_SPEND_CAP_REACHED", "daily spending limit"],
    ["SPEND_LEDGER_UNAVAILABLE", "safety limits are temporarily unavailable"],
  ])("shows a safe manual fallback for %s", async (code, expectedMessage) => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: code === "RATE_LIMITED" ? 429 : 503,
        json: async () => ({
          code,
          error: "Bearer secret-key; stack trace: private details",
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
    expect(alert.textContent).toContain(expectedMessage);
    expect(alert.textContent).toContain("Your existing workload has not been changed.");
    expect(alert.textContent).not.toContain("secret-key");
    expect(alert.textContent).not.toContain("stack trace");
    expect(screen.getAllByLabelText("Provider").length).toBeGreaterThan(0);
    expect(screen.queryByText("Current monthly spend")).toBeNull();
  });

  it.each([
    [
      "invalid JSON",
      async () => {
        throw new Error("malformed response");
      },
      "unreadable response",
    ],
    [
      "schema-invalid output",
      async () => ({ lines: [{ label: "invalid" }] }),
      "could not be validated",
    ],
  ])(
    "keeps manual entry available for %s",
    async (_caseName, json, expectedMessage) => {
      const user = userEvent.setup();
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json,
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
      expect(alert.textContent).toContain(expectedMessage);
      expect(alert.textContent).toContain(
        "Your existing workload has not been changed.",
      );
      expect(screen.getAllByLabelText("Provider").length).toBeGreaterThan(0);
      expect(screen.queryByText("Current monthly spend")).toBeNull();
    },
  );

  it("preserves manually edited lines after a network failure", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(
        new Error("network failure containing a private API key"),
      ),
    );

    render(<Home />);
    const labelInput = await screen.findByDisplayValue("Customer support chat");
    await user.clear(labelInput);
    await user.type(labelInput, "My existing manual workload");
    await user.type(
      screen.getByRole("textbox", { name: "Workload description" }),
      "A support workload",
    );
    await user.click(
      screen.getByRole("button", { name: "Draft from description" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("could not be reached");
    expect(alert.textContent).not.toContain("private API key");
    expect(screen.getByDisplayValue("My existing manual workload")).not.toBeNull();
    expect(screen.queryByText("Current monthly spend")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Calculate savings" }));
    expect(await screen.findByText("Current monthly spend")).not.toBeNull();
  });
});
