import React from "react";
import AddressUser from "next-common/components/user/addressUser";
import KVList from "next-common/components/listInfo/kvList";
import HeightWithTime from "next-common/components/common/block/heightWithTime";
import useTreasurySpendRequest from "next-common/hooks/treasury/spend/useTreasurySpendRequest";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecisionNumber } from "next-common/utils";
import ExternalLink from "next-common/components/externalLink";
import BeneficiaryDetailButton from "next-common/components/pages/components/gov2/business/beneficiaryDetailButton";

function Beneficiary({ beneficiary, beneficiaryLocation, beneficiaryLink }) {
  if (!beneficiary && !beneficiaryLocation) return null;
  return (
    <>
      <span className="text-textTertiary">to</span>
      {beneficiary ? (
        <AddressUser add={beneficiary} />
      ) : (
        <BeneficiaryDetailButton beneficiaryLocation={beneficiaryLocation} />
      )}
      {beneficiaryLink && (
        <ExternalLink href={beneficiaryLink}>
          Check the beneficiary
        </ExternalLink>
      )}
    </>
  );
}

export default function TreasurySpendMetadata({ spend = {} }) {
  const meta = spend?.meta || {};
  const proposer = spend?.proposer;
  const { validFrom, expireAt } = meta;
  const {
    beneficiaryLink,
    amount,
    symbol,
    decimals,
    beneficiary,
    beneficiaryLocation,
  } = useTreasurySpendRequest(spend?.extracted);

  const data = [["Id", `#${spend?.index}`]];
  if (proposer) {
    data.push(["Proposer", <AddressUser add={proposer} key="proposer" />]);
  }
  if (symbol) {
    data.push([
      "Request",
      <div
        key="request"
        className="flex flex-wrap gap-[8px] items-center text14Medium text-textPrimary"
      >
        <ValueDisplay
          value={toPrecisionNumber(amount, decimals)}
          symbol={symbol}
        />
        <Beneficiary
          beneficiaryLink={beneficiaryLink}
          beneficiary={beneficiary}
          beneficiaryLocation={beneficiaryLocation}
        />
      </div>,
    ]);
  }
  if (validFrom != null) {
    data.push([
      "Valid From",
      <HeightWithTime height={validFrom} key="valid-from" />,
    ]);
  }
  if (expireAt != null) {
    data.push([
      "Expire At",
      <HeightWithTime height={expireAt} key="expire-at" />,
    ]);
  }

  return <KVList title="Metadata" data={data} showFold />;
}
