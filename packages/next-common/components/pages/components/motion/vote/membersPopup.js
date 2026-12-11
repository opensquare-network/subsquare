import Popup from "next-common/components/popup/wrapper/Popup";
import { LoadingContent } from "next-common/components/popup/loadingContent";
import NoDataStatusBox from "next-common/components/popup/noDataStatusBox";
import { GreyPanel } from "next-common/components/styled/containers/greyPanel";
import AddressUser from "next-common/components/user/addressUser";
import { useCollectivePallet } from "next-common/context/collective";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import { useEffect, useState } from "react";
import styled from "styled-components";

const Description = styled.p`
  color: var(--textTertiary);
  font-size: 14px;
  line-height: 20px;
`;

const Members = styled(GreyPanel)`
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
`;

function useMembersAtConditionalBlock(pallet) {
  const api = useConditionalContextApi();
  const apiError = useConditionalContextApiError();
  const [state, setState] = useState({ members: null, error: null });

  useEffect(() => {
    if (!api || apiError) {
      return;
    }

    const queryMembers = api.query?.[pallet]?.members;
    if (!queryMembers) {
      setState({ members: null, error: new Error("Members not found") });
      return;
    }

    let cancelled = false;
    setState({ members: null, error: null });
    queryMembers()
      .then((result) => {
        if (!cancelled) {
          setState({ members: result?.toJSON?.() ?? [], error: null });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ members: null, error });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [api, apiError, pallet]);

  return {
    members: state.members,
    error: apiError || state.error,
    loading: !apiError && !state.error && !Array.isArray(state.members),
  };
}

function MembersContent({ historical, snapshot, description }) {
  const pallet = useCollectivePallet();
  const { members, loading, error } = useMembersAtConditionalBlock(pallet);

  return (
    <>
      <Description>
        {description ||
          (historical
            ? snapshot === "start"
              ? "Membership at the block where this motion was proposed. The end block is unavailable."
              : "Membership at the block where this motion ended."
            : "Current membership for this ongoing motion.")}
      </Description>
      <LoadingContent isLoading={loading}>
        {error ? (
          <NoDataStatusBox text="Members are unavailable from the configured RPC" />
        ) : !Array.isArray(members) ? (
          <NoDataStatusBox text="Members are unavailable at this block" />
        ) : members.length === 0 ? (
          <NoDataStatusBox text="No members" />
        ) : (
          <Members>
            {members.map((member) => (
              <AddressUser
                key={member}
                add={member}
                className="text14Medium text-textPrimary"
              />
            ))}
          </Members>
        )}
      </LoadingContent>
    </>
  );
}

export default function MembersPopup({
  membersLabel,
  historical = false,
  snapshot = "current",
  description,
  ...props
}) {
  const title = membersLabel
    ? membersLabel.charAt(0).toUpperCase() + membersLabel.slice(1)
    : "Members";

  return (
    <Popup title={title} {...props}>
      <MembersContent
        historical={historical}
        snapshot={snapshot}
        description={description}
      />
    </Popup>
  );
}
