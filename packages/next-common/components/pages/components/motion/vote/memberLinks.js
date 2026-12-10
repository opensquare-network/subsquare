import React, { memo } from "react";
import Link from "next-common/components/link";
import styled from "styled-components";
import SubLink from "next-common/components/styled/subLink";

const Anchor = styled(SubLink)`
  margin-top: 16px !important;
`;

function MemberLinks({ membersPath, membersLabel }) {
  if (!membersPath || !membersLabel) {
    return null;
  }

  return (
    <Link href={membersPath} passHref>
      <Anchor>Check all {membersLabel}</Anchor>
    </Link>
  );
}

export default memo(MemberLinks);
