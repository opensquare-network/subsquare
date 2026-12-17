import { describe, expect, it } from "vitest";
import {
  findFirstNonEmptyCategory,
  getCategoryByRoute,
  getCategoryCount,
  getFirstCategoryCount,
  getFirstAvailableCategory,
  getPostedPathname,
  getPostedRoute,
  getSecondCategoryCount,
  resolvePostedCategory,
} from "./categorySelection";

const secondA = { id: "posts", routePath: "discussions" };
const secondB = { id: "comments", routePath: "comments" };
const nestedSecond = {
  id: "polkassemblyDiscussions",
  routePath: "polkassembly/discussions",
};
const firstDiscussions = { id: "discussions", children: [secondA, secondB] };
const firstNested = { id: "nested", children: [nestedSecond] };
const firstOpenGov = {
  id: "openGov",
  children: [
    {
      id: "referenda",
      routePath: "referenda",
      getCount: (overview) => overview?.openGov?.referenda ?? 0,
    },
  ],
  getCount: (overview) => overview?.openGov?.referenda ?? 0,
};
const categories = [firstDiscussions, firstOpenGov, firstNested];

describe("getPostedRoute", () => {
  it("extracts the posted route from asPath including nested paths and queries", () => {
    expect(getPostedRoute({ asPath: "/user/addr/posted/discussions" })).toBe(
      "discussions",
    );
    expect(
      getPostedRoute({
        asPath: "/user/addr/posted/polkassembly/discussions?page=2",
      }),
    ).toBe("polkassembly/discussions");
    expect(getPostedRoute({ asPath: "/user/addr/posted" })).toBe("");
    expect(getPostedRoute({ asPath: "/user/addr/posted/" })).toBe("");
    expect(getPostedRoute({ asPath: "/user/addr" })).toBe("");
  });

  it("falls back to query segments and then the SSR route", () => {
    expect(
      getPostedRoute({
        queryParams: ["addr", "posted", "comments"],
        ssrRoute: "posted/discussions",
      }),
    ).toBe("comments");
    expect(getPostedRoute({ ssrRoute: "posted/discussions" })).toBe(
      "discussions",
    );
    expect(getPostedRoute({ ssrRoute: "" })).toBe("");
  });
});

describe("category lookup and counts", () => {
  it("finds grouped categories by route and returns the first available category", () => {
    expect(getCategoryByRoute("polkassembly/discussions", categories)).toEqual([
      firstNested,
      nestedSecond,
    ]);
    expect(getCategoryByRoute("referenda", categories)).toEqual([
      firstOpenGov,
      firstOpenGov.children[0],
    ]);
    expect(getCategoryByRoute("missing", categories)).toBeNull();
    expect(getCategoryByRoute("", categories)).toBeNull();
    expect(getFirstAvailableCategory(categories)).toEqual([
      firstDiscussions,
      secondA,
    ]);
    expect(getFirstAvailableCategory([])).toBeNull();
  });

  it("computes counts from the overview and category getCount overrides", () => {
    const overview = {
      discussions: { posts: 2, comments: 5 },
      openGov: { referenda: 7 },
    };
    expect(getFirstCategoryCount("discussions", overview)).toBe(7);
    expect(getSecondCategoryCount("discussions", "posts", overview)).toBe(2);
    expect(getCategoryCount(firstDiscussions, secondA, overview)).toBe(2);
    expect(
      getCategoryCount(firstOpenGov, firstOpenGov.children[0], overview),
    ).toBe(7);
    expect(getCategoryCount(firstDiscussions, secondA, {})).toBe(0);
  });

  it("finds the first non-empty category in category order", () => {
    const overview = {
      discussions: { posts: 0, comments: 3 },
      openGov: { referenda: 7 },
    };
    expect(findFirstNonEmptyCategory(categories, overview)).toEqual([
      firstDiscussions,
      secondB,
    ]);
    expect(findFirstNonEmptyCategory(categories, {})).toBeNull();
  });
});

describe("resolvePostedCategory", () => {
  const overview = {
    discussions: { posts: 0, comments: 3 },
    openGov: { referenda: 7 },
  };

  it("uses the matching category for an explicit route", () => {
    expect(
      resolvePostedCategory({
        postedRoute: "referenda",
        categories,
        overview,
      }),
    ).toEqual([firstOpenGov, firstOpenGov.children[0]]);
  });

  it("chooses the first non-empty category when no route is in the URL", () => {
    expect(
      resolvePostedCategory({ postedRoute: "", categories, overview }),
    ).toEqual([firstDiscussions, secondB]);
  });

  it("falls back to the first available category for unknown routes and empty profiles", () => {
    expect(
      resolvePostedCategory({
        postedRoute: "unknown",
        categories,
        overview,
      }),
    ).toEqual([firstDiscussions, secondA]);
    expect(
      resolvePostedCategory({ postedRoute: "", categories, overview: {} }),
    ).toEqual([firstDiscussions, secondA]);
  });

  it("builds the canonical posted pathname", () => {
    expect(getPostedPathname("addr", secondA)).toBe(
      "/user/addr/posted/discussions",
    );
    expect(getPostedPathname("addr", nestedSecond)).toBe(
      "/user/addr/posted/polkassembly/discussions",
    );
  });
});
