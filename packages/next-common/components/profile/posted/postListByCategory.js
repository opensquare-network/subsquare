import CouncilMotionsPostList from "next-common/components/postList/councilMotionsPostList";
import DemocracyExternalProposalsPostList from "next-common/components/postList/democracyExternalProposalsPostList";
import DemocracyPublicProposalsPostList from "next-common/components/postList/democracyPublicProposalsPostList";
import DemocracyReferendaPostList from "next-common/components/postList/democracyReferendaPostList";
import DiscussionPostList from "next-common/components/postList/discussionPostList";
import FellowshipReferendaPostList from "next-common/components/postList/fellowshipReferendaPostList";
import PolkassemblyDiscussionPostList from "next-common/components/postList/polkassemblyDiscussionPostList";
import ReferendaPostList from "next-common/components/postList/referendaPostList";
import TechCommProposalsPostList from "next-common/components/postList/techCommProposalsPostList";
import TreasuryBountiesPostList from "next-common/components/postList/treasyrybountiesPostList";
import TreasuryProposalsPostList from "next-common/components/postList/treasuryProposalsPostList";
import TreasuryTipsPostList from "next-common/components/postList/treasuryTipsPostList";
import businessCategory from "next-common/utils/consts/business/category";

const postListByCategory = {
  [businessCategory.fellowship]: FellowshipReferendaPostList,
  [businessCategory.treasuryBounties]: TreasuryBountiesPostList,
  [businessCategory.treasuryTips]: TreasuryTipsPostList,
  [businessCategory.treasuryProposals]: TreasuryProposalsPostList,
  [businessCategory.openGovReferenda]: ReferendaPostList,
  [businessCategory.democracyReferenda]: DemocracyReferendaPostList,
  [businessCategory.democracyProposals]: DemocracyPublicProposalsPostList,
  [businessCategory.democracyExternals]: DemocracyExternalProposalsPostList,
  [businessCategory.councilMotions]: CouncilMotionsPostList,
  [businessCategory.tcProposals]: TechCommProposalsPostList,
  [businessCategory.discussions]: DiscussionPostList,
  [businessCategory.polkassemblyDiscussions]: PolkassemblyDiscussionPostList,
};

export default postListByCategory;
