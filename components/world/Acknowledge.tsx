import { createPortal } from "react-dom";
import { Live } from "./Live";

/**
 * The aircraft's answer to a message that has been sent
 * (lib/world/scenes/acknowledge.ts). It flies over the whole page, so it is put
 * there: inside the form it would be held by whatever moves around it.
 */
export default function Acknowledge() {
  return (
    <>
      <p className="form__signal">A pilot rocks the wings to say: received.</p>
      {createPortal(<Live scene="acknowledge" className="acknowledge" aria-hidden />, document.body)}
    </>
  );
}
