import React, { memo } from "react";
import Link from "next-common/components/link";
import styled from "styled-components";
import SubLink from "next-common/components/styled/subLink";

const Anchor = styled(SubLink)`
  padding: 0;
  border: 0;
  background: transparent;
  margin-top: 16px !important;
`;

function MemberLinks({ membersPath, membersLabel, onClick }) {
  if (!membersPath || !membersLabel) {
    return null;
  }

  if (onClick) {
    return (
      <Anchor
        as="button"
        type="button"
        aria-haspopup="dialog"
        onClick={onClick}
        className="text-left"
      >
        Check all {membersLabel}
      </Anchor>
    );
  }

  return (
    <Link href={membersPath} passHref>
      <Anchor>Check all {membersLabel}</Anchor>
    </Link>
  );
}

export default memo(MemberLinks);
