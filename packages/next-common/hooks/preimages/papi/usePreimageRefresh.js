import { useState } from "react";
import { useSelector } from "react-redux";
import { useChainSettings } from "next-common/context/chain";
import { preImagesTriggerSelector } from "next-common/store/reducers/preImagesSlice";
import useSharedPreimageQuery from "../useSharedPreimageQuery";

// Recheck once when the observed best height finalizes, even on a fork.
function waitForFinality(client, signal) {
  return new Promise((resolve) => {
    let target;
    const timer = setTimeout(finish, 30_000);
    const subscription = client.bestBlocks$.subscribe({
      next(blocks) {
        const finalized = blocks.at(-1).number;
        target ??= Math.max(blocks[0].number, finalized + 1);
        if (finalized >= target) finish();
      },
      error() {
        // Fall back to the timeout if the head stream stops.
      },
    });
    signal.addEventListener("abort", finish, { once: true });
    function finish() {
      signal.removeEventListener("abort", finish);
      clearTimeout(timer);
      subscription.unsubscribe();
      resolve();
    }
  });
}

export default function usePreimageRefresh(client) {
  const trigger = useSelector(preImagesTriggerSelector);
  const graphql = useChainSettings().subsquareGraphql?.intime?.preimage;
  const [initial, setInitial] = useState({ client, trigger });
  if (initial.client !== client) setInitial({ client, trigger });

  // Only a new trigger needs a follow-up. GraphQL already schedules retries.
  const key =
    client?.bestBlocks$ && !graphql && initial.trigger !== trigger
      ? `preimage-finality:${trigger}`
      : null;
  const { loading } = useSharedPreimageQuery(client, key, (signal) =>
    waitForFinality(client, signal),
  );
  return loading ? key : trigger;
}
