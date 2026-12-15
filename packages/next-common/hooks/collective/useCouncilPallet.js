import { useChain } from "next-common/context/chain";
import { collectivePallets } from "next-common/context/collective";
import Chains from "next-common/utils/consts/chains";

export default function useCouncilPallet() {
  const chain = useChain();
  return [Chains.acala, Chains.karura].includes(chain)
    ? collectivePallets.generalCouncil
    : collectivePallets.council;
}
