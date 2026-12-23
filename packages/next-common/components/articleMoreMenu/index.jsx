import React, { useRef, useState } from "react";
import { useClickAway } from "react-use";
import { usePostResource } from "next-common/context/post";
import { OptionWrapper } from "next-common/components/internalDropdown/styled";
import { SystemMore } from "@osn/icons/subsquare";
import ReferendaArticleMoreMenu from "next-common/components/articleMoreMenu/referendaArticleMoreMenu";
import DiscussionArticleMoreMenu from "next-common/components/articleMoreMenu/discussionArticleMoreMenu";
import TreasuryBountyArticleMoreMenu from "next-common/components/articleMoreMenu/treasuryBountyArticleMoreMenu";
import FellowshipApplicationArticleMoreMenu from "next-common/components/articleMoreMenu/fellowshipApplicationArticleMoreMenu";
import {
  EditMenuItem,
  ReportMenu,
  LinkOrUnlinkMenu,
} from "next-common/components/articleMoreMenu/common";

export default function ArticleMoreMenu(props) {
  const { editing, bounty } = usePostResource()?.capabilities ?? {};
  if (editing?.supportsReferendumAppendants) {
    return <ReferendaArticleMoreMenu {...props} />;
  }
  if (editing?.canDelete) {
    return (
      <DiscussionArticleMoreMenu {...props} canDelete={editing.canDelete} />
    );
  }
  if (bounty?.hasAppendants) {
    return <TreasuryBountyArticleMoreMenu {...props} />;
  }
  if (editing?.getTerminationActions) {
    return (
      <FellowshipApplicationArticleMoreMenu
        {...props}
        getTerminationActions={editing.getTerminationActions}
      />
    );
  }
  return <CommonArticleMoreMenu {...props} />;
}

function CommonArticleMoreMenu({ isAuthor, editable, setIsEdit }) {
  const [show, setShow] = useState(false);
  const ref = useRef();
  useClickAway(ref, () => setShow(false));

  return (
    <div ref={ref} className="relative">
      <SystemMore
        className="w-5 h-5 [&_path]:fill-textTertiary cursor-pointer"
        onClick={() => setShow(!show)}
      />
      <OptionWrapper className={!show && "hidden"}>
        {editable && (
          <EditMenuItem
            onClick={() => {
              setIsEdit(true);
              setShow(false);
            }}
          />
        )}
        {editable && isAuthor && <LinkOrUnlinkMenu setShow={setShow} />}
        <ReportMenu setShow={setShow} />
      </OptionWrapper>
    </div>
  );
}
