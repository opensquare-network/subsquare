import styled from "styled-components";
import { useContext, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useWindowSizeContext } from "next-common/context/windowSize";
import {
  currentNodeSelector,
  nodesSelector,
} from "../../store/reducers/nodeSlice";
import Caret from "../icons/caret";
import { useContextApi } from "next-common/context/api";
import { RpcFailoverContext } from "next-common/context/api/rpcFailover";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import NodeSignalIcon from "./nodeSignalIcon";
import { useClickAway } from "react-use";

const NodeOptions = dynamicClientOnly(() => import("./nodeOptions"));

const Wrapper = styled.div``;

const SmallSelect = styled.button`
  width: 40px;
  height: 40px;
  background-color: var(--neutral100);
  border-width: 1px;
  border-style: solid;
  border-color: var(--neutral400);
  color: var(--textPrimary);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  > img {
    width: 24px;
    height: 24px;
  }
  &:hover {
    border-color: var(--neutral500);
  }
`;

const Select = styled.button`
  width: 100%;
  background-color: var(--neutral100);
  border: 1px solid;
  border-color: var(--neutral400);
  color: var(--textPrimary);
  border-radius: 8px;
  height: 40px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  cursor: pointer;
  font-weight: 500;
  font-size: 14px;
  line-height: 100%;
  > :not(:first-child) {
    margin-left: 8px;
  }
  > div {
    flex-grow: 1;
  }
`;

export default function NodeSwitch({ small }) {
  const [show, setShow] = useState(false);
  const ref = useRef();
  const windowSize = useWindowSizeContext();
  const api = useContextApi();
  const failover = useContext(RpcFailoverContext);
  const currentNode = useSelector(currentNodeSelector);
  const nodes = useSelector(nodesSelector);
  // Saved preferences and the randomized first choice can differ from SSR.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const currentNodeSetting = mounted
    ? nodes.find((node) => node.url === currentNode)
    : nodes[0];

  useClickAway(ref, () => setShow(false));

  useEffect(() => {
    if (small && windowSize.width && windowSize.width <= 768) {
      setShow(false);
    }
  }, [small, windowSize]);

  if (!currentNodeSetting) {
    return null;
  }

  const status = failover?.exhausted
    ? "Failed"
    : api
    ? "Connected"
    : "Connecting";
  const Trigger = small ? SmallSelect : Select;
  const { name, url, delay } = currentNodeSetting;

  return (
    <Wrapper
      className="relative"
      ref={ref}
      onKeyDown={(event) => {
        if (event.key === "Escape") setShow(false);
      }}
    >
      <Trigger
        type="button"
        aria-label={`RPC node ${name}, ${status}`}
        aria-expanded={show}
        title={`${name} (${status})\n${url}`}
        onClick={() => setShow(!show)}
      >
        <NodeSignalIcon delay={status === "Connected" ? delay : null} />
        {!small && (
          <>
            <div>{name}</div>
            <Caret />
          </>
        )}
      </Trigger>
      {show && (
        <NodeOptions
          small={small}
          status={status}
          currentNodeSetting={currentNodeSetting}
          setShow={setShow}
        />
      )}
    </Wrapper>
  );
}
