import { useEffect, useState } from "react";
import { isNil } from "lodash-es";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import { useContextPapi } from "next-common/context/papi";

export default function useSubTreasurySpend(index) {
  const { api: papi, checkPallet } = useContextPapi();
  const [snapshot, setSnapshot] = useState(null);
  const treasuryPallet = useTreasuryPapiPallet();
  const available =
    !!papi && !isNil(index) && checkPallet(treasuryPallet, "Spends");

  useEffect(() => {
    if (!available) {
      setSnapshot(null);
      return;
    }

    // Observe removal at the best block so a payout cannot be repeated while
    // the scanner is still catching up.
    const update = (spend) =>
      setSnapshot({ papi, index, treasuryPallet, spend });
    const sub = papi.query[treasuryPallet].Spends.watchValue(index, {
      at: "best",
    }).subscribe({
      next: ({ value }) => update(value ?? null),
      error: () => update(null),
    });

    return () => sub.unsubscribe();
  }, [available, papi, index, treasuryPallet]);

  const current =
    available &&
    snapshot?.papi === papi &&
    snapshot.index === index &&
    snapshot.treasuryPallet === treasuryPallet;
  return {
    spend: current ? snapshot.spend : null,
    loading: !papi || (available && !current),
  };
}
