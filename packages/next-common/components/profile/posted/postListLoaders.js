const loaders = {
  "fellowship/fellowshipReferenda": () =>
    import("../../postList/fellowshipReferendaPostList"),
  "treasury/bounties": () => import("../../postList/treasyrybountiesPostList"),
  "treasury/tips": () => import("../../postList/treasuryTipsPostList"),
  "treasury/proposals": () =>
    import("../../postList/treasuryProposalsPostList"),
  "openGov/referenda": () => import("../../postList/referendaPostList"),
  "democracy/referendums": () =>
    import("../../postList/democracyReferendaPostList"),
  "democracy/proposals": () =>
    import("../../postList/democracyPublicProposalsPostList"),
  "democracy/externals": () =>
    import("../../postList/democracyExternalProposalsPostList"),
  "collectives/councilMotions": () =>
    import("../../postList/councilMotionsPostList"),
  "collectives/techCommProposals": () =>
    import("../../postList/techCommProposalsPostList"),
  "discussions/posts": () => import("../../postList/discussionPostList"),
  "discussions/polkassemblyDiscussions": () =>
    import("../../postList/polkassemblyDiscussionPostList"),
};

export function loadPostList(listKey, overrides) {
  if (listKey === "discussions/comments") {
    return import("../../commentList");
  }

  const load = overrides?.[listKey] ?? loaders[listKey];
  return load ? load() : import("../../postList");
}
