import { isNil } from "lodash-es";

export default function getIdProperty(context) {
  const { id } = context.query;
  return isNil(id) ? {} : { id };
}
