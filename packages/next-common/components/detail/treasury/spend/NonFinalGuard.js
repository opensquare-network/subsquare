import useIsTreasurySpendFinished from "next-common/hooks/treasury/spend/useIsTreasurySpendFinished";

export default function NonFinalTreasurySpendGuard({ children }) {
  const isFinished = useIsTreasurySpendFinished();
  return isFinished ? null : children;
}
