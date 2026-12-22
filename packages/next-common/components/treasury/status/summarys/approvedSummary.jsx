import LoadableContent from "next-common/components/common/loadableContent";
import SummaryItem from "next-common/components/summary/layout/item";
import SummaryLabelItem from "next-common/components/summary/polkadotTreasurySummary/common/summaryLabelItem";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import Link from "next-common/components/link";
import Tooltip from "next-common/components/tooltip";

export default function ApprovedSummary({ title, tooltip, href, statistics }) {
  const { total, totalAmount, loading, failed, retry } = statistics;

  return (
    <SummaryItem
      title={
        <div className="flex items-center gap-x-1">
          {title}
          <Tooltip content={tooltip} />
        </div>
      }
    >
      {failed ? (
        <div className="flex gap-x-2 text14Medium">
          Unavailable
          <button
            type="button"
            className="text-theme500 hover:underline"
            onClick={retry}
          >
            Retry
          </button>
        </div>
      ) : (
        <LoadableContent isLoading={loading}>
          <Link href={href} className="text-textPrimary hover:underline">
            {total}
          </Link>
          <div className="!ml-0 flex flex-col gap-y-1">
            <SummaryLabelItem label="Total">
              <ValueDisplay
                className="text-textPrimary"
                prefix="$"
                value={toPrecision(totalAmount)}
                symbol=""
              />
            </SummaryLabelItem>
          </div>
        </LoadableContent>
      )}
    </SummaryItem>
  );
}
