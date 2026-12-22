import { SystemClose } from "@osn/icons/subsquare";
import { colorStyle, PromptTypes } from "./scrollPrompt";
import { GreyPanel } from "./styled/containers/greyPanel";
import { CACHE_KEY } from "next-common/utils/constants";
import { useChainSettings } from "next-common/context/chain";
import TreasuryRequestingValue from "./treasuryRequestingValue";
import usePromptVisibility from "next-common/hooks/usePromptVisibility";
import useTreasuryRequesting from "next-common/hooks/useTreasuryRequesting";
import Link from "next-common/components/link";
import { useRouter } from "next/router";
import { useMemo } from "react";

export default function TotalRequestingAssets({ styleType }) {
  const { modules } = useChainSettings();
  const { visible, handleClose } = usePromptVisibility(
    CACHE_KEY.totalRequestingAssets,
    true,
  );

  if (!visible || !modules?.referenda?.displayTreasuryRequesting) return null;

  return (
    <DisplayTotalRequestingAssets styleType={styleType} onClose={handleClose} />
  );
}

function DisplayTotalRequestingAssets({
  onClose,
  styleType = PromptTypes.INFO,
}) {
  const treasury = useTreasuryRequesting();
  if (treasury.loading) return null;
  if (
    treasury.confirmingValue?.isZero() &&
    treasury.requestingValue?.isZero()
  ) {
    return null;
  }

  return (
    <GreyPanel
      className="text14Medium py-2.5 px-4 justify-between"
      style={colorStyle[styleType]}
    >
      <div className="flex flex-wrap items-center gap-x-2">
        <span>Treasury Requesting:</span>
        <RequestingAmounts treasury={treasury} />
        <RelatedReferenda />
      </div>
      <SystemClose
        className="w-5 h-5 flex-shrink-0 ml-2"
        role="button"
        onClick={onClose}
      />
    </GreyPanel>
  );
}

function RequestingAmounts({ treasury }) {
  if (treasury.failed) return <span>Unavailable</span>;

  const { confirmingValuation, requestingValuation, priceLoading } = treasury;
  return (
    <>
      <span>Confirming</span>
      <TreasuryRequestingValue
        valuation={confirmingValuation}
        priceLoading={priceLoading}
      />
      {!requestingValuation.total?.isZero() && (
        <>
          <span>·</span>
          <span>Requesting</span>
          <TreasuryRequestingValue
            valuation={requestingValuation}
            priceLoading={priceLoading}
          />
        </>
      )}
    </>
  );
}

function RelatedReferenda() {
  const router = useRouter();

  const queryString = useMemo(() => {
    const queryParams = {
      is_treasury: true,
      ongoing: true,
    };
    return new URLSearchParams(queryParams).toString();
  }, []);

  if (router.pathname === "/referenda") {
    return null;
  }

  return (
    <>
      <span>·</span>
      <span>
        <Link
          className="font-bold underline"
          href={`/referenda?${queryString}`}
        >
          Check all
        </Link>
        .
      </span>
    </>
  );
}
