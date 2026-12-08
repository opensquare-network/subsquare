import { useMemo } from "react";
import ProjectBountiesList from "../projectDetailPopup/bountiesList";
import ProjectChildBountiesList from "../projectDetailPopup/childBountiesList";
import ProjectMultiAssetBountiesList from "../projectDetailPopup/multiAssetBountiesList";
import ProjectMultiAssetChildBountiesList from "../projectDetailPopup/multiAssetChildBountiesList";
import ProjectProposalsList from "../projectDetailPopup/proposalsList";
import ProjectSpendsList from "../projectDetailPopup/spendsList";
import ProjectTipsList from "../projectDetailPopup/tipsList";
import useProjectDetailData from "./useProjectDetailData";

export const TAB_VALUES = {
  proposals: "proposals",
  spends: "spends",
  childBounties: "childBounties",
  tips: "tips",
  bounties: "bounties",
  multiAssetBounties: "multiAssetBounties",
  multiAssetChildBounties: "multiAssetChildBounties",
};

export default function usePopupDetailTabs(projectLists) {
  const data = useProjectDetailData(projectLists);
  const {
    proposals,
    spends,
    childBounties,
    tips,
    bounties,
    multiAssetBounties,
    multiAssetChildBounties,
    proposalsLoading,
    spendsLoading,
    childBountiesLoading,
    tipsLoading,
    bountiesLoading,
    multiAssetBountiesLoading,
    multiAssetChildBountiesLoading,
  } = data;

  const tabs = useMemo(
    () =>
      [
        projectLists.spendList?.length > 0 && {
          value: TAB_VALUES.spends,
          label: "Spends",
          activeCount: projectLists.spendList.length,
          content: (
            <ProjectSpendsList spends={spends} loading={spendsLoading} />
          ),
        },
        projectLists.proposalList?.length > 0 && {
          value: TAB_VALUES.proposals,
          label: "Proposals",
          activeCount: projectLists.proposalList.length,
          content: (
            <ProjectProposalsList
              proposals={proposals}
              loading={proposalsLoading}
            />
          ),
        },
        projectLists.childBountyList?.length > 0 && {
          value: TAB_VALUES.childBounties,
          label: "Child Bounties",
          activeCount: projectLists.childBountyList.length,
          content: (
            <ProjectChildBountiesList
              childBounties={childBounties}
              loading={childBountiesLoading}
            />
          ),
        },
        projectLists.tipList?.length > 0 && {
          value: TAB_VALUES.tips,
          label: "Tips",
          activeCount: projectLists.tipList.length,
          content: <ProjectTipsList tips={tips} loading={tipsLoading} />,
        },
        projectLists.bountyList?.length > 0 && {
          value: TAB_VALUES.bounties,
          label: "Bounties",
          activeCount: projectLists.bountyList.length,
          content: (
            <ProjectBountiesList
              bounties={bounties}
              loading={bountiesLoading}
            />
          ),
        },
        projectLists.multiAssetBountyList?.length > 0 && {
          value: TAB_VALUES.multiAssetBounties,
          label: "Multi-Asset Bounties",
          activeCount: projectLists.multiAssetBountyList.length,
          content: (
            <ProjectMultiAssetBountiesList
              bounties={multiAssetBounties}
              loading={multiAssetBountiesLoading}
            />
          ),
        },
        projectLists.multiAssetChildBountyList?.length > 0 && {
          value: TAB_VALUES.multiAssetChildBounties,
          label: "Multi-Asset Child Bounties",
          activeCount: projectLists.multiAssetChildBountyList.length,
          content: (
            <ProjectMultiAssetChildBountiesList
              childBounties={multiAssetChildBounties}
              loading={multiAssetChildBountiesLoading}
            />
          ),
        },
      ].filter(Boolean),
    [
      projectLists,
      proposals,
      spends,
      childBounties,
      tips,
      bounties,
      multiAssetBounties,
      multiAssetChildBounties,
      proposalsLoading,
      spendsLoading,
      childBountiesLoading,
      tipsLoading,
      bountiesLoading,
      multiAssetBountiesLoading,
      multiAssetChildBountiesLoading,
    ],
  );

  return { ...data, tabs };
}
