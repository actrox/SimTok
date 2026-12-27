import { describe, expect, it } from "vitest";
import {
  CARD_SOURCE,
  HOST_SOURCE,
  MAX_ERROR_MESSAGE,
  MAX_READOUT_ITEMS,
  isHostMessage,
  makeSeed,
  parseCardMessage,
} from "./messages";

describe("stage message whitelist", () => {
  it("accepts ready/readout/error messages from the card source only", () => {
    expect(parseCardMessage({ source: CARD_SOURCE, type: "ready" })).toEqual({
      source: CARD_SOURCE,
      type: "ready",
    });
    expect(
      parseCardMessage({
        source: CARD_SOURCE,
        type: "readout",
        items: [{ label: "后验", value: "15%" }],
      }),
    ).toEqual({
      source: CARD_SOURCE,
      type: "readout",
      items: [{ label: "后验", value: "15%" }],
    });
    expect(parseCardMessage({ source: "someone-else", type: "ready" })).toBeNull();
    expect(parseCardMessage({ source: CARD_SOURCE, type: "seed", seed: 1 })).toBeNull();
    expect(parseCardMessage(null)).toBeNull();
  });

  it("drops oversized and malformed readouts", () => {
    const items = Array.from({ length: MAX_READOUT_ITEMS + 1 }, (_, i) => ({
      label: "x" + i,
      value: "1",
    }));
    expect(parseCardMessage({ source: CARD_SOURCE, type: "readout", items })).toBeNull();
    expect(
      parseCardMessage({
        source: CARD_SOURCE,
        type: "readout",
        items: [{ label: "x".repeat(41), value: "1" }],
      }),
    ).toBeNull();
    expect(
      parseCardMessage({
        source: CARD_SOURCE,
        type: "readout",
        items: [{ label: "ok", value: 3 }],
      }),
    ).toBeNull();
  });

  it("truncates long error text and rejects empty errors", () => {
    const message = parseCardMessage({
      source: CARD_SOURCE,
      type: "error",
      message: "x".repeat(500),
    });
    expect(message).not.toBeNull();
    if (message && message.type === "error") {
      expect(message.message.length).toBe(MAX_ERROR_MESSAGE);
    }
    expect(parseCardMessage({ source: CARD_SOURCE, type: "error", message: "  " })).toBeNull();
  });

  it("recognises host messages", () => {
    expect(isHostMessage({ source: HOST_SOURCE, type: "seed", seed: 4 })).toBe(true);
    expect(isHostMessage({ source: HOST_SOURCE, type: "pause", paused: true })).toBe(true);
    expect(isHostMessage({ source: HOST_SOURCE, type: "reset" })).toBe(true);
    expect(isHostMessage({ source: HOST_SOURCE, type: "seed", seed: "4" })).toBe(false);
    expect(isHostMessage({ source: "other", type: "reset" })).toBe(false);
  });

  it("derives stable, non-zero seeds", () => {
    expect(makeSeed("simtok.bayes:1")).toBe(makeSeed("simtok.bayes:1"));
    expect(makeSeed("simtok.bayes:1")).toBeGreaterThan(0);
    expect(makeSeed("simtok.bayes:1")).not.toBe(makeSeed("simtok.bayes:2"));
  });
});
