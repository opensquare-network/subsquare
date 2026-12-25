import Announcement from "./announcement";
import { useMyDelegation } from "../../myDelegationContext";
import { useModuleTab } from "next-common/components/profile/votingHistory/common";
import { useUser } from "next-common/context/user";

export default function PublicAnnouncement() {
  const user = useUser();
  const tab = useModuleTab();
  const myDelegation = useMyDelegation();
  return (
    <Announcement
      key={`${tab}:${user?.address}:${user?.proxyAddress}`}
      myDelegation={myDelegation}
    />
  );
}
