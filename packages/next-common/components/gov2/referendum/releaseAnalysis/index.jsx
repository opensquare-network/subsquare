import React from "react";
import {
  LinkGithub,
  SystemCheck,
  SystemClose,
  SystemInfo,
  SystemWarning,
} from "@osn/icons/subsquare";
import Link from "next-common/components/link";
import Tooltip from "next-common/components/tooltip";
import CopyButton from "next-common/components/copyButton";
import { formatTimeAgo } from "next-common/utils/viewfuncs/formatTimeAgo";
import { cn } from "next-common/utils";
import { getRuntimeUpgradeChainName } from "./chainName";
import { shortHash } from "./shortHash";

const PILL_CLASS =
  "inline-flex items-center gap-x-1 whitespace-nowrap rounded-[10px] px-2 py-0.5 text12Medium";

const TONE_CLASSES = {
  green: "bg-green100 text-green500",
  red: "bg-red100 text-red500",
  orange: "bg-orange100 text-orange500",
  gray: "bg-gray100 text-gray500",
};

function Pill({ tone = "gray", icon: Icon, children }) {
  return (
    <span className={cn(PILL_CLASS, TONE_CLASSES[tone])}>
      {Icon && <Icon width={12} height={12} />}
      {children}
    </span>
  );
}

function countComparisons(comparisons) {
  const countBy = (result) =>
    comparisons.filter((item) => item.result === result).length;

  return {
    total: comparisons.length,
    matched: countBy("match"),
    mismatched: countBy("mismatch"),
    missingAsset: countBy("missing_asset"),
    unknownChain: countBy("unknown_chain"),
  };
}

function getSummary(summary) {
  if (!summary || !summary.total) {
    return null;
  }

  const {
    total,
    matched = 0,
    mismatched = 0,
    missingAsset = 0,
    unknownChain = 0,
  } = summary;

  if (matched === total) {
    return {
      tone: "green",
      icon: SystemCheck,
      text: `All ${total} code hashes match`,
    };
  }

  const parts = [];
  if (matched) {
    parts.push(`${matched} matched`);
  }
  if (mismatched) {
    parts.push(`${mismatched} mismatch${mismatched > 1 ? "es" : ""}`);
  }
  if (missingAsset) {
    parts.push(`${missingAsset} not in release`);
  }
  if (unknownChain) {
    parts.push(`${unknownChain} unknown chain${unknownChain > 1 ? "s" : ""}`);
  }

  if (mismatched) {
    return { tone: "red", icon: SystemClose, text: parts.join(" · ") };
  }
  if (missingAsset || unknownChain) {
    return { tone: "orange", icon: SystemWarning, text: parts.join(" · ") };
  }
  return { tone: "green", icon: SystemCheck, text: parts.join(" · ") };
}

function ReleaseHeader({ runtimeUpgrade }) {
  const { release, runtimeReleaseLink, updatedAt } = runtimeUpgrade;
  const summary = getSummary(runtimeUpgrade.summary);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {summary && (
          <Pill tone={summary.tone} icon={summary.icon}>
            {summary.text}
          </Pill>
        )}
        {updatedAt && (
          <span className="text12Normal text-textTertiary">
            Checked {formatTimeAgo(updatedAt)}
          </span>
        )}
      </div>

      {release?.tag && runtimeReleaseLink && (
        <Link
          href={runtimeReleaseLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text12Medium"
        >
          <span>Release {release.tag}</span>
          {release.owner && release.repo && (
            <span className="text-textTertiary">
              · {release.owner}/{release.repo}
            </span>
          )}
          <LinkGithub width={14} height={14} />
        </Link>
      )}
    </div>
  );
}

