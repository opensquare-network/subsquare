import React from "react";
import styled from "styled-components";
import Flex from "next-common/components/styled/flex";

const Wrapper = styled(Flex)`
  justify-content: center;
  border: 1px solid var(--neutral300);
  border-radius: 12px;
  padding: 24px;
  font-style: normal;
  font-weight: normal;
  font-size: 14px;
  text-align: center;
  background: var(--neutral100);
  color: var(--textTertiary);
`;

export function EmptyList({ message = "No data available" }) {
  return <Wrapper className="shadow-100">{message}</Wrapper>;
}

export function MaybeEmptyReferenda({
  items = [],
  filtered,
  showEmpty = true,
  children,
}) {
  if (items.length) return children;
  if (!showEmpty) return null;

  return (
    <EmptyList
      message={
        filtered ? "No referenda match your filters" : "No referenda found"
      }
    />
  );
}

export default function MaybeEmpty({ items = [], message, children }) {
  return items.length ? children : <EmptyList message={message} />;
}
