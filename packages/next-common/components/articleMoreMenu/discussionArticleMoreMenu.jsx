import React, { useRef, useState } from "react";
import { OptionWrapper } from "next-common/components/internalDropdown/styled";
import { SystemMore } from "@osn/icons/subsquare";
import { useClickAway } from "react-use";
import {
  EditMenuItem,
  ReportMenu,
  PostDeleteMenu,
  PostHideMenu,
} from "./common";
import useIsAdmin from "next-common/hooks/useIsAdmin";
import { usePost } from "next-common/context/post";
import { useIsPostAuthor } from "next-common/context/post/useIsPostAuthor";

export default function DiscussionArticleMoreMenu({
  editable,
  setIsEdit,
  canDelete,
}) {
  const isAdmin = useIsAdmin();
  const isAuthor = useIsPostAuthor();
  const ref = useRef();
  const [show, setShow] = useState(false);

  useClickAway(ref, () => setShow(false));
  const post = usePost();
  const showDelete = canDelete(post, { editable, isAdmin });
  const canHide = isAuthor || isAdmin;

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
          {showDelete && <PostDeleteMenu setShow={setShow} />}
          {canHide && <PostHideMenu setShow={setShow} />}
          <ReportMenu setShow={setShow} />
        </OptionWrapper>
      }
    </div>
  );
}
