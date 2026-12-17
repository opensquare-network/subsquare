import {
  getProposalPostTitleColumn,
  getStatusTagColumn,
} from "next-common/components/overview/recentProposals/columns";
import ValueDisplay from "next-common/components/valueDisplay";
import { useChain, useChainSettings } from "next-common/context/chain";
import { toPrecision } from "next-common/utils";
import businessCategory from "next-common/utils/consts/business/category";
import normalizeProposalListItem from "next-common/utils/viewfuncs/democracy/normalizeProposalListItem";
import { fetchAndPopulateDetail } from "next-common/components/myDeposits/referenda/fetchAndPopulateDetail";

export function useDemocracyTableItems(deposits = []) {
  const chain = useChain();
  const { decimals, symbol } = useChainSettings();

  return [
    {
      name: "Public Proposal Deposits",
      activeCount: deposits?.length || 0,
      columns: [
        getProposalPostTitleColumn(),
        {
          name: "Reservation",
          className: "w-40 text-right",
          cellRender(data) {
            return (
              <ValueDisplay
                value={toPrecision(
                  data.depositCount * data.eachDepositValue,
                  decimals,
                )}
                symbol={symbol}
              />
            );
          },
        },
        getStatusTagColumn({ category: businessCategory.democracyProposals }),
      ],
      formatter: (item) => normalizeProposalListItem(chain, item),
      api: {
        fetchData: fetchAndPopulateDetail.bind(null, deposits, "democracy"),
      },
    },
  ];
}
