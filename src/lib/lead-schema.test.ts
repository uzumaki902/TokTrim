import { describe, expect, it } from "vitest";
import { leadRequestSchema } from "./lead-schema";

const validLead = {
  email: "person@example.com",
};

describe("leadRequestSchema", () => {
  it("accepts valid leads and enforces email and optional-field bounds", () => {
    expect(leadRequestSchema.safeParse(validLead).success).toBe(true);

    const optionalFieldLimits = {
      companyName: 120,
      role: 100,
      monthlySpendBand: 60,
      reportId: 100,
      annualSavingsLabel: 120,
      reportUrl: 2048,
    } as const;

    for (const [field, maxLength] of Object.entries(optionalFieldLimits)) {
      const result = leadRequestSchema.safeParse({
        ...validLead,
        [field]: "x".repeat(maxLength + 1),
      });
      expect(result.success, `${field} length should be bounded`).toBe(false);
    }

    expect(
      leadRequestSchema.safeParse({
        email: `${"a".repeat(246)}@example.com`,
      }).success,
    ).toBe(false);
  });

  it("accepts only credential-free HTTP or HTTPS report links", () => {
    expect(
      leadRequestSchema.safeParse({
        ...validLead,
        reportUrl: "https://toktrim.example/report/token",
      }).success,
    ).toBe(true);

    for (const reportUrl of [
      "javascript:alert(1)",
      "ftp://files.example/report",
      "https://user:password@toktrim.example/report",
    ]) {
      expect(
        leadRequestSchema.safeParse({ ...validLead, reportUrl }).success,
        `${reportUrl} should be rejected`,
      ).toBe(false);
    }
  });
});
