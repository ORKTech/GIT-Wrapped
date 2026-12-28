import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatHourLabel,
  formatNumber,
  formatSigned,
  rarityMeta,
} from "./format";

describe("format utilities", () => {
  it("formats signed numbers correctly", () => {
    expect(formatSigned(42)).toBe("+42");
    expect(formatSigned(-7)).toBe("-7");
    expect(formatSigned(0)).toBe("0");
  });

  it("formats bytes cleanly", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.00 MB");
  });

  it("formats 24h labels into 12h clock", () => {
    expect(formatHourLabel("00:00")).toBe("12:00 AM");
    expect(formatHourLabel("09:00")).toBe("9:00 AM");
    expect(formatHourLabel("12:00")).toBe("12:00 PM");
    expect(formatHourLabel("23:00")).toBe("11:00 PM");
  });

  it("formats numbers and rarity labels", () => {
    expect(formatNumber(1234)).toContain("1");
    expect(rarityMeta("legendary").label).toBe("Legendary");
    expect(rarityMeta("common").label).toBe("Common");
  });
});
