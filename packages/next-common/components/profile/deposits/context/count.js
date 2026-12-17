import { DEPOSIT_QUERY_STATUS } from "./useProfileDepositQuery";

const DEPOSIT_SOURCES = [
  "referenda",
  "fellowship",
  "democracy",
  "treasury",
  "preimage",
  "identity",
  "proxy",
];

function lengthOf(items) {
  return Array.isArray(items) ? items.length : 0;
}

function getReferendaDepositsCount(data) {
  return lengthOf(data?.submissionDeposits) + lengthOf(data?.decisionDeposits);
}

function getTreasuryDepositsCount(data) {
  return (
    lengthOf(data?.proposalDeposits) +
    lengthOf(data?.bountyBonds) +
    lengthOf(data?.bountyCuratorDeposits) +
    lengthOf(data?.tipDeposits)
  );
}

// Only report a count once every source has settled successfully, so the tab
// badge never shows a partial or failed total. Returns null before the
// deposits tab has loaded or while any source is still pending.
export function getProfileDepositsCount(deposits) {
  const sources = DEPOSIT_SOURCES.map((key) => deposits?.[key]);
  if (
    sources.some((source) => source?.status !== DEPOSIT_QUERY_STATUS.SUCCESS)
  ) {
    return null;
  }

  return (
    getReferendaDepositsCount(deposits.referenda.data) +
    getReferendaDepositsCount(deposits.fellowship.data) +
    lengthOf(deposits.democracy.data) +
    getTreasuryDepositsCount(deposits.treasury.data) +
    (deposits.preimage.data?.total ?? 0) +
    (deposits.identity.data?.depositsCount ?? 0) +
    (deposits.proxy.data?.total ?? lengthOf(deposits.proxy.data?.items))
  );
}
