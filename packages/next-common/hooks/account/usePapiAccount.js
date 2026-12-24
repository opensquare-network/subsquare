import { useContextPapi } from "next-common/context/papi";
import { useEffect, useMemo, useState } from "react";

export function usePapiAccount(address) {
  const { api, blockHash, checkPallet } = useContextPapi();
  const request = useMemo(() => {
    if (!api || !address) return null;
    const entries = [
      api.query.System.Account,
      checkPallet("Balances", "Locks") && api.query.Balances.Locks,
      checkPallet("Staking", "Ledger") && api.query.Staking.Ledger,
    ];
    return { entries, address, blockHash };
  }, [api, address, blockHash, checkPallet]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!request) return;
    const { entries, address, blockHash } = request;
    let active = true;
    let previous;
    const subscriptions = [];

    function publish(values) {
      if (!active) return;
      // PAPI preserves the value reference when the encoded value is unchanged.
      if (previous?.every((value, i) => value === values[i])) return;
      previous = values;
      const [account, locks, ledger] = values;
      const lockedBalance = (locks ?? []).reduce(
        (max, lock) => (lock.amount > max ? lock.amount : max),
        0n,
      );
      const data = account
        ? { account, lockedBalance, stakingLedger: ledger ?? null }
        : null;
      setResult({ request, data });
    }

    function dispose() {
      active = false;
      subscriptions.splice(0).forEach((sub) => sub.unsubscribe());
    }

    function fail(error) {
      if (!active) return;
      dispose();
      setResult(null);
      console.error("Failed to load account", error);
    }

    if (blockHash) {
      // BlockPapi supplies the pinned hash and only supports one-shot reads.
      Promise.all(
        entries.map((entry) => (entry ? entry.getValue(address) : null)),
      ).then(publish, fail);
    } else {
      // PAPI emits a block even for unchanged values. Join by hash, since a
      // reorg can replace the head at the same height or move it backwards.
      const latest = [];
      entries.forEach((entry, index) => {
        if (!entry || !active) return;
        function receive(event) {
          if (!active) return;
          latest[index] = event;
          const hash = event.block.hash;
          if (
            entries.every((key, i) => !key || latest[i]?.block.hash === hash)
          ) {
            publish(entries.map((_, i) => latest[i]?.value));
          }
        }
        const sub = entry
          .watchValue(address, { at: "best" })
          .subscribe(receive, fail);
        subscriptions.push(sub);
      });
    }
    return dispose;
  }, [request]);

  const data = result?.request === request ? result.data : null;
  return { data, isLoading: data === null };
}
