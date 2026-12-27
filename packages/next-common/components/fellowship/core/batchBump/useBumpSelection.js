import { useMemo, useState } from "react";

function sameMember(a, b) {
  return b && a.rank === b.rank && a.status.lastProof === b.status.lastProof;
}

export default function useBumpSelection(members, loading) {
  const byAddress = useMemo(
    () => new Map(members.map((m) => [m.address, m])),
    [members],
  );
  // null means the first list has not loaded. [] is an explicit selection
  // and must survive even if the next refresh brings in new members.
  const [selection, setSelection] = useState(null);
  if (!loading) {
    if (!selection) {
      setSelection({ members: [...byAddress.values()] });
    } else {
      const remaining = selection.members.filter((m) =>
        sameMember(m, byAddress.get(m.address)),
      );
      if (remaining.length !== selection.members.length)
        setSelection({ members: remaining, changed: true });
    }
  }

  const selected = loading ? null : selection?.members;
  const selectedRows = selected?.map((m) => m.address) ?? [];
  function setSelectedRows(update) {
    if (loading) return;
    setSelection((current) => {
      const addresses = current.members.map((m) => m.address);
      const next = typeof update === "function" ? update(addresses) : update;
      return { members: next.map((address) => byAddress.get(address)) };
    });
  }

  function narrow(remaining) {
    // A slow check must never undo a more recent checkbox edit.
    setSelection((current) =>
      current === selection ? { members: remaining, changed: true } : current,
    );
  }

  return {
    selected,
    selectedRows,
    setSelectedRows,
    narrow,
    changed: selection?.changed,
  };
}
