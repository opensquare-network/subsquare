import { useSelector } from "react-redux";
import {
  allAbstainSelector,
  allAyeSelector,
  allNaySelector,
} from "next-common/store/reducers/referenda/votes/selectors";
import { getVotesData } from "next-common/utils/gov2/votes/derive";

export function useAyesVotesData() {
  return getVotesData(useSelector(allAyeSelector));
}

export function useNaysVotesData() {
  return getVotesData(useSelector(allNaySelector));
}

export function useAbstainVotesData() {
  return getVotesData(useSelector(allAbstainSelector));
}
