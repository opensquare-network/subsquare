import { detailColumn } from "./detailColumn";
import getReferendumStatusColumn from "next-common/components/postList/columns/referendumStatus";
import { getProposalPostTitleColumn } from "next-common/components/postList/columns/title";
import { useChainSettings } from "next-common/context/chain";
import normalizeGov2ReferendaListItem from "next-common/utils/gov2/list/normalizeReferendaListItem";
import {
  getDecisionDepositRefundColumn,
  getDepositColumn,
  getSubmissionDepositRefundColumn,
} from "./columns";
import { fetchAndPopulateDetail } from "next-common/components/myDeposits/referenda/fetchAndPopulateDetail";

export function getReferendaDepositCommonColumns(decimals, symbol) {
  return [
    detailColumn(getProposalPostTitleColumn(), normalizeGov2ReferendaListItem),
    getDepositColumn({ decimals, symbol }),
    detailColumn(
      getReferendumStatusColumn(),
      normalizeGov2ReferendaListItem,
      true,
    ),
  ];
}

export function useReferendaTableItems(
  submissionDeposits = [],
  decisionDeposits = [],
) {
  const { decimals, symbol } = useChainSettings();
  return [
    {
      name: "Submission Deposits",
      activeCount: submissionDeposits?.length || 0,
      formatter: normalizeGov2ReferendaListItem,
      columns: [
        ...getReferendaDepositCommonColumns(decimals, symbol),
        getSubmissionDepositRefundColumn({ pallet: "referenda" }),
      ],
      source: submissionDeposits,
      api: {
        fetchData: fetchAndPopulateDetail.bind(null, submissionDeposits),
      },
    },
    {
      name: "Decision Deposits",
      activeCount: decisionDeposits?.length || 0,
      formatter: normalizeGov2ReferendaListItem,
      columns: [
        ...getReferendaDepositCommonColumns(decimals, symbol),
        getDecisionDepositRefundColumn({ pallet: "referenda" }),
      ],
      source: decisionDeposits,
      api: {
        fetchData: fetchAndPopulateDetail.bind(null, decisionDeposits),
      },
    },
  ];
}
