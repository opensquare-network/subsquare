import createAmountColumn from "../../../transferHistory/columns/createAmountColumn";

export const colAmount = createAmountColumn((item) => item.metadata);
