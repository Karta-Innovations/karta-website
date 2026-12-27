import { delay } from "@/lib/delay";

interface FiguresProps {
  figures: readonly { label: string; value: string; unit: string }[];
}

/** Headline figures under hairlines: large and light, with the unit small beside them. */
export function Figures({ figures }: FiguresProps) {
  return (
    <dl className="figures">
      {figures.map((figure, index) => (
        <div key={figure.label} data-reveal style={delay(index * 80)}>
          <dt className="label label--soft">{figure.label}</dt>
          <dd className="fig">
            {figure.value.split(" × ").map((part, place, parts) => (
              <span key={place} className="fig__part">
                {part}
                {place < parts.length - 1 ? <span className="fig__by">×</span> : <span className="fig__unit">{figure.unit}</span>}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
