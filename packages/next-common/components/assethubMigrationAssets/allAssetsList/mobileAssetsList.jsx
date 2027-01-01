import React from "react";
import ScrollerX from "next-common/components/styled/containers/scrollerX";
import { MapDataList } from "next-common/components/dataList";
import { colId, colName, colToken } from "../assetsList";
import { colAccounts, colStatus, colSupply } from "./pcAssetList";
import AddressUser from "next-common/components/user/addressUser";

function addressColumn(name, field) {
  return {
    name,
    style: { textAlign: "left", minWidth: "160px" },
    render: (item) =>
      item[field] ? (
        <AddressUser key={field} add={item[field]} link="/assets" />
      ) : (
        "-"
      ),
  };
}

export const colAdmin = addressColumn("Admin", "admin");
export const colIssuer = addressColumn("Issuer", "issuer");
export const colOwner = addressColumn("Owner", "owner");
export const colFreezer = addressColumn("Freezer", "freezer");

const columnsDef = [
  colToken,
  colName,
  colId,
  colAdmin,
  colOwner,
  colIssuer,
  colFreezer,
  colAccounts,
  colSupply,
  colStatus,
];

export default function MobileAssetsList({ assets, searching }) {
  return (
    <ScrollerX>
      <MapDataList
        columnsDef={columnsDef}
        data={assets}
        loading={!assets}
        noDataText={searching ? "No results found" : "No assets found"}
      />
    </ScrollerX>
  );
}
