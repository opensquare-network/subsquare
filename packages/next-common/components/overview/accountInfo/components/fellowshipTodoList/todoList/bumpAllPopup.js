import PopupWithSigner from "next-common/components/popupWithSigner";
import PopupContent from "next-common/components/fellowship/core/batchBump/popupContent";
import TitleSuffix from "next-common/components/titleSuffix";
import { useDemotionExpiredMembers } from "../context/hooks/expired";
import { useRefreshCoreMembersWithRank } from "../context/hooks/coreMembers";

export default function BatchBumpPopup(props) {
  const { members, isLoading } = useDemotionExpiredMembers();
  const refresh = useRefreshCoreMembersWithRank();

  return (
    <PopupWithSigner
      title={
        <span>
          Demote Members
          <TitleSuffix suffix={members?.length} />
        </span>
      }
      {...props}
    >
      <PopupContent
        expiredMembers={members}
        isLoading={isLoading}
        onInBlock={refresh}
        onFinalized={refresh}
      />
    </PopupWithSigner>
  );
}
