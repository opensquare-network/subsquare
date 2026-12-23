import React from "react";
import styled from "styled-components";
import { isNil, startCase } from "lodash-es";
import Tooltip from "next-common/components/tooltip";

const Tag = styled.span`
  padding: 2px 8px;
  border-radius: 10px;
  color: ${(p) => p.fg || "var(--textSecondary)"};
  background-color: ${(p) => p.bg || "var(--neutral200)"};
`;

export default function Gov2TrackTag({ name = "", description }) {
  const makeColorPair = (fg, bg) => ({ fg, bg });

  // NOTE: these colors support dark mode
  const trackColor = {
    root: makeColorPair("#4caf91", "rgba(76, 175, 145, 0.1)"),
  };

  const tagContent = (
    <Tag
      className="text12Medium"
      fg={trackColor[name]?.fg}
      bg={trackColor[name]?.bg}
    >
      {startCase(name)}
    </Tag>
  );

  if (isNil(description)) {
    return tagContent;
  }

  return <Tooltip content={description}>{tagContent}</Tooltip>;
}
