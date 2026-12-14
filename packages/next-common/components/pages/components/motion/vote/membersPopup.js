import Popup from "next-common/components/popup/wrapper/Popup";
import { LoadingContent } from "next-common/components/popup/loadingContent";
import NoDataStatusBox from "next-common/components/popup/noDataStatusBox";
import { GreyPanel } from "next-common/components/styled/containers/greyPanel";
import AddressUser from "next-common/components/user/addressUser";
import useCollectiveValue from "next-common/utils/hooks/collectives/useCollectiveValue";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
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

function MembersContent({ historical, snapshot, description }) {
  const api = useConditionalContextApi();
  const apiError = useConditionalContextApiError();
  const { value: members, loading, error } = useCollectiveValue(api, "members");

  if (apiError || error) {
    return <NoDataStatusBox text="Members are unavailable at this block" />;
  }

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
        {!Array.isArray(members) ? (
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
