import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchReferendaDelegates,
  referendaDelegatesSelector,
  referendaDelegatesTriggerUpdateSelector,
} from "next-common/store/reducers/referenda/delegates";

export function useReferendaDelegatesData({ page, sort, pageSize = 18 }) {
  const dispatch = useDispatch();

  const delegates = useSelector(referendaDelegatesSelector);

  const triggerUpdate = useSelector(referendaDelegatesTriggerUpdateSelector);

  useEffect(() => {
    dispatch(fetchReferendaDelegates(sort, page, pageSize));
  }, [dispatch, page, sort, pageSize, triggerUpdate]);

  return delegates;
}
