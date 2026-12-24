import { describe, expect, it } from "vitest";
import { getReferendaDelegatesQuery } from "./referendaDelegatesQuery";

describe("getReferendaDelegatesQuery", () => {
  it("preserves unrelated query keys while resetting page and changing sort", () => {
    expect(
      getReferendaDelegatesQuery(
        { page: "4", sort: "votes", tab: "activity", view: "grid" },
        "participation",
      ),
    ).toEqual({ tab: "activity", view: "grid", sort: "participation" });
  });

  it("removes sort when the default sort is selected", () => {
    expect(
      getReferendaDelegatesQuery(
        { page: "2", sort: "participation", tab: "activity" },
        "",
      ),
    ).toEqual({ tab: "activity" });
  });
});
