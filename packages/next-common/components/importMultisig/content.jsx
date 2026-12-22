import { useMemo, useState } from "react";
import { encodeAddress, sortAddresses } from "@polkadot/util-crypto";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useConnectedAccount } from "next-common/context/connectedAccount";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useExplorerMultisigHistory from "next-common/hooks/multisig/useExplorerMultisigHistory";
import SecondaryButton from "next-common/lib/button/secondary";
import { useMultisigAccounts } from "../multisigs/context/multisigAccountsContext";
import ImportMultisigEmpty from "./empty";
import Loading from "../loading";
import MultisigSelect from "./multisigSelect";
import ImportSubmit from "./importSubmit";

const PAGE_SIZE = 10;

export default function ImportMultisigContent({ onClose }) {
  const address = useRealAddress();
  const chain = useChain();
  const signer = useConnectedAccount();

  return (
    <ImportHistory
      key={`${chain}:${address}:${signer?.address}`}
      address={address}
      chain={chain}
      onClose={onClose}
    />
  );
}

function ImportHistory({ address, chain, onClose }) {
  const [page, setPage] = useState(1);
  const { loading, items, total, error, retry } = useExplorerMultisigHistory(
    chain,
    address,
    page,
    PAGE_SIZE,
  );
  const { multisigs, isLoading, failed, refresh } = useMultisigAccounts();

  if (error || failed) {
    return (
      <div className="flex flex-col items-center gap-2">
        Failed to load multisig accounts.
        <SecondaryButton
          onClick={() => {
            if (error) retry();
            if (failed) refresh();
          }}
        >
          Retry
        </SecondaryButton>
      </div>
    );
  }

  if (loading || isLoading) {
    return (
      <div className="flex items-center justify-center">
        <Loading className="w-4 h-4" size={24} />
      </div>
    );
  }

  if (!address || !items?.length) return <ImportMultisigEmpty />;

  return (
    <ImportPage
      key={page}
      items={items}
      multisigs={multisigs}
      page={page}
      setPage={setPage}
      total={total}
      onClose={onClose}
    />
  );
}

function getOptions(items, multisigs, ss58Format) {
  function format(address) {
    try {
      return encodeAddress(address, ss58Format);
    } catch {
      return null;
    }
  }

  const imported = new Set(
    multisigs.map((item) => format(item.multisigAddress)),
  );
  // sortAddresses re-encodes addresses. Keep the original records for signing.
  const records = new Map();
  for (const item of items) {
    const value = format(item?.address);
    if (value && !records.has(value)) records.set(value, item);
  }
  return sortAddresses([...records.keys()], ss58Format)
    .map((value) => ({
      value,
      multisig: records.get(value),
      disabled: imported.has(value),
    }))
    .sort((a, b) => Number(a.disabled) - Number(b.disabled));
}

function ImportPage({ items, multisigs = [], page, setPage, total, onClose }) {
  const { ss58Format } = useChainSettings();
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const list = useMemo(
    () => getOptions(items, multisigs, ss58Format),
    [items, multisigs, ss58Format],
  );
  const option = list.find((item) => item.value === selected && !item.disabled);
  if (selected && !option) {
    setSelected(null);
    setConfirming(false);
  }

  if (confirming && option) {
    return (
      <ImportSubmit
        onBack={() => setConfirming(false)}
        onClose={onClose}
        selectedMultisig={option.multisig}
      />
    );
  }

  return (
    <MultisigSelect
      list={list}
      selected={option?.value}
      setSelected={setSelected}
      onContinue={() => option && setConfirming(true)}
      page={page}
      setPage={setPage}
      total={total}
      pageSize={PAGE_SIZE}
    />
  );
}
