import Copyable from "next-common/components/copyable";
import ValueDisplay from "next-common/components/valueDisplay";
import { useChainSettings } from "next-common/context/chain";
import { cn, isSameAddress, toPrecision } from "next-common/utils";
import DetailButton from "next-common/components/detailButton";
import DotSplitter from "next-common/components/dotSplitter";
import UnnoteButton from "./unnoteButton";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import AddressUser from "../user/addressUser";

export function Hash({ hash, proposal, setShowArgumentsDetail }) {
  return (
    <div className="flex justify-between">
      <div className="flex items-center">
        <Copyable
          className="max-md:flex max-md:items-center flex items-center"
          copyText={hash}
        >
          <span
            title={hash}
            className="text14Medium text-textPrimary inline-block w-[96px] truncate"
          >
            {hash}
          </span>
        </Copyable>
      </div>
      <div className="flex items-centers pr-4 max-md:hidden">
        <DetailButton
          disabled={!proposal}
          onClick={() => setShowArgumentsDetail(proposal)}
        />
      </div>
    </div>
  );
}

function UnNote({ hash, status, who, onUnnoteInBlock }) {
  const realAddress = useRealAddress();
  const isMyDeposit = isSameAddress(realAddress, who);
  const isUnrequested = status.toLowerCase() === "unrequested";

  if (!isUnrequested || !isMyDeposit) {
    return null;
  }

  return (
    <>
      <DotSplitter />
      <UnnoteButton hash={hash} onInBlock={onUnnoteInBlock} />
    </>
  );
}

export function Deposit({
  hash,
  deposit,
  status,
  onUnnoteInBlock,
  right = false,
}) {
  const { symbol, decimals } = useChainSettings();
  const { who, amount } = deposit;

  return (
    <div className="flex flex-col">
      <AddressUser add={who} maxWidth={128} />
      <div
        className={cn(
          "flex ml-[28px] text-textSecondary text-[12px]",
          right && "justify-end",
        )}
      >
        <ValueDisplay
          className="whitespace-nowrap"
          value={toPrecision(amount, decimals)}
          symbol={symbol}
        />
        <UnNote
          hash={hash}
          status={status}
          who={who}
          onUnnoteInBlock={onUnnoteInBlock}
        />
      </div>
    </div>
  );
}

export function Proposal({
  proposal,
  proposalError,
  proposalWarning,
  textPreimage,
  setShowArgumentsDetail,
}) {
  if (proposalError) {
    return (
      <span
        className="block truncate text-red500 font-medium"
        title={proposalError}
      >
        {proposalError}
      </span>
    );
  }

  if (proposalWarning) {
    return (
      <span
        className="block truncate text-orange500 font-medium"
        title={proposalWarning}
      >
        {proposalWarning}
      </span>
    );
  }

  if (typeof textPreimage === "string") {
    return (
      <div className="flex min-w-0 max-w-[388px] flex-col overflow-hidden">
        <span
          className="text-textSecondary text-[12px] leading-[16px] truncate"
          title={textPreimage}
        >
          {textPreimage}
        </span>
      </div>
    );
  }

  const { section, method, meta, docs } = proposal || {};
  const doc = meta?.docs[0]?.toJSON() || docs?.[0];

  if (!section || !method) {
    return null;
  }

  return (
    <div className="flex min-w-0 flex-col max-md:overflow-hidden">
      <div>
        <span
          className="block truncate text-textPrimary font-medium leading-[20px] hover:underline cursor-pointer max-md:text-[16px] max-md:leading-[24px]"
          title={`${section}.${method}`}
          onClick={() => setShowArgumentsDetail(proposal)}
        >{`${section}.${method}`}</span>
      </div>
      {doc ? (
        <span
          className="block truncate text-textSecondary text-[12px] leading-[16px] max-md:text-[14px] max-md:leading-[20px]"
          title={doc}
        >
          {doc}
        </span>
      ) : null}
    </div>
  );
}

export function PreimageLoadError({ error }) {
  return (
    <span
      className="block truncate text-red500 font-medium"
      title={error?.message || "Failed to load preimage"}
    >
      Failed to load preimage
    </span>
  );
}

export function PreimageFieldUnavailable() {
  return <span className="text-textTertiary">-</span>;
}

export function Status({ statusName, count }) {
  return (
    <span key="status" className="capitalize text-textTertiary text14Medium">
      {statusName + (count ? `(${count})` : "")}
    </span>
  );
}
