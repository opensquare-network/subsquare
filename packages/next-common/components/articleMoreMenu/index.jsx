import React, { useRef, useState } from "react";
import { useClickAway } from "react-use";
import { useArticleMenu } from "./slot";
import { OptionWrapper } from "next-common/components/internalDropdown/styled";
import { SystemMore } from "@osn/icons/subsquare";
import {
  EditMenuItem,
  ReportMenu,
  LinkOrUnlinkMenu,
} from "next-common/components/articleMoreMenu/common";

export default function ArticleMoreMenu(props) {
  const Menu = useArticleMenu() ?? CommonArticleMoreMenu;
  return <Menu {...props} />;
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
