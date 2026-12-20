import { useRelationshipRawData } from "next-common/context/relationship";
import Indications from "./indications";
import Relationship from "./relationship";
import { useMemo } from "react";
import useCommonRelationshipNode from "next-common/hooks/useCommonRelationshipNode";
import useDelegatorsRelationshipNode from "next-common/hooks/useDelegatorsRelationshipNode";
import { useContextAddress } from "next-common/context/address";
import RelationshipProvider from "next-common/context/relationship";
import NoRelationshipsTip from "./noRelationshipsTip";
import {
  useRelationshipViewTypeState,
  VIEW_TYPE,
} from "next-common/context/relationship/selectViewType";
import useTransferRelationshipNode from "next-common/hooks/useTransferRelationshipNode";

function RelationshipLoadError() {
  return (
    <div role="alert" className="text14Medium text-textTertiary">
      Failed to load relationship data.
    </div>
  );
}

export function CommonRelationshipContent() {
  const sourceAddress = useContextAddress();
  const { isLoading, failed, nodes, edges } =
    useCommonRelationshipNode(sourceAddress);

  if (failed && !isLoading) {
    return <RelationshipLoadError />;
  }

  return (
    <RelationshipProvider nodes={nodes} edges={edges} isLoading={isLoading}>
      <NoRelationshipsWrapper />
      <Indications />
      <Relationship />
    </RelationshipProvider>
  );
}

export function DelegationRelationshipContent() {
  const sourceAddress = useContextAddress();
  const { isLoading, failed, nodes, edges } =
    useDelegatorsRelationshipNode(sourceAddress);

  if (failed && !isLoading) {
    return <RelationshipLoadError />;
  }

  return (
    <RelationshipProvider nodes={nodes} edges={edges} isLoading={isLoading}>
      <NoRelationshipsWrapper />
      <Indications />
      <Relationship />
    </RelationshipProvider>
  );
}

export function TransferRelationshipContent() {
  const sourceAddress = useContextAddress();

  const { nodes, edges, isLoading } =
    useTransferRelationshipNode(sourceAddress);

  return (
    <RelationshipProvider nodes={nodes} edges={edges} isLoading={isLoading}>
      <NoRelationshipsWrapper />
      <Indications />
      <Relationship />
    </RelationshipProvider>
  );
}

export default function RelationshipContent() {
  const { viewType } = useRelationshipViewTypeState();

  if (viewType === VIEW_TYPE.DELEGATION) {
    return <DelegationRelationshipContent />;
  } else if (viewType === VIEW_TYPE.COMMON) {
    return <CommonRelationshipContent />;
  } else if (viewType === VIEW_TYPE.TRANSFER) {
    return <TransferRelationshipContent />;
  }
  return null;
}

function NoRelationshipsWrapper() {
  const { nodes, edges, isLoading } = useRelationshipRawData();
  const { viewType } = useRelationshipViewTypeState();

  const isNoRelationships = useMemo(() => {
    if (isLoading) {
      return false;
    }

    return nodes?.length === 1 && edges?.length === 0;
  }, [isLoading, nodes, edges]);

  if (!isNoRelationships) {
    return null;
  }

  return <NoRelationshipsTip className="flex-1" type={viewType} />;
}
