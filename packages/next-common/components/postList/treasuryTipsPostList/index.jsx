import React from "react";
import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "../../listTitleBar";
import MaybeEmpty from "next-common/components/emptyList";
import businessCategory from "next-common/utils/consts/business/category";
import { ListWrapper } from "../styled";
import PostItem from "./postItem";
import useHasTips from "next-common/hooks/treasury/useHasTips";
import { useChainSettings } from "next-common/context/chain";
import NewTipButton from "next-common/components/treasury/tip/newTipButton";
import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";

export function NewTipButtonExtra() {
  const { hideActionButtons, modules } = useChainSettings();
  const hasTips = useHasTips();

  if (hideActionButtons || modules?.treasury?.tips?.archived || !hasTips) {
    return null;
  }

  return <NewTipButton />;
}

export default function TreasuryTipsPostList({
  title = "List",
  titleCount = null,
  items,
  pagination,
  titleExtra,
}) {
  return (
    <>
      <ListWrapper>
        <ListTitleBar
          title={title}
          link={tipDetailConfig.listPath}
          titleCount={titleCount}
          titleExtra={titleExtra}
        />
        <MaybeEmpty items={items} type={businessCategory.treasuryTips}>
          {items.map((data, index) => (
            <PostItem key={index} data={data} />
          ))}
        </MaybeEmpty>
        <Pagination {...pagination} />
      </ListWrapper>
    </>
  );
}
