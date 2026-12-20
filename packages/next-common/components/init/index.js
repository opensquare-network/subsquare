import useInitMimir from "next-common/hooks/useInitMimir";
import { useContextApi } from "next-common/context/api";
import { useSubscribeChainHead } from "next-common/utils/hooks";
import useExistentialDeposit from "next-common/utils/hooks/chain/useExistentialDeposit";
import useStoreDemocracyLockPeriod from "next-common/hooks/democracy/useStoreDemocracyLockPeriod";
import useStoreConvictionVotingLockPeriod from "next-common/hooks/referenda/useStoreConvictionVotingLockPeriod";
import BaseInitSubscribers from "./subscribers";

export default function BaseInit() {
  useInitMimir();

  const api = useContextApi();
  useSubscribeChainHead(api);
  useExistentialDeposit();

  useStoreDemocracyLockPeriod();
  useStoreConvictionVotingLockPeriod();

  return <BaseInitSubscribers />;
}
