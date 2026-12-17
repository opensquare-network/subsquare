import { usePathname } from "next/navigation";
import { usePageProps } from "next-common/context/page";
import { tryConvertToEvmAddress } from "next-common/utils/mixedChainUtil";
import {
  DepositSourcesProvider,
  useDepositSourcesContext,
  useDepositSourcesCount,
} from "next-common/components/deposits/context/depositSourcesContext";

export function ProfileDepositsProvider({ address, children }) {
  const pathname = usePathname();
  const { id } = usePageProps();
  const maybeEvmAddress = tryConvertToEvmAddress(id);
  const active =
    !!pathname && pathname.startsWith(`/user/${maybeEvmAddress}/deposits`);

  return (
    <DepositSourcesProvider address={address} active={active}>
      {children}
    </DepositSourcesProvider>
  );
}

export function useProfileDeposits() {
  return useDepositSourcesContext();
}

export function useProfileDepositsCount() {
  return useDepositSourcesCount();
}
