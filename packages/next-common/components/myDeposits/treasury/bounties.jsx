import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import { BountyTag } from "next-common/components/tags/state/treasury";
import { useChain } from "next-common/context/chain";
import { getProposalPostTitleColumn } from "next-common/components/postList/columns/title";
import { getBondBalanceColumn } from "../columns";
import normalizeBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeBountyListItem";
import { useMemo, useState } from "react";
import { EmptyList } from "next-common/utils/constants";
import { backendApi } from "next-common/services/nextApi";
import { isNil } from "lodash-es";
import CheckableTag from "next-common/components/tags/checkable";

async function fetchBounties(deposits) {
  const items = await Promise.all(
    deposits.map(async (deposit) => {
      const { result } = await backendApi.fetch(
        `treasury/bounties/${deposit.proposalIndex}`,
      );
      return { ...result, ...deposit };
    }),
  );
  return { result: { items, total: items.length } };
}

function useBountyDetails(deposits) {
  // Both groups share one table. Keep each request until its own input changes.
  return useMemo(() => {
    let request;
    return () => {
      if (!request) {
        request = fetchBounties(deposits).catch((error) => {
          request = null;
          throw error;
        });
      }
      return request;
    };
  }, [deposits]);
}

async function emptyDetails() {
  return { result: EmptyList };
}

export function useDepositTreasuryBountiesTab(
  bountyBonds = [],
  bountyCuratorDeposits = [],
) {
  const chain = useChain();
  const loading = isNil(bountyBonds) || isNil(bountyCuratorDeposits);
  const bountyActiveCount =
    (bountyBonds?.length || 0) + (bountyCuratorDeposits?.length || 0);
  const subTabs = [
    {
      value: "bounty_deposits",
      label: "Bounty Deposits",
      data: bountyBonds,
      fetchData: useBountyDetails(bountyBonds),
    },
    {
      value: "curator_deposits",
      label: "Curator Deposits",
      data: bountyCuratorDeposits,
      fetchData: useBountyDetails(bountyCuratorDeposits),
    },
  ].filter((subTab) => subTab.data?.length);

  const [selected, setSelected] = useState(subTabs[0]?.value);
  const current = subTabs.find((tab) => tab.value === selected) ?? subTabs[0];
  const subTabActiveValue = current?.value;
  if (selected !== subTabActiveValue) setSelected(subTabActiveValue);

  return {
    loading,
    name: "Bounties",
    activeCount: bountyActiveCount,
    source: subTabs.find((tab) => tab.value === subTabActiveValue)?.data,
    formatter(item) {
      return normalizeBountyListItem(chain, item);
    },
    columns: [
      getProposalPostTitleColumn(),
      getBondBalanceColumn(),
      getPostStatusColumn(BountyTag),
    ],
    api: { fetchData: current?.fetchData ?? emptyDetails },
    tableHead: (
      <div className="flex items-center gap-x-2 mb-4">
        {subTabs.map((subTab) => (
          <CheckableTag
            checked={subTabActiveValue === subTab.value}
            key={subTab.value}
            count={subTab.data.length}
            onClick={() => setSelected(subTab.value)}
          >
            {subTab.label}
          </CheckableTag>
        ))}
      </div>
    ),
  };
}
