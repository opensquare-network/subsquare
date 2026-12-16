import React from "react";
import AddressAvatar from "next-common/components/user/addressAvatar";
import CollectivesProvider from "next-common/context/collectives/collectives";
import useSubFellowshipCoreMember from "next-common/hooks/fellowship/core/useSubFellowshipCoreMember";
import useSubCollectiveRank from "next-common/hooks/collectives/useSubCollectiveRank";
import CoreFellowshipMemberPromotionPeriod from "next-common/components/collectives/core/member/promotionPeriod";
import CoreFellowshipMemberDemotionPeriod from "next-common/components/collectives/core/member/demotionPeriod";
import useCoreFellowshipParams from "next-common/hooks/fellowship/core/useCoreFellowshipParams";
import { fellowshipApplicationStates } from "next-common/utils/consts/fellowship/application";
import PrimaryButton from "next-common/lib/button/primary";
import FellowshipRank from "../rank";
import IdentityInfo from "./identityInfo";
import Induct from "./induct";

function MemberPeriod({ member, rank }) {
  const { params, isLoading } = useCoreFellowshipParams();
  if (isLoading || !params) return null;
  return (
    <div className="flex gap-4">
      <CoreFellowshipMemberDemotionPeriod
        {...member}
        rank={rank}
        params={params}
      />
      {rank > 0 && (
        <CoreFellowshipMemberPromotionPeriod
          {...member}
          rank={rank}
          params={params}
        />
      )}
    </div>
  );
}

function ApplicantCard({ address, rank, children }) {
  return (
    <div className="flex justify-between items-center rounded-lg border border-neutral400 p-4">
      <div className="flex items-center flex-1 min-w-0 gap-4">
        {rank != null && <FellowshipRank rank={rank} />}
        <AddressAvatar address={address} size={40} />
        <IdentityInfo address={address} />
      </div>
      {children}
    </div>
  );
}

function InductedApplicant({ address }) {
  const { member, isLoading } = useSubFellowshipCoreMember(address);
  const { rank, loading } = useSubCollectiveRank(address);
  return (
    <ApplicantCard address={address} rank={rank}>
      {!isLoading && !loading && member && rank != null ? (
        <MemberPeriod member={member} rank={rank} />
      ) : (
        <PrimaryButton size="small" disabled>
          Inducted
        </PrimaryButton>
      )}
    </ApplicantCard>
  );
}

export default function Applicant({ address, status }) {
  return (
    <CollectivesProvider>
      <div className="flex flex-col gap-4">
        <span className="text14Bold text-textPrimary">Applicant</span>
        {status === fellowshipApplicationStates.Inducted ? (
          <InductedApplicant address={address} />
        ) : (
          <ApplicantCard address={address}>
            {status === fellowshipApplicationStates.New && (
              <Induct address={address} />
            )}
          </ApplicantCard>
        )}
      </div>
    </CollectivesProvider>
  );
}
