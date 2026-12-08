import { describe, expect, it } from "vitest";
import filterAndSortProjects from "./filterAndSortProjects";

const projects = [
  { name: "Alpha Wallet", category: "wallet", fiatAtFinal: 10 },
  { name: "Beta Event", category: "event", fiatAtFinal: 30 },
  { name: "Alpha Event", category: "event", fiatAtFinal: 20 },
];

describe("filterAndSortProjects", () => {
  it("filters by category and case-insensitive project name", () => {
    expect(
      filterAndSortProjects(projects, { category: "event", name: " ALPHA " }),
    ).toEqual([projects[2]]);
  });

  it("sorts the result without mutating the source projects", () => {
    expect(filterAndSortProjects(projects)).toEqual([
      projects[1],
      projects[2],
      projects[0],
    ]);
    expect(projects.map(({ name }) => name)).toEqual([
      "Alpha Wallet",
      "Beta Event",
      "Alpha Event",
    ]);
  });
});
