import { useMemo } from "react";
import pluralize from "pluralize";
import Link from "next-common/components/link";
import {
  PromptTypes,
  ScrollPromptItemWrapper,
} from "next-common/components/scrollPrompt";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { CACHE_KEY } from "next-common/utils/constants";
import { useCookieValue } from "next-common/utils/hooks/useCookieValue";
import { isSameAddress } from "next-common/utils";
import useRegions from "./useRegions";
import { RegionStatus } from "./utils";

export default function CoretimeRegionsAccountPrompt() {
  const address = useRealAddress();
  return address ? <AccountPrompt key={address} address={address} /> : null;
}

function AccountPrompt({ address }) {
  const [visible, setVisible] = useCookieValue(
    CACHE_KEY.coretimeRegionsPromptVisible,
    true,
  );

  if (!visible) return null;

  return (
    <RegionCount
      address={address}
      onClose={() => setVisible(false, { expires: 15 })}
    />
  );
}

function RegionCount({ address, onClose }) {
  const { regions, loading } = useRegions();
  const ownedRegionCount = useMemo(
    () =>
      regions.filter(
        (region) =>
          region.status !== RegionStatus.Expired &&
          isSameAddress(region.owner, address),
      ).length,
    [regions, address],
  );

  if (loading || ownedRegionCount === 0) {
    return null;
  }

  return (
    <ScrollPromptItemWrapper
      prompt={{
        key: CACHE_KEY.coretimeRegionsPromptVisible,
        message: (
          <div>
            Currently there {pluralize("is", ownedRegionCount)}{" "}
            {ownedRegionCount} {pluralize("region", ownedRegionCount)},{" "}
            <Link className="underline" href="/coretime/regions">
              here
            </Link>
          </div>
        ),
        type: PromptTypes.INFO,
        close: onClose,
      }}
    />
  );
}
