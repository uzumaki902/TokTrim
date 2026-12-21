import { z } from "zod";

const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform((value) => value || undefined)
    .optional();

const reportUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z
    .string()
    .trim()
    .max(2048)
    .url("Report URL must be a valid HTTP or HTTPS URL.")
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          parsed.username.length === 0 &&
          parsed.password.length === 0
        );
      } catch {
        return false;
      }
    }, "Report URL must be a valid HTTP or HTTPS URL.")
    .optional(),
);

export const leadRequestSchema = z
  .object({
    email: z.string().trim().max(254).email("Enter a valid email address."),
    companyName: optionalText(120),
    role: optionalText(100),
    monthlySpendBand: optionalText(60),
    reportId: optionalText(100),
    annualSavingsLabel: optionalText(120),
    reportUrl,
  })
  .strict();

export type LeadRequest = z.infer<typeof leadRequestSchema>;
