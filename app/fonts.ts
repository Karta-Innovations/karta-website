import localFont from "next/font/local";

/*
 * The three faces, cut down to what the site uses by scripts/build-fonts.py
 * and served from the site itself. The width of Archivo is fixed in the file,
 * so the stylesheet never sets one.
 */

/** Headlines and figures: an expanded grotesk. */
const archivo = localFont({
  src: "./fonts/archivo.woff2",
  weight: "300 700",
  variable: "--font-archivo",
  display: "swap",
  adjustFontFallback: "Arial",
});

/** Everything that is explained, labelled or pressed. */
const instrument = localFont({
  src: "./fonts/instrument-sans.woff2",
  weight: "400 600",
  variable: "--font-instrument",
  display: "swap",
  adjustFontFallback: "Arial",
});

/** कर्ता is a Sanskrit word, so it is set in a Sanskrit face. The file holds those characters only. */
const tiro = localFont({
  src: "./fonts/tiro-devanagari.woff2",
  weight: "400",
  variable: "--font-tiro",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const fontVariables = `${archivo.variable} ${instrument.variable} ${tiro.variable}`;
