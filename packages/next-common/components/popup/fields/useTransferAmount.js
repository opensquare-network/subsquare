import { useCallback, useMemo, useState } from "react";
import TransferAmount from "./transferAmountField";
import { checkTransferAmount } from "next-common/utils/checkTransferAmount";

/**
 * @param {Omit<Parameters<typeof TransferAmount>[0], "transferAmount" | "setTransferAmount">} props
 */
export function useTransferAmount(props = {}) {
  const { transferrable, decimals, symbol, isLoading } = props;

  const [transferAmount, setTransferAmount] = useState("");

  const component = (
    <TransferAmount
      transferrable={transferrable}
      decimals={decimals}
      symbol={symbol}
      isLoading={isLoading}
      transferAmount={transferAmount}
      setTransferAmount={setTransferAmount}
    />
  );

  const balanceReady = !isLoading && transferrable != null;
  const checked = useMemo(() => {
    if (!balanceReady) return { error: "Transferable balance is unavailable" };
    try {
      return {
        amount: checkTransferAmount({
          transferAmount,
          decimals,
          transferrable,
        }),
      };
    } catch (error) {
      return { error: error.message };
    }
  }, [balanceReady, transferAmount, decimals, transferrable]);

  const getCheckedValue = useCallback(() => {
    if (checked.error) throw new Error(checked.error);
    return checked.amount;
  }, [checked]);

  return {
    value: transferAmount,
    amount: checked.amount,
    balanceReady,
    component,
    getCheckedValue,
  };
}
