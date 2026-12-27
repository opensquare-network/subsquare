import VotingBatch from "next-common/components/gov2/votingBatch";
import { useCallback, useState } from "react";
import { onOpenGovDelegationInBlock } from "next-common/utils/delegationInBlock";
import { batchCallbacks } from "next-common/utils/sendTransaction/batchCallbacks";

import { useAddressVotingBalance } from "next-common/utils/hooks/useAddressVotingBalance";
import { checkInputValue, isSameAddress } from "next-common/utils";
import VotingBalanceSigner from "next-common/components/popup/fields/votingBalanceSigner";

import { useChainSettings } from "next-common/context/chain";
import Conviction from "next-common/components/popup/fields/convictionField";
import VoteValue from "next-common/components/democracy/delegatePopup/voteValue";
import Target from "next-common/components/democracy/delegatePopup/target";
import MultiTrack from "next-common/components/popup/fields/multiTrackField";
import {
  useExtensionAccounts,
  useSignerAccount,
  usePopupParams,
} from "next-common/components/popupWithSigner/context";
import { useContextApi } from "next-common/context/api";
import { normalizeAddress } from "next-common/utils/address";
import { noop } from "lodash-es";
import {
  buildVotingBatch,
  filterConvictionVotingTracks,
} from "next-common/utils/convictionVotingBatch";

export default function PopupContent({ defaultTargetAddress, targetDisabled }) {
  const {
    tracks,
    showTrackSelect = true,
    onInBlock = noop,
    onRefresh,
  } = usePopupParams();

  const signerAccount = useSignerAccount();
  const extensionAccounts = useExtensionAccounts();

  const [targetAddress, setTargetAddress] = useState(
    normalizeAddress(defaultTargetAddress) || "",
  );

  const api = useContextApi();
  const node = useChainSettings();

  const query = useAddressVotingBalance(api, signerAccount?.realAddress);
  const votingBalance = query.balance;

  const [inputVoteBalance, setInputVoteBalance] = useState("0");
  const [conviction, setConviction] = useState(0);
  const [selectedTracks, setSelectedTracks] = useState(tracks);
  const signerAddress = signerAccount?.realAddress;
  const build = useCallback(async () => {
    let amount;
    try {
      amount = checkInputValue(inputVoteBalance, node.decimals, "vote balance");
    } catch (error) {
      return { invalid: error.message };
    }
    if (amount.gt(votingBalance))
      return { invalid: "Insufficient voting balance" };
    if (!targetAddress) return { invalid: "Please select a target address" };
    if (isSameAddress(targetAddress, signerAddress))
      return {
        invalid: "Choose a target address different from the delegator.",
      };

    const remaining = await filterConvictionVotingTracks(
      api,
      signerAddress,
      selectedTracks,
      (voting) => voting.isCasting && voting.asCasting.votes.length === 0,
    );
    const calls = remaining.map((id) =>
      api.tx.convictionVoting.delegate(
        id,
        targetAddress,
        conviction,
        amount.toString(),
      ),
    );
    return {
      trackIds: remaining,
      txs: await buildVotingBatch(api, signerAddress, calls),
    };
  }, [
    api,
    signerAddress,
    targetAddress,
    selectedTracks,
    inputVoteBalance,
    conviction,
    votingBalance,
    node.decimals,
  ]);

  const disabled =
    !api ||
    !signerAddress ||
    votingBalance == null ||
    !selectedTracks?.length ||
    !inputVoteBalance ||
    inputVoteBalance === "0";
  return (
    <>
      <VotingBalanceSigner query={query} balanceName="Voting balance" />

      <Target
        disabled={targetDisabled}
        extensionAccounts={extensionAccounts}
        defaultAddress={targetAddress}
        setAddress={setTargetAddress}
      />

      {showTrackSelect && (
        <MultiTrack
          selectedTracks={selectedTracks}
          setSelectedTracks={setSelectedTracks}
        />
      )}

      <VoteValue
        inputVoteBalance={inputVoteBalance}
        setInputVoteBalance={setInputVoteBalance}
        node={node}
      />
      <Conviction
        balance={inputVoteBalance}
        conviction={conviction}
        setConviction={setConviction}
      />
      <VotingBatch
        build={build}
        disabled={disabled}
        emptyMessage="No selected tracks are available for delegation."
        {...batchCallbacks(onOpenGovDelegationInBlock(onRefresh), onInBlock)}
      />
    </>
  );
}
