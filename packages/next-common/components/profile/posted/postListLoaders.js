import businessCategory from "next-common/utils/consts/business/category";

const loaders = {
  [businessCategory.fellowship]: () =>
    import("../../postList/fellowshipReferendaPostList"),
  [businessCategory.treasuryBounties]: () =>
    import("../../postList/treasyrybountiesPostList"),
  [businessCategory.treasuryTips]: () =>
    import("../../postList/treasuryTipsPostList"),
  [businessCategory.treasuryProposals]: () =>
    import("../../postList/treasuryProposalsPostList"),
  [businessCategory.openGovReferenda]: () =>
    import("../../postList/referendaPostList"),
  [businessCategory.democracyReferenda]: () =>
    import("../../postList/democracyReferendaPostList"),
  [businessCategory.democracyProposals]: () =>
    import("../../postList/democracyPublicProposalsPostList"),
  [businessCategory.democracyExternals]: () =>
    import("../../postList/democracyExternalProposalsPostList"),
  [businessCategory.councilMotions]: () =>
    import("../../postList/councilMotionsPostList"),
  [businessCategory.tcProposals]: () =>
    import("../../postList/techCommProposalsPostList"),
  [businessCategory.discussions]: () =>
    import("../../postList/discussionPostList"),
  [businessCategory.polkassemblyDiscussions]: () =>
    import("../../postList/polkassemblyDiscussionPostList"),
};

export function loadPostList({ id, categoryId }, overrides) {
  if (id === "comments") {
    return import("../../commentList");
  }

  const load = overrides?.[categoryId] ?? loaders[categoryId];
  return load ? load() : import("../../postList");
}
