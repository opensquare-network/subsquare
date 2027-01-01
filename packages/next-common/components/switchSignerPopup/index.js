import { proxyTypeLabel } from "next-common/utils/proxyType";
import Popup from "../popup/wrapper/Popup";
import { useCallerAddress, useSignerContext } from "../popupWithSigner/context";
import Account from "../account";
import { ArrowRight } from "@osn/icons/subsquare";
import { usePopupOnClose } from "next-common/context/popup";
import { useMyProxied } from "next-common/context/proxy";
import Tooltip from "../tooltip";
import tw from "tailwind-styled-components";
import Loading from "../loading";
import { cn, isSameAddress } from "next-common/utils";
import { noop } from "lodash-es";
import MultiSignerAccounts from "./multiSignerAccounts";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useAccountByAddress from "next-common/hooks/useAccountByAddress";
import WatchOnlyHint from "next-common/components/watchOnly/hint";
import { useIsWatchOnly } from "next-common/context/connectedAccount";

const DisabledAccountItemWrapper = tw.div`
  flex flex-col gap-[12px] p-[12px] pr-[16px]
  bg-neutral200 rounded-[8px]
`;

const AccountItemWrapper = tw.div`
  cursor-pointer
  flex flex-col p-[12px] pr-[16px]
  bg-neutral100 border border-neutral400 hover:border-neutral500 rounded-[8px] group
`;

function AccountDisplayWithArrow({ account }) {
  return (
    <div className="flex gap-[12px] items-center">
      <Account account={account} showFullAddress />
      <ArrowRight
        className={cn(
          "w-[20px] h-[20px]",
          "[&_path]:stroke-textTertiary group-hover:[&_path]:stroke-textSecondary",
        )}
      />
    </div>
  );
}

function AccountDisplay({ account }) {
  return (
    <div className="flex gap-[12px] items-center">
      <Account account={account} showFullAddress />
    </div>
  );
}

function ProxyHint({ proxyType }) {
  return (
    <div
      className={cn(
        "mt-[12px] pt-[12px] pl-[52px]",
        "border-neutral300 border-t",
        "text12Medium text-textSecondary",
      )}
    >
      Proxy type: {proxyTypeLabel(proxyType)}
    </div>
  );
}

function ProxyAccountItem({ disabled, account, proxyType, onClick }) {
  if (disabled) {
    return (
      <DisabledAccountItemWrapper>
        <AccountDisplay account={account} />
        <ProxyHint proxyType={proxyType} />
      </DisabledAccountItemWrapper>
    );
  }

  return (
    <AccountItemWrapper onClick={onClick}>
      <AccountDisplayWithArrow account={account} />
      <ProxyHint proxyType={proxyType} />
    </AccountItemWrapper>
  );
}

function AccountItem({ disabled, account, onClick }) {
  if (disabled) {
    return (
      <DisabledAccountItemWrapper>
        <AccountDisplay account={account} />
      </DisabledAccountItemWrapper>
    );
  }

  return (
    <AccountItemWrapper onClick={onClick}>
      <AccountDisplayWithArrow account={account} />
    </AccountItemWrapper>
  );
}

export function OriginAddress({ selected, onSelect = noop }) {
  const onClose = usePopupOnClose();
  const realAddress = useRealAddress();
  const account = useAccountByAddress(realAddress);
  const isWatchOnly = useIsWatchOnly();

  const disabled = isSameAddress(selected, realAddress);

  return (
    <div className="flex flex-col gap-[12px]">
      <div className="text14Bold text-textPrimary">Connected</div>
      <AccountItem
        disabled={disabled}
        account={account}
        onClick={() => {
          onSelect();
          onClose();
        }}
      />
      {isWatchOnly && <WatchOnlyHint />}
    </div>
  );
}

function ProxyAddress({ disabled, proxyInfo, onClick = noop }) {
  const account = useAccountByAddress(proxyInfo.delegator);

  return (
    <ProxyAccountItem
      disabled={disabled}
      account={account}
      proxyType={proxyInfo.proxyType}
      onClick={onClick}
    />
  );
}

export function ProxiedAccounts({ selected, selectedType, onSelect = noop }) {
  const onClose = usePopupOnClose();
  const { proxies, isLoading } = useMyProxied();

  let proxyList = null;

  if (isLoading) {
    proxyList = (
      <div className="flex justify-center">
        <Loading size={20} />
      </div>
    );
  } else if (!proxies.length) {
    proxyList = (
      <div className="flex justify-center text14Medium text-textTertiary">
        No proxied accounts
      </div>
    );
  } else {
    proxyList = (
      <div className="flex flex-col gap-[12px]">
        {proxies.map((proxy, index) => (
          <ProxyAddress
            key={index}
            proxyInfo={proxy}
            disabled={
              isSameAddress(selected, proxy.delegator) &&
              (!selectedType ||
                proxyTypeLabel(selectedType) ===
                  proxyTypeLabel(proxy.proxyType))
            }
            onClick={() => {
              onSelect(proxy.delegator, proxy.proxyType);
              onClose();
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[12px]">
      <div className="text14Bold text-textPrimary flex items-center gap-1">
        Proxied Accounts{" "}
        <Tooltip content="Delegators who set proxies to the connected account"></Tooltip>
      </div>
      {proxyList}
    </div>
  );
}

export default function SwitchSignerPopup({
  onClose,
  supportedMultisig = true,
}) {
  const { signerAccount, setSelectedProxyAddress, setMultisig } =
    useSignerContext();
  const callerAddress = useCallerAddress();

  return (
    <Popup title="Select Address" onClose={onClose}>
      <div className="flex flex-col gap-[24px]">
        <OriginAddress
          selected={callerAddress}
          onSelect={() => {
            setSelectedProxyAddress();
            setMultisig();
          }}
        />
        <ProxiedAccounts
          selected={callerAddress}
          selectedType={signerAccount.selectedProxyType}
          onSelect={(proxyAddress, type) => {
            setSelectedProxyAddress(
              proxyAddress,
              process.env.NEXT_PUBLIC_CHAIN === "collectives"
                ? type
                : undefined,
            );
            setMultisig();
          }}
        />
        {supportedMultisig && (
          <MultiSignerAccounts
            selected={signerAccount.multisig}
            onSelect={(multisig) => {
              setSelectedProxyAddress();
              setMultisig(multisig);
            }}
          />
        )}
      </div>
    </Popup>
  );
}
