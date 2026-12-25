import React from "react";
import VotingBalanceSigner from "next-common/components/popup/fields/votingBalanceSigner";
import { useContextApi } from "next-common/context/api";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useChainSettings } from "next-common/context/chain";
import { useAddressVotingBalance } from "next-common/utils/hooks/useAddressVotingBalance";

export default function SignerWithVotingBalance({ title, noSwitchSigner }) {
  const { voteSymbol, symbol } = useChainSettings();
  const api = useContextApi();
  const signerAccount = useSignerAccount();

  const query = useAddressVotingBalance(api, signerAccount?.realAddress);

  return (
    <VotingBalanceSigner
      query={query}
      title={title}
      symbol={voteSymbol || symbol}
      noSwitchSigner={noSwitchSigner}
    />
  );
}
