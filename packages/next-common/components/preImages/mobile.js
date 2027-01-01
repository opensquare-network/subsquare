import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import React, { useState, useEffect, useRef } from "react";
import usePreimage from "next-common/hooks/usePreimageNew";
import usePreimagePapi from "next-common/hooks/usePreimagePapiNew";
import useOldPreimage from "next-common/hooks/useOldPreimageNew";
import useOldPreimagePapi from "next-common/hooks/useOldPreimagePapiNew";
import { useChainSettings } from "next-common/context/chain";
import { useDispatch } from "react-redux";
import { incPreImagesTrigger } from "next-common/store/reducers/preImagesSlice";
import FieldLoading from "../icons/fieldLoading";
import {
  Deposit,
  Hash,
  Proposal,
  Status,
  PreimageLoadError,
  PreimageFieldUnavailable,
} from "./fields";
import tw from "tailwind-styled-components";
import DetailButton from "../detailButton";
import dynamicPopup from "next-common/lib/dynamic/popup";
import Loading from "next-common/components/loading";
import { cn } from "next-common/utils";
import { FixedSizeList } from "react-window";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";

const PreimageDetailPopup = dynamicPopup(() => import("./preImageDetailPopup"));

const FieldName = tw.span`text-textTertiary`;

function PreimageItemComp({ hash, index }) {
  const { enablePapi } = useChainSettings();

  return enablePapi ? (
    <PapiPreimageItemComp hash={hash} index={index} />
  ) : (
    <LegacyPreimageItemComp hash={hash} index={index} />
  );
}

function LegacyPreimageItemComp({ hash, index }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] = usePreimage(hash);
  return (
    <Item
      hash={hash}
      preimage={preimage}
      isStatusLoaded={isStatusLoaded}
      isBytesLoaded={isBytesLoaded}
      error={error}
      index={index}
    />
  );
}

function PapiPreimageItemComp({ hash, index }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] =
    usePreimagePapi(hash);
  return (
    <Item
      hash={hash}
      preimage={preimage}
      isStatusLoaded={isStatusLoaded}
      isBytesLoaded={isBytesLoaded}
      error={error}
      index={index}
    />
  );
}

function OldPreimageItemComp({ hash, index }) {
  const { enablePapi } = useChainSettings();

  return enablePapi ? (
    <PapiOldPreimageItemComp hash={hash} index={index} />
  ) : (
    <LegacyOldPreimageItemComp hash={hash} index={index} />
  );
}

function LegacyOldPreimageItemComp({ hash, index }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] = useOldPreimage(hash);
  return (
    <Item
      hash={hash}
      preimage={preimage}
      isStatusLoaded={isStatusLoaded}
      isBytesLoaded={isBytesLoaded}
      error={error}
      index={index}
    />
  );
}

function PapiOldPreimageItemComp({ hash, index }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] =
    useOldPreimagePapi(hash);
  return (
    <Item
      hash={hash}
      preimage={preimage}
      isStatusLoaded={isStatusLoaded}
      isBytesLoaded={isBytesLoaded}
      error={error}
      index={index}
    />
  );
}
const PreimageItem = React.memo(PreimageItemComp);
const OldPreimageItem = React.memo(OldPreimageItemComp);

