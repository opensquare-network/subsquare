import { describe, expect, it } from "vitest";
import {
  categorizeTracks,
  createTrackItems,
  isOnlyOthersCategory,
  isOthersExceedMax,
  toTrackCategories,
} from ".";

describe("track panel utils", () => {
  const tracks = [
    { id: 0, name: "root", activeCount: 1 },
    { id: 1, name: "unknown_track", activeCount: 2 },
  ];

  it("creates display-ready track items for a fixed route", () => {
    expect(createTrackItems(tracks, "/referenda/tracks")).toEqual([
      {
        id: 0,
        name: "Root",
        activeCount: 1,
        path: "/referenda/tracks/0",
      },
      {
        id: 1,
        name: "Unknown Track",
        activeCount: 2,
        path: "/referenda/tracks/1",
      },
    ]);
  });

  it("creates ambassador track links from an ambassador route", () => {
    expect(createTrackItems([tracks[0]], "/ambassador/tracks")[0].path).toBe(
      "/ambassador/tracks/0",
    );
  });

  it("categorizes known tracks and collects unknown tracks as others", () => {
    const result = categorizeTracks(
      tracks,
      { system: ["Root"], treasury: [], others: [] },
      "/referenda/tracks",
    );

    expect(Object.keys(result)).toEqual(["system", "others"]);
    expect(result.system[0].id).toBe(0);
    expect(result.others[0].id).toBe(1);
  });

  it("detects flattened others layouts", () => {
    expect(isOnlyOthersCategory({ others: [{ id: 1 }] })).toBe(true);
    expect(
      isOnlyOthersCategory({ system: [{ id: 0 }], others: [{ id: 1 }] }),
    ).toBe(false);
    expect(isOthersExceedMax({ others: Array.from({ length: 11 }) }, 10)).toBe(
      true,
    );
  });

  it("converts categorized tracks to an ordered category model", () => {
    const systemItems = [{ id: 0 }];
    const treasuryItems = [{ id: 1 }];

    expect(
      toTrackCategories({ system: systemItems, treasury: treasuryItems }),
    ).toEqual([
      { category: "system", items: systemItems },
      { category: "treasury", items: treasuryItems },
    ]);
  });
});
