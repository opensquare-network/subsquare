import { describe, expect, it } from "vitest";
import { listPageCategory } from "../../utils/consts/business/category";
import getListPageProperties, { getListPageType } from "./list";

describe("list page properties", () => {
  it.each([
    ["/ambassador/referenda", listPageCategory.AMBASSADOR_REFERENDA],
    ["/ambassador/tracks/1", listPageCategory.AMBASSADOR_REFERENDA],
    ["/ambassador/tracks/1?page=2", listPageCategory.AMBASSADOR_REFERENDA],
    ["/fellowship/tracks/3", listPageCategory.FELLOWSHIP_REFERENDA],
    ["/referenda/tracks/2", listPageCategory.REFERENDA],
  ])("maps %s to %s", (url, expected) => {
    expect(getListPageType(url)).toBe(expected);
  });

  it("adds the ambassador list page type to track route properties", () => {
    expect(
      getListPageProperties({ resolvedUrl: "/ambassador/tracks/1" }),
    ).toEqual({
      isList: true,
      listPageType: listPageCategory.AMBASSADOR_REFERENDA,
    });
  });
});