function ComparisonBadge({ comparison }) {
  const { result, codeHash, releaseCodeHash, releaseAsset } = comparison;

  if (result === "match") {
    return (
      <Tooltip
        content={`The code hash matches ${
          releaseAsset || "the release artifact"
        }.`}
      >
        <Pill tone="green" icon={SystemCheck}>
          Matched
        </Pill>
      </Tooltip>
    );
  }

  if (result === "mismatch") {
    return (
      <Tooltip
        contentClassName="max-w-[360px]"
        content={
          <div className="space-y-1 break-all">
            <div>{`Call authorizes ${codeHash}`}</div>
            <div>
              {releaseAsset ? `Release artifact ${releaseAsset}` : "Release"}{" "}
              {releaseCodeHash ? `has ${releaseCodeHash}` : "has no code hash"}
            </div>
          </div>
        }
      >
        <Pill tone="red" icon={SystemClose}>
          Mismatch
        </Pill>
      </Tooltip>
    );
  }

  if (result === "missing_asset") {
    return (
      <Tooltip
        content={`This release does not contain a runtime for ${getRuntimeUpgradeChainName(
          comparison,
        )}.`}
      >
        <Pill tone="orange" icon={SystemWarning}>
          Not in release
        </Pill>
      </Tooltip>
    );
  }

  return (
    <Tooltip content="The destination chain could not be identified from the call.">
      <Pill tone="gray" icon={SystemInfo}>
        Unknown chain
      </Pill>
    </Tooltip>
  );
}

function ComparisonRow({ comparison }) {
  const chainName = getRuntimeUpgradeChainName(comparison);
  const isMismatch = comparison.result === "mismatch";

  return (
    <div className="py-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="w-full shrink-0 text14Medium text-textPrimary md:w-[150px]">
          {chainName}
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-x-1">
          <Tooltip
            content={comparison.codeHash}
            contentClassName="max-w-[420px] break-all font-mono"
          >
            <span className="font-mono text12Normal text-textSecondary">
              {shortHash(comparison.codeHash)}
            </span>
          </Tooltip>
          <CopyButton copyText={comparison.codeHash} size={14} />
        </div>

        <div className="md:ml-auto">
          <ComparisonBadge comparison={comparison} />
        </div>
      </div>

      {isMismatch && comparison.releaseCodeHash && (
        <div className="mt-1 flex items-center gap-x-1 text12Normal text-red500 md:pl-[162px]">
          <span>Release:</span>
          <Tooltip
            content={comparison.releaseCodeHash}
            contentClassName="max-w-[420px] break-all font-mono"
          >
            <span className="font-mono">
              {shortHash(comparison.releaseCodeHash)}
            </span>
          </Tooltip>
          <CopyButton copyText={comparison.releaseCodeHash} size={12} />
        </div>
      )}
    </div>
  );
}

const STATUS_NOTES = {
  pending: "Release analysis is pending",
  no_preimage: "Waiting for the proposal preimage",
  not_runtime_upgrade: "No runtime upgrade call was found in this proposal",
  invalid_release_url:
    "Unsupported release link, only GitHub release tags are supported",
  release_not_found: "GitHub release not found",
  rate_limited: "GitHub API rate limited, retrying later",
  failed: "Release analysis failed, retrying automatically",
  empty: "No runtime upgrade targets were found in the call",
};

function StatusNote({ status, error }) {
  const message =
    STATUS_NOTES[status] || "Release analysis is not available yet";
  const Icon = ["release_not_found", "rate_limited", "failed"].includes(status)
    ? SystemWarning
    : SystemInfo;

  return (
    <div className="flex items-center gap-2 text12Normal text-textTertiary">
      <Icon width={14} height={14} className="[&_path]:fill-textTertiary" />
      <span>{message}</span>
      {error && (
        <Tooltip content={error} contentClassName="max-w-[360px] break-all">
          <SystemInfo
            width={14}
            height={14}
            className="cursor-pointer [&_path]:fill-textTertiary"
          />
        </Tooltip>
      )}
    </div>
  );
}

export default function RuntimeReleaseAnalysis({ runtimeUpgrade }) {
  if (!runtimeUpgrade) {
    return null;
  }

  const { status, comparisons = [] } = runtimeUpgrade;
  const isDone = status === "done";
  const summary =
    runtimeUpgrade.summary || countComparisons(comparisons);

  return (
    <div className="flex w-full flex-col gap-y-2">
      <ReleaseHeader runtimeUpgrade={{ ...runtimeUpgrade, summary }} />

      {!isDone ? (
        <StatusNote status={status} error={runtimeUpgrade.error} />
      ) : comparisons.length === 0 ? (
        <StatusNote status="empty" />
      ) : (
        <div className="flex flex-col">
          {comparisons.map((comparison, index) => (
            <ComparisonRow
              key={`${comparison.chain}-${comparison.paraId}-${index}`}
              comparison={comparison}
            />
          ))}
        </div>
      )}
    </div>
  );
}
