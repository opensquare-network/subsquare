import PopupWithSigner from "next-common/components/popupWithSigner";
import PopupContent from "next-common/components/fellowship/core/batchBump/popupContent";
import TitleSuffix from "next-common/components/titleSuffix";
import { useDemotionExpiredCandidates } from "../../context/hooks/expired";
import { useContextCoreMembers } from "../../context/coreMembers";

export default function CandidateBatchBumpPopup(props) {
  const { members, isLoading } = useDemotionExpiredCandidates();
  const { fetch } = useContextCoreMembers();

  return (
    <PopupWithSigner
      title={
        <span>
          Offboard Candidates
          <TitleSuffix suffix={members?.length} />
        </span>
      }
      {...props}
    >
      <PopupContent
        expiredMembers={members}
        isLoading={isLoading}
        onInBlock={fetch}
        onFinalized={fetch}
      />
    </PopupWithSigner>
  );
}
