import { getImageProps, type ImageProps } from "next/image";

type Crop = Omit<ImageProps, "alt">;

/** Upright screens, where the narrow drawings are used: the same line is drawn in styles/home.css. */
const UPRIGHT = "(max-aspect-ratio: 4 / 5)";
/** Windows as wide and low as a browser leaves them on most laptops. */
const LOW = "(min-aspect-ratio: 19 / 10)";

function Source({ media, crop }: { media: string; crop: Crop }) {
  const { srcSet, sizes } = getImageProps({ ...crop, alt: "" }).props;
  return <source media={media} srcSet={srcSet} sizes={sizes} />;
}

/** One picture in two or three crops, for screens of different shapes. */
export function Crops({ wide, narrow, low, className }: { wide: ImageProps; narrow: Crop; low?: Crop; className?: string }) {
  return (
    <picture>
      <Source media={UPRIGHT} crop={narrow} />
      {low && <Source media={LOW} crop={low} />}
      {/* eslint-disable-next-line jsx-a11y/alt-text -- the alt is among the props */}
      <img {...getImageProps(wide).props} className={className} />
    </picture>
  );
}
