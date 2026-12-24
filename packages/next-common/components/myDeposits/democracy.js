import { detailColumn } from "./detailColumn";
import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import { DemocracyProposalTag } from "next-common/components/tags/state/democracy";
import { getProposalPostTitleColumn } from "next-common/components/postList/columns/title";
import ValueDisplay from "next-common/components/valueDisplay";
import { useChain, useChainSettings } from "next-common/context/chain";
import { toPrecision } from "next-common/utils";
import normalizeProposalListItem from "next-common/utils/viewfuncs/democracy/normalizeProposalListItem";
import { fetchAndPopulateDetail } from "next-common/components/myDeposits/referenda/fetchAndPopulateDetail";

export function useDemocracyTableItems(deposits = []) {
  const chain = useChain();
  const formatter = (item) => normalizeProposalListItem(chain, item);
  const { decimals, symbol } = useChainSettings();

  return [
    {
      name: "Public Proposal Deposits",
      activeCount: deposits?.length || 0,
      columns: [
        detailColumn(getProposalPostTitleColumn(), formatter),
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
        detailColumn(
          getPostStatusColumn(DemocracyProposalTag),
          formatter,
          true,
        ),
      ],
      formatter,
      source: deposits,
      api: {
        fetchData: fetchAndPopulateDetail.bind(null, deposits, "democracy"),
      },
    },
  ];
}
