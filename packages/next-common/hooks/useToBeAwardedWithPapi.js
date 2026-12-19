import { useTreasuryPapiPallet } from "next-common/context/treasury";
import { useContextPapi } from "next-common/context/papi";
import { calculateToBeAwarded } from "next-common/utils/treasury/approvals";
import useTreasuryAwards from "./useTreasuryAwards";

async function readAwards({ api, pallet }) {
  const query = api.query[pallet];
  const [approvals, entries] = await Promise.all([
    query.Approvals.getValue(),
    query.Proposals.getEntries(),
  ]);
  const proposals = entries
    .filter(({ value }) => value != null)
    .map(({ keyArgs, value }) => ({
      id: keyArgs[0],
      amount: BigInt(value.value ?? 0),
    }));
  return calculateToBeAwarded(approvals, proposals);
}

export default function useToBeAwardedWithPapi() {
  const { api, checkPallet } = useContextPapi();
  const pallet = useTreasuryPapiPallet();
  const hasStorage =
    checkPallet(pallet, "Approvals") && checkPallet(pallet, "Proposals");
  return useTreasuryAwards(api, pallet, hasStorage, readAwards);
}
