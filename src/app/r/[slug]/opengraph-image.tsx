import { ImageResponse } from "next/og";
import { getPublicReportSnapshot } from "@/lib/public-reports-db";

export const alt = "TokTrim LLM workload savings estimate";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type OpenGraphImageProps = {
  params: Promise<{ slug: string }>;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.abs(value));
}

function OpenGraphCard({
  monthlySavings,
  annualSavings,
}: {
  monthlySavings: number | null;
  annualSavings: number | null;
}) {
  const isAvailable = monthlySavings !== null && annualSavings !== null;
  const monthlyLabel =
    monthlySavings !== null && monthlySavings < 0
      ? "projected monthly cost increase"
      : "projected monthly savings";
  const annualLabel =
    annualSavings !== null && annualSavings < 0
      ? "projected annual cost increase"
      : "projected annual savings";

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 76px",
        backgroundColor: "#0b1220",
        color: "#f8fafc",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <div
          style={{
            width: "14px",
            height: "14px",
            borderRadius: "999px",
            backgroundColor: "#38bdf8",
          }}
        />
        <div
          style={{
            color: "#bae6fd",
            fontSize: "24px",
            fontWeight: 700,
            letterSpacing: "3px",
          }}
        >
          TOKTRIM · SHARED ESTIMATE
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div
          style={{
            color: "#cbd5e1",
            fontSize: "30px",
            fontWeight: 500,
          }}
        >
          {isAvailable ? monthlyLabel : "LLM workload cost estimate"}
        </div>
        <div
          style={{
            color: isAvailable ? "#7dd3fc" : "#f8fafc",
            fontSize: isAvailable ? "92px" : "78px",
            fontWeight: 700,
            letterSpacing: "-3px",
            lineHeight: 1.05,
          }}
        >
          {isAvailable ? formatCurrency(monthlySavings) : "Cost clarity"}
        </div>
        {isAvailable ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              color: "#cbd5e1",
              fontSize: "26px",
              fontWeight: 500,
            }}
          >
            {annualLabel}: {formatCurrency(annualSavings)}
          </div>
        ) : (
          <div
            style={{
              color: "#cbd5e1",
              fontSize: "26px",
              fontWeight: 500,
            }}
          >
            Compare models and optimization levers for your workload.
          </div>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div style={{ color: "#94a3b8", fontSize: "22px" }}>
          Deterministic estimates · toktrim
        </div>
        <div style={{ color: "#7dd3fc", fontSize: "22px", fontWeight: 600 }}>
          Calculate your own stack
        </div>
      </div>
    </div>
  );
}

export default async function OpenGraphImage({
  params,
}: OpenGraphImageProps): Promise<Response> {
  const { slug } = await params;
  let monthlySavings: number | null = null;
  let annualSavings: number | null = null;

  try {
    const snapshot = await getPublicReportSnapshot(slug);
    if (snapshot) {
      monthlySavings = snapshot.report.totals.monthlySavingsWithMeterline;
      annualSavings = snapshot.report.totals.annualSavingsWithMeterline;
    }
  } catch {
    monthlySavings = null;
    annualSavings = null;
  }

  return new ImageResponse(
    (
      <OpenGraphCard
        monthlySavings={monthlySavings}
        annualSavings={annualSavings}
      />
    ),
    size,
  );
}
