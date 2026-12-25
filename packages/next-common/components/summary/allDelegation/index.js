import DelegationsError from "next-common/components/summary/allDelegation/delegationsError";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import flexBetweenCenter from "next-common/components/styled/flexBetweenCenter";
import styled from "styled-components";
import { useAllMyBeenDelegatedList } from "next-common/utils/hooks/referenda/useAllBeenDelegatedList";
import VStackOrigin from "next-common/components/styled/vStack";
import Flex from "next-common/components/styled/flex";
import { useChainSettings } from "next-common/context/chain";
import useFetchMyReferendaDelegations from "next-common/utils/hooks/referenda/useFetchMyReferendaDelegations";
import AllMyDelegation from "./allMyDelegation";
import AllBeenDelegated from "./allBeenDelegated";
import ReferendaDelegationLink from "./delegationLink";

const Wrapper = styled(flexBetweenCenter)`
  gap: 8px;
  flex-wrap: wrap;
`;

const VStack = styled(VStackOrigin)`
  flex: 1;
`;

const ButtonWrapper = styled(Flex)`
  justify-content: flex-end;
`;

export default function AllDelegation() {
  const address = useRealAddress();
  const { delegations, failed, retry } = useFetchMyReferendaDelegations();
  const { beenDelegatedList, refresh } = useAllMyBeenDelegatedList();
  const { hideActionButtons } = useChainSettings();

  return (
    <Wrapper>
      <VStack space={8}>
        {failed && <DelegationsError retry={retry} />}
        {!!delegations?.length && (
          <AllMyDelegation key={address} delegations={delegations} />
        )}

        {!!beenDelegatedList?.length && (
          <AllBeenDelegated
            beenDelegatedList={beenDelegatedList}
            refresh={refresh}
          />
        )}

        {!hideActionButtons && (
          <ButtonWrapper className="gap-[8px]">
            <ReferendaDelegationLink />
          </ButtonWrapper>
        )}
      </VStack>
    </Wrapper>
  );
}
