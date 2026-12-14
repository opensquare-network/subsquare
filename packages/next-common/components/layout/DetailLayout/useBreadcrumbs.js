import { useDetailType, usePageProps } from "next-common/context/page";
import { usePost, usePostResource } from "next-common/context/post";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import hashEllipsis from "next-common/utils/hashEllipsis";
import getAnnouncementBreadcrumbName from "next-common/utils/alliance/announcementBread";

const treasury = { content: "Treasury" };

function getIndexField(chainIndex, pageId) {
  return {
    content: `#${chainIndex ?? pageId}`,
  };
}

function getHashField(chainHash, pageId) {
  if (chainHash) {
    return {
      content: `#${hashEllipsis(chainHash)}`,
    };
  }

  const hash = pageId?.split("_").pop();
  if (hash) {
    return {
      content: `#${hashEllipsis(hash)}`,
    };
  }

  return null;
}

export default function useBreadcrumbs({ track } = {}) {
  const type = useDetailType();
  const post = usePost();
  const resource = usePostResource();
  const { id } = usePageProps();
  const getResourceBreadcrumbs = resource?.capabilities?.getBreadcrumbs;

  if (getResourceBreadcrumbs) {
    return getResourceBreadcrumbs(post, { id, track });
  }

  if (detailPageCategory.POST === type) {
    return [
      {
        content: "Discussions",
        path: "/discussions",
      },
      {
        content: "#" + post?.postUid,
      },
    ];
  } else if (detailPageCategory.PA_POST === type) {
    return [
      {
        content: "Polkassembly",
        path: "/polkassembly/discussions",
      },
      {
        content: "#" + post?.polkassemblyId,
      },
    ];
  } else if (detailPageCategory.TREASURY_PROPOSAL === type) {
    return [
      treasury,
      {
        content: "Proposals",
        path: "/treasury/proposals",
      },
      getIndexField(post?.proposalIndex, id),
    ];
  } else if (detailPageCategory.COMMUNITY_TREASURY_PROPOSAL === type) {
    return [
      { content: "Community Treasury" },
      {
        content: "Proposals",
        path: "/community-treasury/proposals",
      },
      getIndexField(post?.proposalIndex, id),
    ];
  } else if (detailPageCategory.TREASURY_SPEND === type) {
    return [
      treasury,
      {
        content: "Spends",
        path: "/treasury/spends",
      },
      getIndexField(post?.index, id),
    ];
  } else if (detailPageCategory.FELLOWSHIP_TREASURY_SPEND === type) {
    return [
      treasury,
      {
        content: "Spends",
        path: "/fellowship/treasury/spends",
      },
      getIndexField(post?.index, id),
    ];
  } else if (detailPageCategory.MULTI_ASSET_CHILD_BOUNTY === type) {
    return [
      treasury,
      {
        content: "Multi-Asset Bounties",
        path: "/treasury/multi-asset-bounties",
      },
      post?.parentBountyId != null
        ? {
            content: `#${post?.parentBountyId}`,
            path: `/treasury/multi-asset-bounties/${post?.parentBountyId}`,
          }
        : null,
      {
        content: "Multi-Asset Child Bounties",
        path: "/treasury/multi-asset-child-bounties",
      },
      getIndexField(post?.index, id),
    ].filter(Boolean);
  } else if (detailPageCategory.MULTI_ASSET_BOUNTY === type) {
    return [
      treasury,
      {
        content: "Multi-Asset Bounties",
        path: "/treasury/multi-asset-bounties",
      },
      getIndexField(post?.bountyIndex, id),
    ];
  } else if (detailPageCategory.TREASURY_BOUNTY === type) {
    return [
      treasury,
      {
        content: "Bounties",
        path: "/treasury/bounties",
      },
      getIndexField(post?.bountyIndex, id),
    ];
  } else if (detailPageCategory.TREASURY_CHILD_BOUNTY === type) {
    return [
      treasury,
      {
        content: "Bounties",
        path: "/treasury/bounties",
      },
      post?.parentBountyId
        ? {
            content: `#${post?.parentBountyId}`,
            path: `/treasury/bounties/${post?.parentBountyId}`,
          }
        : null,
      {
        content: "Child Bounties",
        path: "/treasury/child-bounties",
      },
      getIndexField(post?.index, id),
    ].filter(Boolean);
  } else if (detailPageCategory.TREASURY_TIP === type) {
    return [
      treasury,
      {
        content: "Tips",
        path: "/treasury/tips",
      },
      getHashField(post?.hash, id),
    ].filter(Boolean);
  } else if (detailPageCategory.DEMOCRACY_EXTERNAL === type) {
    return [
      {
        content: "Democracy",
      },
      {
        content: "Externals",
        path: "/democracy/externals",
      },
      getHashField(post?.externalProposalHash, id),
    ];
  } else if (detailPageCategory.DEMOCRACY_REFERENDUM === type) {
    return [
      {
        content: "Democracy",
      },
      {
        content: "Referenda",
        path: "/democracy/referenda",
      },
      getIndexField(post?.referendumIndex, id),
    ];
  } else if (detailPageCategory.DEMOCRACY_PROPOSAL === type) {
    return [
      {
        content: "Democracy",
      },
      {
        content: "Proposals",
        path: "/democracy/proposals",
      },
      getIndexField(post?.proposalIndex, id),
    ];
  } else if (detailPageCategory.ALLIANCE_ANNOUNCEMENT === type) {
    return [
      {
        content: "Alliance",
      },
      {
        content: "Announcements",
        path: "/alliance/announcements",
      },
      {
        content: getAnnouncementBreadcrumbName(id, post),
      },
    ];
  } else if (detailPageCategory.FELLOWSHIP_SALARY_CYCLES === type) {
    return [
      {
        content: "Fellowship",
      },
      {
        content: "Salary Cycles",
        path: "/fellowship/salary",
      },
      {
        content: `#${id}`,
      },
    ];
  } else if (detailPageCategory.SECRETARY_SALARY_CYCLES === type) {
    return [
      {
        content: "Secretary",
      },
      {
        content: "Salary Cycles",
        path: "/secretary/salary",
      },
      {
        content: `#${id}`,
      },
    ];
  } else if (detailPageCategory.CORETIME_SALES === type) {
    return [
      {
        content: "Sales",
        path: "/coretime/sales",
      },
      {
        content: `#${id}`,
      },
    ];
  }

  return null;
}
