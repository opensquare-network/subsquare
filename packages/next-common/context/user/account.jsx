import { useSubAccount } from "next-common/hooks/account/useSubAccount";
import { extractAccountInfo } from "next-common/utils/account/extractAccountInfo";
import useQueryExistentialDeposit from "next-common/utils/hooks/chain/useQueryExistentialDeposit";
import { useContext, useMemo } from "react";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { Context } from "./context";

export default function UserAccountProvider({ children, address = "" }) {
  const connectedAddress = useRealAddress();
  const realAddress = address || connectedAddress;

  if (!realAddress) {
    return (
      <Context.Provider value={{ data: null, isLoading: false }}>
        {children}
      </Context.Provider>
    );
  }

  return <AccountProvider address={realAddress}>{children}</AccountProvider>;
}

function AccountProvider({ address, children }) {
  const { data, isLoading } = useSubAccount(address);
  const existentialDeposit = useQueryExistentialDeposit();
  const info = useMemo(() => {
    if (!data) {
      return null;
    }
    return extractAccountInfo(data, existentialDeposit);
  }, [data, existentialDeposit]);
  return (
    <Context.Provider value={{ isLoading, info }}>{children}</Context.Provider>
  );
}

export function useUserAccountInfo() {
  return useContext(Context);
}
