import { useChain, useChainSettings } from "next-common/context/chain";
import useProfileAddress from "../useProfileAddress";
import IdentityTimeline from "next-common/components/identityTimeline";
import ExternalLink from "next-common/components/externalLink";
import { getRelayChain } from "next-common/utils/chain";
import useIdentityTimeline, {
  sortIdentityTimeline,
} from "./useIdentityTimeline";

export { sortIdentityTimeline };

function useIdentityUrl() {
  const chain = useChain();
  const { graphqlApiSubDomain } = useChainSettings();
  if (graphqlApiSubDomain) {
    return `https://${graphqlApiSubDomain}.statescan.io/graphql`;
  } else {
    return `https://${chain}-identity-api.statescan.io/graphql`;
  }
}

export default function ProfileIdentityTimeline() {
  const chain = useChain();
  const relayChain = getRelayChain(chain);
  const address = useProfileAddress();
  const identityApiUrl = useIdentityUrl();
  const { timeline, loading } = useIdentityTimeline(address, identityApiUrl);
  const hasTimeline = timeline && timeline.length > 0;

  return (
    <>
      <IdentityTimeline timelineData={timeline} isLoading={loading} />
      {hasTimeline && (
        <div className="flex w-full justify-end mt-[24px]">
          <ExternalLink
            className="text14Medium text-theme500"
            href={`https://${relayChain}.statescan.io/#/accounts/${address}?sub=identity_timeline&tab=identity`}
          >
            View More
          </ExternalLink>
        </div>
      )}
    </>
  );
}
