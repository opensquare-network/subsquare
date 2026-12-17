import { isNil } from "lodash-es";
import { Title } from "./styled";
import { useMyDepositsCount } from "next-common/components/myDeposits/context/accountDepositsContext";

export default function DepositsTitle({ active }) {
  const count = useMyDepositsCount();

  return (
    <Title className={active ? "text-textPrimary" : "text-textTertiary"}>
      Deposits
      {!isNil(count) && (
        <span className="text-textTertiary mx-1 text16Medium">
          {count || 0}
        </span>
      )}
    </Title>
  );
}
