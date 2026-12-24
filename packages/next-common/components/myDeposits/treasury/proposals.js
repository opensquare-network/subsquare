import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import { TreasuryTag } from "next-common/components/tags/state/treasury";
import normalizeTreasuryProposalListItem from "next-common/utils/viewfuncs/treasury/normalizeProposalListItem";
import { useChain } from "next-common/context/chain";
import { getProposalPostTitleColumn } from "next-common/components/postList/columns/title";
import { getBondBalanceColumn } from "../columns";
import { isNil } from "lodash-es";
import { fetchAndPopulateDetail } from "next-common/components/myDeposits/referenda/fetchAndPopulateDetail";

export function useDepositTreasuryProposalsTab(deposits = []) {
  const chain = useChain();

  return {
    loading: isNil(deposits),
    name: "Proposals",
    activeCount: deposits?.length || 0,
    formatter(item) {
      return normalizeTreasuryProposalListItem(chain, item);
    },
    columns: [
      getProposalPostTitleColumn(),
      getBondBalanceColumn(),
      getPostStatusColumn(TreasuryTag),
    ],
    source: deposits,
    api: {
      fetchData: fetchAndPopulateDetail.bind(
        null,
        deposits,
        "treasuryProposal",
      ),
    },
  };
}
