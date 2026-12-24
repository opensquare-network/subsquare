import { detailColumn } from "./detailColumn";
import getReferendumStatusColumn from "next-common/components/postList/columns/referendumStatus";
import { getProposalPostTitleColumn } from "next-common/components/postList/columns/title";
import { useChainSettings } from "next-common/context/chain";
import normalizeFellowshipReferendaListItem from "next-common/utils/gov2/list/normalizeFellowshipReferendaListItem";
import {
  getDecisionDepositRefundColumn,
  getDepositColumn,
  getSubmissionDepositRefundColumn,
} from "./columns";
import { fetchAndPopulateDetail } from "next-common/components/myDeposits/referenda/fetchAndPopulateDetail";

export function getFellowshipDepositCommonColumns(decimals, symbol) {
  return [
    detailColumn(
      getProposalPostTitleColumn(),
      normalizeFellowshipReferendaListItem,
    ),
    getDepositColumn({ decimals, symbol }),
    detailColumn(
      getReferendumStatusColumn(),
      normalizeFellowshipReferendaListItem,
      true,
    ),
  ];
}

export function useFellowshipTableItems(
  submissionDeposits = [],
  decisionDeposits = [],
) {
  const { decimals, symbol } = useChainSettings();

  return [
    {
      name: "Submission Deposits",
      activeCount: submissionDeposits?.length || 0,
      formatter: normalizeFellowshipReferendaListItem,
      columns: [
        ...getFellowshipDepositCommonColumns(decimals, symbol),
        getSubmissionDepositRefundColumn({ pallet: "fellowshipReferenda" }),
      ],
      source: submissionDeposits,
      api: {
        fetchData: fetchAndPopulateDetail.bind(
          null,
          submissionDeposits,
          "fellowshipReferenda",
        ),
      },
    },
    {
      name: "Decision Deposits",
      activeCount: decisionDeposits?.length || 0,
      formatter: normalizeFellowshipReferendaListItem,
      columns: [
        ...getFellowshipDepositCommonColumns(decimals, symbol),
        getDecisionDepositRefundColumn({ pallet: "fellowshipReferenda" }),
      ],
      source: decisionDeposits,
      api: {
        fetchData: fetchAndPopulateDetail.bind(
          null,
          decisionDeposits,
          "fellowshipReferenda",
        ),
      },
    },
  ];
}
