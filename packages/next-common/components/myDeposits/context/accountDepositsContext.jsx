import { usePathname } from "next/navigation";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import {
  DepositSourcesProvider,
  useDepositSourcesContext,
  useDepositSourcesCount,
} from "next-common/components/deposits/context/depositSourcesContext";

export default function AccountDepositsProvider({ children }) {
  const address = useRealAddress();
  const pathname = usePathname();
  const active = !!pathname && pathname.startsWith("/account/deposits");

  return (
    <DepositSourcesProvider address={address} active={active}>
      {children}
    </DepositSourcesProvider>
  );
}

export function useMyDeposits() {
  return useDepositSourcesContext();
}

export function useMyDepositsCount() {
  return useDepositSourcesCount();
}
