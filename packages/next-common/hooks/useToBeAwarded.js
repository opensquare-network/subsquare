import { useTreasuryPallet } from "next-common/context/treasury";
import { useContextApi } from "next-common/context/api";
import { calculateToBeAwarded } from "next-common/utils/treasury/approvals";
import useTreasuryAwards from "./useTreasuryAwards";

async function readAwards({ api, pallet }) {
  const query = api.query[pallet];
  const [approvals, entries] = await Promise.all([
    query.approvals(),
    query.proposals.entries(),
  ]);
  const proposals = entries
    .filter(([, proposal]) => !proposal.isNone)
    .map(([key, proposal]) => ({
      id: key.args[0].toNumber(),
      amount: proposal.value.value.toBigInt(),
    }));
  return calculateToBeAwarded(approvals.toJSON(), proposals);
}

export default function useToBeAwarded() {
  const api = useContextApi();
  const pallet = useTreasuryPallet();
  const query = api?.query?.[pallet];
  const hasStorage = !!(query?.approvals && query?.proposals);
  return useTreasuryAwards(api, pallet, hasStorage, readAwards);
}
