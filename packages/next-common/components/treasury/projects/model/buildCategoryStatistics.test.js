import { describe, expect, it } from "vitest";
import buildCategoryStatistics from "./buildCategoryStatistics";

const labels = {
  wallet: "Wallets",
  explorer: "Explorers",
};

describe("buildCategoryStatistics", () => {
  it("selects requested categories and sorts categories and projects", () => {
    const projects = [
      { id: 1, category: "wallet", fiatAtFinal: "2.5" },
      { id: 2, category: "wallet", fiatAtFinal: "10" },
      { id: 3, category: "explorer", fiatAtFinal: "20" },
      { id: 4, category: "event", fiatAtFinal: "100" },
    ];

    const result = buildCategoryStatistics(projects, labels);

    expect(result.map(({ category }) => category)).toEqual([
      "explorer",
      "wallet",
    ]);
    expect(result[1]).toMatchObject({
      category: "wallet",
      label: "Wallets",
      projects: [projects[1], projects[0]],
    });
    expect(result[1].totalFiat.toString()).toBe("12.5");
  });

  it("keeps requested categories with the same label separate", () => {
    const result = buildCategoryStatistics(
      [
        { category: "multisig_tools", fiatAtFinal: "2" },
        { category: "multisig_tool", fiatAtFinal: "3" },
      ],
      {
        multisig_tools: "Multisig Tools",
        multisig_tool: "Multisig Tools",
      },
    );

    expect(result.map(({ category }) => category)).toEqual([
      "multisig_tool",
      "multisig_tools",
    ]);
  });

  it("does not mutate the input projects", () => {
    const projects = [
      { id: 1, category: "wallet", fiatAtFinal: "1" },
      { id: 2, category: "unknown", fiatAtFinal: "100" },
    ];
    const snapshot = structuredClone(projects);

    buildCategoryStatistics(projects, labels);

    expect(projects).toEqual(snapshot);
  });

  it("returns no categories for missing projects or labels", () => {
    expect(buildCategoryStatistics()).toEqual([]);
    expect(buildCategoryStatistics([], labels)).toEqual([]);
  });
});
