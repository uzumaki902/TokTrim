import { describe, expect, it } from "vitest";
import { z } from "zod";
import { APP_NAME } from "@/lib/constants";

describe("TokTrim scaffold smoke test", () => {
  it("runs in the Node test environment", () => {
    expect(typeof process.versions.node).toBe("string");
    expect(typeof window).toBe("undefined");
  });

  it("resolves @/* path aliases and runtime dependencies", () => {
    const appName = z.string().min(1).parse(APP_NAME);
    expect(appName).toBe("TokTrim");
  });
});
