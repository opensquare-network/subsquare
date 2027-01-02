import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";

export function useSecretaryMemberSalary(rank) {
  const { salaryRank1 } = useSalaryAsset();
  return rank === 1 ? salaryRank1 ?? 0 : 0;
}
