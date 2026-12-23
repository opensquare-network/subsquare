import React from "react";
import businessCategory from "../../../utils/consts/business/category";
import {
  TreasuryTag,
  TipTag,
  BountyTag,
  ChildBountyTag,
  SpendTag,
  MultiAssetBountyTag,
  MultiAssetChildBountyTag,
} from "./treasury";
import StatusTag from "./status";
import { CollectiveTag } from "./collective";
import {
  DemocracyExternalTag,
  DemocracyProposalTag,
  DemocracyReferendumTag,
} from "./democracy";
import { Gov2ReferendaTag } from "./gov2";
import AnnouncementTag from "./announcement";
import FellowshipApplicationTag from "./fellowshipApplication";

const categoryTagMap = {
  [businessCategory.treasuryProposals]: TreasuryTag,
  [businessCategory.communityTreasuryProposals]: TreasuryTag,
  [businessCategory.treasuryTips]: TipTag,
  [businessCategory.treasuryBounties]: BountyTag,
  [businessCategory.treasuryChildBounties]: ChildBountyTag,
  [businessCategory.multiAssetBounties]: MultiAssetBountyTag,
  [businessCategory.multiAssetChildBounties]: MultiAssetChildBountyTag,
  [businessCategory.councilMotions]: CollectiveTag,
  [businessCategory.communityMotions]: CollectiveTag,
  [businessCategory.tcProposals]: CollectiveTag,
  [businessCategory.allianceMotions]: CollectiveTag,
  [businessCategory.financialMotions]: CollectiveTag,
  [businessCategory.collective]: CollectiveTag,

  [businessCategory.democracyProposals]: DemocracyProposalTag,
  [businessCategory.democracyExternals]: DemocracyExternalTag,
  [businessCategory.democracyReferenda]: DemocracyReferendumTag,
  [businessCategory.openGovReferenda]: Gov2ReferendaTag,
  [businessCategory.fellowship]: Gov2ReferendaTag,
  [businessCategory.allianceAnnouncements]: AnnouncementTag,
  [businessCategory.treasurySpends]: SpendTag,
  [businessCategory.fellowshipTreasurySpends]: SpendTag,
  [businessCategory.fellowshipApplication]: FellowshipApplicationTag,
};

export default function Tag({ category, state, link, args }) {
  return (
    <StatusTag
      Tag={categoryTagMap[category]}
      value={state}
      link={link}
      args={args}
    />
  );
}