function Item({ hash, preimage, isStatusLoaded, isBytesLoaded, error, index }) {
  const dispatch = useDispatch();
  const [showArgumentsDetail, setShowArgumentsDetail] = useState(null);
  const deposit = preimage?.ticket || preimage?.deposit;

  return (
    <>
      <PreimageMobileListItemTemplate
        title={
          error ? (
            <PreimageLoadError error={error} />
          ) : isBytesLoaded ? (
            <Proposal
              key="proposal"
              proposal={preimage.proposal}
              proposalError={preimage.proposalError}
              proposalWarning={preimage.proposalWarning}
              setShowArgumentsDetail={setShowArgumentsDetail}
            />
          ) : (
            <FieldLoading />
          )
        }
        titleExtra={
          <DetailButton
            disabled={!preimage.proposal}
            onClick={() => setShowArgumentsDetail(preimage.proposal)}
          />
        }
        status={
          error ? (
            <PreimageFieldUnavailable />
          ) : isStatusLoaded ? (
            preimage.statusName && (
              <Status
                key="status"
                statusName={preimage.statusName}
                count={preimage.count}
              />
            )
          ) : (
            <FieldLoading />
          )
        }
        hash={
          <Hash
            key="hash"
            hash={hash}
            proposal={preimage.proposal}
            setShowArgumentsDetail={setShowArgumentsDetail}
          />
        }
        depositBalance={
          error ? (
            <PreimageFieldUnavailable />
          ) : isStatusLoaded ? (
            deposit && (
              <Deposit
                key="deposit"
                deposit={deposit}
                hash={hash}
                count={preimage.count}
                status={preimage.statusName}
                onUnnoteInBlock={() => {
                  dispatch(incPreImagesTrigger());
                  dispatch(
                    newSuccessToast(
                      "Preimage unnoted. Data will be refreshed in seconds.",
                    ),
                  );
                }}
                right
              />
            )
          ) : (
            <FieldLoading />
          )
        }
        length={
          error ? (
            <PreimageFieldUnavailable />
          ) : isStatusLoaded ? (
            <span className="text-textPrimary">
              {preimage.proposalLength?.toNumber()?.toLocaleString()}
            </span>
          ) : (
            <FieldLoading />
          )
        }
        index={index}
      />

      {showArgumentsDetail && (
        <PreimageDetailPopup
          setShow={() => setShowArgumentsDetail(null)}
          proposal={showArgumentsDetail}
        />
      )}
    </>
  );
}

function NoDataText({ text }) {
  return (
    <SecondaryCard className="flex justify-center">
      <div className="text14Medium text-textTertiary inline-flex items-center">
        {text}
      </div>
    </SecondaryCard>
  );
}

function TableLoading() {
  return (
    <SecondaryCard>
      <div className="flex w-full justify-center p-[8px]">
        <Loading size={20} />
      </div>
    </SecondaryCard>
  );
}

export default function MobileList({ data, loading, noDataText }) {
  const listRef = useRef();

  useEffect(() => {
    if (listRef.current && data?.length) {
      listRef.current?.scrollTo(0, 0);
    }
  }, [data]);

  if (loading) {
    return <TableLoading />;
  }

  if (data?.length === 0) {
    return <NoDataText text={noDataText} />;
  }

  const Row = ({ index, style }) => {
    const {
      data: [hash],
      method,
    } = data[index];
    return (
      <div style={style}>
        {method === "requestStatusFor" ? (
          <PreimageItem key={hash} hash={hash} index={index} />
        ) : (
          <OldPreimageItem key={hash} hash={hash} index={index} />
        )}
      </div>
    );
  };

  const itemSize = 210;
  const itemCount = data?.length || 0;
  const listHeight = itemCount >= 3 ? 680 : itemCount * itemSize;

  return (
    <SecondaryCard>
      <FixedSizeList
        height={listHeight}
        itemCount={itemCount}
        itemSize={itemSize}
        width="100%"
        ref={listRef}
      >
        {Row}
      </FixedSizeList>
    </SecondaryCard>
  );
}

export function PreimageMobileListItemTemplate({
  title,
  titleExtra,
  status,
  hash,
  depositBalance,
  length,
  index,
}) {
  return (
    <div
      className={cn(
        "flex flex-col py-[16px] gap-[12px] text14Medium",
        index === 0 ? "" : "border-t border-neutral300",
      )}
    >
      <div className="flex flex-col gap-[12px]">
        <div className="flex justify-between gap-[24px]">
          {title}
          <div>{titleExtra}</div>
        </div>
        <div className="flex justify-end">{status}</div>
      </div>
      <div className="flex flex-col gap-[4px]">
        <div className="flex justify-between">
          <FieldName>Hash</FieldName>
          {hash}
        </div>
        <div className="flex justify-between">
          <FieldName>Deposit Balance</FieldName>
          {depositBalance}
        </div>
        <div className="flex justify-between">
          <FieldName>Length</FieldName>
          {length}
        </div>
      </div>
    </div>
  );
}
