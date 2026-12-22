import Notification from "./notification";
import { CACHE_KEY } from "next-common/utils/constants";
import { useMemo } from "react";
import Link from "next-common/components/link";
import {
  myMultisigsCountSelector,
  myMultisigsSelector,
} from "next-common/store/reducers/multisigSlice";
import { useSelector } from "react-redux";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useChain, useChainSettings } from "next-common/context/chain";
import { usePathname } from "next/navigation";
import useSubscribeMyActiveMultisigs from "next-common/components/overview/accountInfo/hook/useSubscribeMyActiveMultisigs";

const getNeedApprovalCount = (multisigs, address) => {
  const needApprovalItems = multisigs?.filter((item) => {
    return (
      item.state?.name === "Approving" && !item?.approvals.includes(address)
    );
  });

  return needApprovalItems?.length || 0;
};

function ManageLink({ manageContent }) {
  return (
    <>
      &nbsp;Manage&nbsp;{manageContent}&nbsp;
      <Link className="underline" href={"/account/multisigs"}>
        here
      </Link>
    </>
  );
}

export default function MultisigManageNotification() {
  const realAddress = useRealAddress();
  const chain = useChain();
  const myMultisigsCount =
    useSelector((state) =>
      myMultisigsCountSelector(state, chain, realAddress),
    ) || 0;
  const myMultisigs = useSelector((state) =>
    myMultisigsSelector(state, chain, realAddress),
  );
  const chainSettings = useChainSettings();
  const { items: multisigs = [], total = 0 } = myMultisigs || {};
  const pathname = usePathname();
  const isAccountMultisigPage = pathname.startsWith("/account/multisigs");

  useSubscribeMyActiveMultisigs(isAccountMultisigPage);

  const needApprovalCount = useMemo(() => {
    if (total === 0) {
      return 0;
    }

    return getNeedApprovalCount(multisigs, realAddress);
  }, [multisigs, realAddress, total]);

  const promptContent = useMemo(() => {
    if (
      !chainSettings?.multisigApiPrefix ||
      !myMultisigs ||
      myMultisigsCount === 0
    ) {
      return null;
    }

    const manageContent = myMultisigsCount > 1 ? "them" : "it";
    const transactionContent = myMultisigsCount > 1 ? "multisigs" : "multisig";

    return (
      <Notification cacheKey={CACHE_KEY.multisigManagementPromptVisible}>
        You have {myMultisigsCount} active {transactionContent}, &nbsp;
        {needApprovalCount} &nbsp; of &nbsp;
        {manageContent} need your approval.
        {!isAccountMultisigPage && <ManageLink manageContent={manageContent} />}
      </Notification>
    );
  }, [
    myMultisigsCount,
    myMultisigs,
    needApprovalCount,
    chainSettings,
    isAccountMultisigPage,
  ]);

  return promptContent;
}
