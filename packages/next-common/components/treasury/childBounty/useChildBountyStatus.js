import { useEffect, useState } from "react";
import { useContextPapi } from "next-common/context/papi";

export function useChildBountyStatus(parentBountyId, childBountyId) {
  const { api: papi, checkPallet } = useContextPapi();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    setStatus(null);
    if (
      !papi ||
      parentBountyId == null ||
      childBountyId == null ||
      !checkPallet("ChildBounties", "ChildBounties")
    ) {
      return;
    }

    const sub = papi.query.ChildBounties.ChildBounties.watchValue(
      parentBountyId,
      childBountyId,
    ).subscribe({
      next: ({ value }) => setStatus(value?.status ?? null),
      error: () => setStatus(null),
    });

    return () => sub.unsubscribe();
  }, [papi, parentBountyId, childBountyId, checkPallet]);

  return status;
}
