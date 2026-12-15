import styled from "styled-components";
import React, { useState } from "react";
import { isAddressInGroup, isSameAddress } from "next-common/utils";
import PrimaryButton from "next-common/lib/button/primary";
import TipperList from "./tipperList";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useOnchainData } from "next-common/context/post";
import { useChainSettings } from "next-common/context/chain";
import { RightBarWrapper } from "next-common/components/layout/sidebar/rightBarWrapper";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";
import dynamicPopup from "next-common/lib/dynamic/popup";
import useCollectiveMembers from "next-common/utils/hooks/collectives/useCollectiveMembers";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { getTipperMembersSnapshot } from "./snapshot";
import { getTipStateLabel } from "next-common/utils/treasury/tip/state";
import useHasTips from "next-common/hooks/treasury/useHasTips";

const CloseTipPopup = dynamicPopup(() => import("./closeTipPopup"));

const RetractTipPopup = dynamicPopup(() => import("./retractTipPopup"));

const EndorsePopup = dynamicPopup(() => import("./endorsePopup"));

const Description = styled.div`
  font-size: 12px;
  line-height: 140%;
  color: var(--textTertiary);
  > span {
    color: var(--theme500);
    cursor: pointer;
  }
  > span.danger {
    color: var(--red500);
  }
`;

function TipActions({ tipHash, finder, closes, members }) {
  const realAddress = useRealAddress();
  const [showEndorsePopup, setShowEndorsePopup] = useState(false);
  const [showCloseTipPopup, setShowCloseTipPopup] = useState(false);
  const [showRetractTipPopup, setShowRetractTipPopup] = useState(false);
  const isMember = isAddressInGroup(realAddress, members);
  const latestHeight = useAhmLatestHeight();
  const tipCanClose =
    closes != null && latestHeight != null && latestHeight >= closes;
  const tipCanRetract = isSameAddress(finder, realAddress);

  let closeTipAction = null;
  if (tipCanClose) {
    closeTipAction = (
      <PrimaryButton
        className="w-full"
        onClick={() => setShowCloseTipPopup(true)}
      >
        Close tip
      </PrimaryButton>
    );
  }

  let retractTipAction = null;
  if (tipCanRetract) {
    retractTipAction = (
      <>
        As a tip proposer, you can{" "}
        <span className="danger" onClick={() => setShowRetractTipPopup(true)}>
          Retract tip
        </span>
      </>
    );
  }

  let action;
  if (isMember) {
    action = (
      <>
        {closeTipAction}
        <PrimaryButton
          className="w-full"
          onClick={() => setShowEndorsePopup(true)}
        >
          Endorse
        </PrimaryButton>
        <Description>{retractTipAction}</Description>
      </>
    );
  } else {
    action = (
      <>
        {closeTipAction}
        <Description>
          Only council members can tip, no account found from the council.{" "}
          <span onClick={() => setShowEndorsePopup(true)}>Still tip</span>
          <br />
          {retractTipAction}
        </Description>
      </>
    );
  }

  return (
    <>
      {action}
      {showEndorsePopup && (
        <EndorsePopup
          tipHash={tipHash}
          onClose={() => setShowEndorsePopup(false)}
        />
      )}
      {showCloseTipPopup && (
        <CloseTipPopup
          tipHash={tipHash}
          onClose={() => setShowCloseTipPopup(false)}
        />
      )}
      {showRetractTipPopup && (
        <RetractTipPopup
          tipHash={tipHash}
          onClose={() => setShowRetractTipPopup(false)}
        />
      )}
    </>
  );
}

function ActiveTipper({ tip, meta, snapshot, hideActionButtons }) {
  const { members } = useCollectiveMembers();
  const hasTips = useHasTips();
  return (
    <>
      <TipperList
        tips={meta?.tips ?? []}
        tippersCount={members?.length ?? tip.tippersCount}
        snapshot={snapshot}
      />
      {!hideActionButtons && hasTips && tip.hash && (
        <TipActions
          tipHash={tip.hash}
          finder={tip.finder}
          closes={meta?.closes}
          members={members}
        />
      )}
    </>
  );
}

export default function Tipper({ meta, finished }) {
  const tip = useOnchainData();
  const { hideActionButtons, modules } = useChainSettings();
  const snapshot = getTipperMembersSnapshot(tip, finished);
  return (
    <RightBarWrapper>
      <MigrationConditionalApiProvider
        indexer={snapshot.indexer}
        requireHistorical={snapshot.historical}
      >
        {finished ? (
          <>
            <TipperList
              tips={meta?.tips ?? []}
              tippersCount={tip.tippersCount}
              snapshot={snapshot}
            />
            {!hideActionButtons && (
              <Description>
                {getTipStateLabel(tip.state) === "Closed"
                  ? "This tip has been closed."
                  : "This tip has ended."}
              </Description>
            )}
          </>
        ) : (
          <ActiveTipper
            tip={tip}
            meta={meta}
            snapshot={snapshot}
            hideActionButtons={
              hideActionButtons || modules?.treasury?.tips?.archived
            }
          />
        )}
      </MigrationConditionalApiProvider>
    </RightBarWrapper>
  );
}
