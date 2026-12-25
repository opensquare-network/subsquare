import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useSelector } from "react-redux";
import {
  fetchReferendaDelegates,
  referendaDelegatesSelector,
  referendaDelegatesTriggerUpdateSelector,
} from "next-common/store/reducers/referenda/delegates";

export function useReferendaDelegatesData({ page, sort, pageSize = 18 }) {
  const dispatch = useDispatch();

  const referendaDelegatesPageData = useSelector(referendaDelegatesSelector);

  const triggerUpdate = useSelector(referendaDelegatesTriggerUpdateSelector);

  useEffect(() => {
    dispatch(fetchReferendaDelegates(sort, page, pageSize));
  }, [dispatch, page, sort, pageSize, triggerUpdate]);

  return referendaDelegatesPageData;
}
