import { isNil } from "lodash-es";
import { useCollectivesContext } from "next-common/context/collectives/collectives";
import { backendApi } from "next-common/services/nextApi";
import {
  secretarySalaryCycleApi,
  ambassadorSalaryCycleApi,
  fellowshipSalaryCycleApi,
} from "next-common/services/url";
import { useEffect, useState } from "react";

export function useFellowshipSalaryCycleData(index) {
  const { section } = useCollectivesContext();
  let apiUrl;
  if (section === "fellowship") {
    apiUrl = fellowshipSalaryCycleApi(index);
  } else if (section === "secretary") {
    apiUrl = secretarySalaryCycleApi(index);
  } else if (section === "ambassador") {
    apiUrl = ambassadorSalaryCycleApi(index);
  }

  const [data, setData] = useState(null);

  useEffect(() => {
    if (!apiUrl || isNil(index)) {
      return;
    }

    let active = true;
    backendApi.fetch(apiUrl).then(({ result }) => {
      if (active) setData({ apiUrl, result });
    });

    return () => {
      active = false;
    };
  }, [apiUrl, index]);

  return data && data.apiUrl === apiUrl ? data.result : null;
}
