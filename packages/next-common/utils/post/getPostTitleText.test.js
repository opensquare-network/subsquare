import { describe, expect, it } from "vitest";
import getPostTitleText from "./getPostTitleText";

describe("get post title text", () => {
  it("trims a string title", () => {
    expect(getPostTitleText("  A discussion  ")).toBe("A discussion");
  });

  it("returns an empty string for a missing title", () => {
    expect(getPostTitleText(undefined)).toBe("");
    expect(getPostTitleText(null)).toBe("");
  });

  it("returns an empty string for a non-string title", () => {
    expect(getPostTitleText(["a", "b"])).toBe("");
    expect(getPostTitleText(123)).toBe("");
    expect(getPostTitleText({ title: "a" })).toBe("");
  });
});
