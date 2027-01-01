import useColumns from "next-common/components/styledList/useColumns";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import { useState } from "react";
import useOldPreimage from "next-common/hooks/useOldPreimageNew";
import useOldPreimagePapi from "next-common/hooks/useOldPreimagePapiNew";
import usePreimage from "next-common/hooks/usePreimageNew";
import usePreimagePapi from "next-common/hooks/usePreimagePapiNew";
import { useChainSettings } from "next-common/context/chain";
import { useDispatch, useSelector } from "react-redux";
import {
  incPreImagesTrigger,
  preImagesTriggerSelector,
} from "next-common/store/reducers/preImagesSlice";
import FieldLoading from "next-common/components/icons/fieldLoading";
import ScrollerX from "next-common/components/styled/containers/scrollerX";
import DataList from "next-common/components/dataList";
import {
  Deposit,
  Hash,
  Proposal,
  Status,
  PreimageLoadError,
  PreimageFieldUnavailable,
} from "./fields";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";

const PreimageDetailPopup = dynamicPopup(() => import("./preImageDetailPopup"));

function useCreatePreimageRow(
  hash,
  preimage,
  isStatusLoaded,
  isBytesLoaded,
  setShowArgumentsDetail,
  error,
) {
  const dispatch = useDispatch();
  const triggerUpdate = useSelector(preImagesTriggerSelector);
  const deposit = preimage?.ticket || preimage?.deposit;

  const row = [
    <Hash
      key="hash"
      hash={hash}
      proposal={preimage.proposal}
      setShowArgumentsDetail={setShowArgumentsDetail}
    />,
    error ? (
      <PreimageLoadError key="proposal" error={error} />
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
    ),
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
          triggerUpdate={triggerUpdate}
        />
      )
    ) : (
      <FieldLoading />
    ),
    error ? (
      <PreimageFieldUnavailable />
    ) : isStatusLoaded ? (
      preimage.proposalLength?.toNumber()?.toLocaleString()
    ) : (
      <FieldLoading />
    ),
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
    ),
  ];

  row.key = hash;

  return row;
}

function PreimageRow({ DataListItem, hash, setShowArgumentsDetail }) {
  const { enablePapi } = useChainSettings();

  return enablePapi ? (
    <PapiPreimageRow
      DataListItem={DataListItem}
      hash={hash}
      setShowArgumentsDetail={setShowArgumentsDetail}
    />
  ) : (
    <LegacyPreimageRow
      DataListItem={DataListItem}
      hash={hash}
      setShowArgumentsDetail={setShowArgumentsDetail}
    />
  );
}

function LegacyPreimageRow({ DataListItem, hash, setShowArgumentsDetail }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] = usePreimage(hash);
  const row = useCreatePreimageRow(
    hash,
    preimage,
    isStatusLoaded,
    isBytesLoaded,
    setShowArgumentsDetail,
    error,
  );
  return <DataListItem row={row} />;
}

function PapiPreimageRow({ DataListItem, hash, setShowArgumentsDetail }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] =
    usePreimagePapi(hash);
  const row = useCreatePreimageRow(
    hash,
    preimage,
    isStatusLoaded,
    isBytesLoaded,
    setShowArgumentsDetail,
    error,
  );
  return <DataListItem row={row} />;
}

function OldPreimageRow({ DataListItem, hash, setShowArgumentsDetail }) {
  const { enablePapi } = useChainSettings();

  return enablePapi ? (
    <PapiOldPreimageRow
      DataListItem={DataListItem}
      hash={hash}
      setShowArgumentsDetail={setShowArgumentsDetail}
    />
  ) : (
    <LegacyOldPreimageRow
      DataListItem={DataListItem}
      hash={hash}
      setShowArgumentsDetail={setShowArgumentsDetail}
    />
  );
}

function LegacyOldPreimageRow({ DataListItem, hash, setShowArgumentsDetail }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] = useOldPreimage(hash);
  const row = useCreatePreimageRow(
    hash,
    preimage,
    isStatusLoaded,
    isBytesLoaded,
    setShowArgumentsDetail,
    error,
  );
  return <DataListItem row={row} />;
}

function PapiOldPreimageRow({ DataListItem, hash, setShowArgumentsDetail }) {
  const [preimage, isStatusLoaded, isBytesLoaded, error] =
    useOldPreimagePapi(hash);
  const row = useCreatePreimageRow(
    hash,
    preimage,
    isStatusLoaded,
    isBytesLoaded,
    setShowArgumentsDetail,
    error,
  );
  return <DataListItem row={row} />;
}

export default function DesktopList({ data, loading, noDataText }) {
  const [showArgumentsDetail, setShowArgumentsDetail] = useState(null);
  const { columns } = useColumns([
    {
      name: "Hash",
      style: { textAlign: "left", width: "204px", minWidth: 204 },
    },
    {
      name: "Arguments",
      style: { textAlign: "left", minWidth: "388px" },
    },
    {
      name: "Depositor",
      style: { textAlign: "left", width: "160px", minWidth: "160px" },
    },
    {
      name: "Length",
      style: { textAlign: "right", width: "80px", minWidth: "80px" },
    },
    {
      name: "Status",
      style: { textAlign: "right", width: "160px", minWidth: "160px" },
    },
  ]);

  return (
    <SecondaryCard>
      <ScrollerX>
        <DataList
          columns={columns}
          rows={data}
          noDataText={noDataText}
          loading={loading}
          renderItem={(DataListItem, idx, rows) => {
            const {
              data: [hash],
              method,
            } = rows[idx];

            if (method === "requestStatusFor") {
              return (
                <PreimageRow
                  key={hash}
                  DataListItem={DataListItem}
                  hash={hash}
                  setShowArgumentsDetail={setShowArgumentsDetail}
                />
              );
            }

            return (
              <OldPreimageRow
                key={hash}
                DataListItem={DataListItem}
                hash={hash}
                setShowArgumentsDetail={setShowArgumentsDetail}
              />
            );
          }}
        />
      </ScrollerX>
      {showArgumentsDetail && (
        <PreimageDetailPopup
          setShow={() => setShowArgumentsDetail(null)}
          proposal={showArgumentsDetail}
        />
      )}
    </SecondaryCard>
  );
}
