import { expect, it } from "vitest";
import getTrackTitle from "./getTrackTitle";

it("uses the exact origin supplied by the runtime mapping", () => {
  expect(
    getTrackTitle({ id: 12, name: "salp_admin", origin: "SALPAdmin" }),
  ).toBe("[12] Origin: SALPAdmin");
});

it("shows the track name without guessing an unknown origin", () => {
  expect(getTrackTitle({ id: 17, name: "prosperity_emergency" })).toBe(
    "[17] Prosperity Emergency",
  );
  expect(getTrackTitle({ id: 0, origin: null })).toBe("Track #0");
});
