import { useContextApi } from "next-common/context/api";

export default function useQueryExistentialDeposit() {
  const api = useContextApi();
  return api?.consts?.balances?.existentialDeposit?.toString() ?? 0;
}
