import React, { useRef, useState } from "react";
import { OptionWrapper } from "next-common/components/internalDropdown/styled";
import { SystemMore } from "@osn/icons/subsquare";

import { useClickAway } from "react-use";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useReferendaAppendantsContext } from "next-common/context/referendaAppendants";
import { usePost } from "next-common/context/post";
import useIsAdmin from "next-common/hooks/useIsAdmin";
import Chains from "next-common/utils/consts/chains";

import {
  EditMenuItem,
  ReportMenu,
  LinkOrUnlinkMenu,
  CancelReferendumMenu,
  KillReferendumMenu,
  AppendReferendaMenu,
  SetRuntimeReleaseLinkMenu,
} from "./common";

export default function ReferendaArticleMoreMenu({
  isAuthor,
  editable,
  setIsEdit,
}) {
  const ref = useRef();
  const [show, setShow] = useState(false);
  const { appendants } = useReferendaAppendantsContext();
  const { newProposalQuickStart: { cancelReferendum, killReferendum } = {} } =
    useChainSettings();
  const chain = useChain();
  const isAdmin = useIsAdmin();
  const post = usePost();

  const trackName =
    post?.onchainData?.trackInfo?.name || post?.trackInfo?.name;
  const canSetRuntimeReleaseLink =
    isAdmin &&
    [Chains.polkadot, Chains.kusama].includes(chain) &&
    trackName === "whitelisted_caller";

  useClickAway(ref, () => setShow(false));

  return (
    <div ref={ref} className="relative">
      <SystemMore
        className="w-5 h-5 [&_path]:fill-textTertiary cursor-pointer"
        onClick={() => setShow(!show)}
      />
      {
        <OptionWrapper className={!show && "hidden"}>
          {editable && (
            <EditMenuItem
              onClick={() => {
                setIsEdit(true);
                setShow(false);
              }}
            />
          )}
          {<AppendReferendaMenu setShow={setShow} />}
          {editable && isAuthor && !appendants?.length && (
            <LinkOrUnlinkMenu setShow={setShow} />
          )}
          {canSetRuntimeReleaseLink && (
            <SetRuntimeReleaseLinkMenu setShow={setShow} />
          )}
          <ReportMenu setShow={setShow} />
          {cancelReferendum && <CancelReferendumMenu setShow={setShow} />}
          {killReferendum && <KillReferendumMenu setShow={setShow} />}
        </OptionWrapper>
      }
    </div>
  );
}
