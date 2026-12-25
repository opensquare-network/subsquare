import useOverviewVoteBalance from "../hook/useOverviewVoteBalance";
import { toPrecision } from "next-common/utils";
import { useChainSettings } from "next-common/context/chain";
import Link from "next-common/components/link";
import { createGlobalState } from "react-use";
import { PromptTypes } from "next-common/components/scrollPrompt";
import ValueDisplay from "next-common/components/valueDisplay";
import WithPallet from "next-common/components/common/withPallet";
import { isEmpty } from "lodash-es";
import { ScrollPromptItemWrapper } from "next-common/components/scrollPrompt";

const useMode = createGlobalState(true);

export default function AccountUnlockBalancePrompt({ onClose }) {
  return (
    <WithPallet pallet="referenda">
      <AccountUnlockBalancePromptImpl onClose={onClose} />
    </WithPallet>
  );
}

function useAccountUnlockBalancePrompt() {
  const [visible, setVisible] = useMode(true);
  const { unlockBalance, failed, retry } = useOverviewVoteBalance();
  const { symbol, decimals } = useChainSettings();

  if (failed && visible) {
    return {
      key: "AccountUnlockBalancePromptImpl",
      type: PromptTypes.NEUTRAL,
      message: (
        <span role="alert">
          Failed to load voting locks.{" "}
          <button type="button" className="text-theme500" onClick={retry}>
            Retry
          </button>
        </span>
      ),
      close: () => setVisible(false),
    };
  }
  if (!unlockBalance?.gt(0) || !visible) {
    return {};
  }
  return {
    key: "AccountUnlockBalancePromptImpl",
    message: (
      <div>
        You have&nbsp;
        {
          <ValueDisplay
            className="text14Bold"
            value={toPrecision(unlockBalance.toString(), decimals)}
            decimals={decimals}
          />
        }
        &nbsp;{symbol} votes expired available to unlock, check it&nbsp;
        <Link className="underline text14Bold " href="/account/votes">
          here
        </Link>
      </div>
    ),
    type: PromptTypes.INFO,
    close: () => setVisible(false),
  };
}

function AccountUnlockBalancePromptImpl({ onClose }) {
  const prompt = useAccountUnlockBalancePrompt();
  if (isEmpty(prompt)) {
    return null;
  }
  return (
    <ScrollPromptItemWrapper
      prompt={{
        ...prompt,
        close: () => {
          onClose?.();
          prompt?.close();
        },
      }}
    />
  );
}
