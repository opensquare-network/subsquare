import { useEffect, useState } from "react";

export default function useLiveStatus(api, index, finished) {
  const [snapshot, setSnapshot] = useState(null);
  const current =
    snapshot?.api === api && snapshot?.index === index ? snapshot : null;
  const stopped = finished || !!current?.finished;

  useEffect(() => {
    const subscribe = api?.query?.democracy?.referendumInfoOf;
    if (!subscribe || index == null || stopped) return;

    let cancelled = false;
    let unsubscribe;
    function update(optional) {
      if (cancelled || !optional?.isSome) return;
      const info = optional.unwrap();
      if (info.isFinished) {
        setSnapshot({ api, index, finished: info.asFinished.toJSON() });
      } else if (info.isOngoing) {
        setSnapshot({ api, index, ongoing: info.asOngoing.toJSON() });
      }
    }
    async function start() {
      try {
        const stop = await subscribe(index, update);
        if (cancelled) stop?.();
        else unsubscribe = stop;
      } catch (error) {
        if (!cancelled) console.error(error);
      }
    }
    start();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [api, index, stopped]);

  return finished ? null : current;
}
