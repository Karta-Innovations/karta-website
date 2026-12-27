import Link from "next/link";
import { Words } from "@/components/motion/Words";
import { delay } from "@/lib/delay";

const QUESTIONS = [
  {
    question: "Where am I?",
    answer: "Visual navigation, validated against military-grade jammers and spoofers with Tier-1 UAV manufacturers.",
    state: "now",
    stateLabel: "Demonstrated",
    link: { label: "SkyAnchor", href: "/skyanchor" },
  },
  {
    question: "What is around me?",
    answer: "360-degree perception, obstacle avoidance and object tracking are in development.",
    state: "next",
    stateLabel: "Next phase",
  },
  {
    question: "What should I do?",
    answer: "Mission autonomy runs in TENERE today; collaborative swarms and autonomous copilots are in development.",
    state: "next",
    stateLabel: "Next phase",
    link: { label: "TENERE", href: "/tenere" },
  },
] as const;

/** The frame the whole company hangs on, with what has flown and what has not. */
export function Questions() {
  return (
    <section id="questions" className="questions section" data-tone="night" aria-labelledby="questions-title">
      <div className="wrap">
        <div className="head">
          <Words
            as="h2"
            id="questions-title"
            className="t-1 questions__title"
            text="Three questions every unmanned system must answer by itself."
          />
        </div>

        <ol className="questions__list">
          {QUESTIONS.map((item, index) => (
            <li key={item.question} className="sheet questions__row" data-state={item.state} data-reveal style={delay(index * 110)}>
              <h3 className="t-2 questions__q">{item.question}</h3>
              <p className="body questions__a">
                {item.answer}
                {"link" in item ? (
                  <>
                    {" "}
                    <Link href={item.link.href} className="link">
                      {item.link.label}
                    </Link>
                  </>
                ) : null}
              </p>
              <span className={`state state--${item.state} questions__state`}>{item.stateLabel}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
