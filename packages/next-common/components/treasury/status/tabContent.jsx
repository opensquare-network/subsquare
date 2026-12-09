import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import DataList from "next-common/components/dataList";
import { useMemo } from "react";
import Tooltip from "next-common/components/tooltip";
import {
  getBeneficiariesIdColumn,
  getBeneficiariesProposalColumn,
  getBeneficiariesValueAtAwardedTimeColumn,
  getBeneficiariesTagsColumn,
} from "./columns";
import useBeneficiaries from "./beneficiaries/useBeneficiaries";

export default function TreasuryStatusTabContent() {
  const {
    beneficiaries,
    total,
    loading,
    filters,
    pagination,
    showTagColumn,
  } = useBeneficiaries();

  const columns = useMemo(() => {
    return [
      getBeneficiariesIdColumn(),
      showTagColumn && getBeneficiariesTagsColumn(),
      getBeneficiariesProposalColumn(),
      getBeneficiariesValueAtAwardedTimeColumn(),
    ].filter(Boolean);
  }, [showTagColumn]);

  const rows = useMemo(() => {
    return beneficiaries.map((beneficiary) =>
      columns.map((column) => column.cellRender?.(beneficiary)),
    );
  }, [columns, beneficiaries]);

  return (
    <div>
      <div className="flex flex-wrap max-md:flex-col md:items-center gap-[12px] max-md:gap-[16px] justify-between pr-6 mb-4">
        <TitleContainer className="justify-start inline-flex items-center gap-x-1">
          Beneficiaries
          <Tooltip content="The prices are calculated at awarded time."></Tooltip>
          <span className="text14Medium text-textTertiary ml-1">
            {total}
          </span>
        </TitleContainer>
        {filters}
      </div>
      <SecondaryCard>
        <DataList
          noDataText="No Data"
          columns={columns}
          loading={loading && !rows?.length}
          rows={rows}
        />
        {pagination}
      </SecondaryCard>
    </div>
  );
}
