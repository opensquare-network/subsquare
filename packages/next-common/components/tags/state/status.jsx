import React from "react";
import { ClosedTag, MotionTag } from "./styled";

export default function StatusTag({ Tag, value, link, args }) {
  if (!value) return null;
  if (link) {
    return (
      <MotionTag>
        <a href={link}>{value}</a>
      </MotionTag>
    );
  }
  return Tag ? (
    <Tag state={value} args={args} />
  ) : (
    <ClosedTag>{value}</ClosedTag>
  );
}
