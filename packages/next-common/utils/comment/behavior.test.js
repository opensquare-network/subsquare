import { describe, expect, it } from "vitest";
import { getCommentBehavior } from "./behavior";
import { detailPageCategory } from "next-common/utils/consts/business/category";

describe("getCommentBehavior", () => {
  it.each([
    [
      detailPageCategory.GOV2_REFERENDUM,
      {
        canSaveDefaultFilter: true,
        mode: "referendum",
        showDownVote: true,
        showDvTag: true,
        voteTagKind: "openGov",
      },
    ],
    [
      detailPageCategory.FELLOWSHIP_REFERENDUM,
      { mode: "discussion", voteTagKind: "fellowship" },
    ],
    [
      detailPageCategory.AMBASSADOR_REFERENDUM,
      { mode: "discussion", voteTagKind: null },
    ],
    [
      detailPageCategory.DEMOCRACY_REFERENDUM,
      { mode: "referendum", voteTagKind: "democracy" },
    ],
    [
      detailPageCategory.POST,
      {
        directPostType: "post",
        isUniversal: false,
        shouldUsePostDataSourceForSima: true,
      },
    ],
    [
      detailPageCategory.PA_POST,
      { isPolkassemblyDiscussion: true, isUniversal: false },
    ],
  ])("preserves legacy behavior for %s", (detailType, expected) => {
    expect(getCommentBehavior(detailType)).toMatchObject(expected);
  });

  it("prefers explicit post resource capabilities", () => {
    expect(
      getCommentBehavior(detailPageCategory.GOV2_REFERENDUM, {
        canSaveDefaultFilter: false,
        mode: "discussion",
        showDownVote: false,
        showDvTag: false,
        voteTagKind: null,
      }),
    ).toMatchObject({
      canSaveDefaultFilter: false,
      mode: "discussion",
      showDownVote: false,
      showDvTag: false,
      voteTagKind: null,
    });
  });
});
