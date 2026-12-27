import { Words } from "@/components/motion/Words";
import { delay } from "@/lib/delay";
import { STACK_KARTA, STACK_NOTES, STACK_YOURS, type StackLayer } from "@/lib/stack";

/**
 * Where Karta sits on a customer's aircraft, drawn as the layers themselves.
 * Karta's come down and join at the seam, and what is yours gives a little
 * under them; pointing at a note shows on the drawing what it is about. All of
 * the movement is in the stylesheet.
 */
export function Stack() {
  return (
    <section id="stack" className="stack section" data-tone="paper" aria-labelledby="stack-title">
      <div className="wrap">
        <div className="head">
          <h2 id="stack-title" className="t-1">
            <Words text="Karta sits above your autopilot." />{" "}
            <Words className="muted" text="You keep your platform." delay={260} />
          </h2>
        </div>

        <div className="sheet stack__grid">
          <div className="stack__layers" data-reveal="dock">
            <Side id="stack-karta" title="Karta, flying now" layers={STACK_KARTA} />
            <p className="label stack__seam">
              <span>They meet over MAVLink</span>
            </p>
            <Side id="stack-yours" title="Yours, as it is" layers={STACK_YOURS} />
          </div>

          <ul className="stack__notes">
            {STACK_NOTES.map((note, index) => (
              <li key={note.title} data-reveal style={delay(200 + index * 90)}>
                <h3 className="t-4">{note.title}</h3>
                <p className="body">{note.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

interface SideProps {
  id: string;
  title: string;
  layers: StackLayer[];
}

function Side({ id, title, layers }: SideProps) {
  return (
    <>
      <h3 id={id} className="label label--soft stack__side">
        {title}
      </h3>
      <ul aria-labelledby={id}>
        {layers.map((layer) => (
          <li key={layer.name} className="stack__layer" data-state={layer.state}>
            <span className="stack__name">{layer.name}</span>
            {layer.product ? <span className="stack__product">{layer.product}</span> : null}
            {layer.detail ? <span className="stack__detail">{layer.detail}</span> : null}
          </li>
        ))}
      </ul>
    </>
  );
}
