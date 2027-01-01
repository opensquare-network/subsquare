import { startCase } from "lodash-es";

export default function getTrackTitle({ id, origin, name }) {
  if (origin) {
    return `[${id}] Origin: ${origin}`;
  }

  // A new runtime track can appear before its origin mapping is available.
  return name ? `[${id}] ${startCase(name)}` : `Track #${id}`;
}
