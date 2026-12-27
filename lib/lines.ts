/** Breaks a title into lines of about `length` characters, for pictures that cannot wrap it themselves. */
export function lines(title: string, length: number): string[] {
  return title.split(" ").reduce<string[]>((done, word) => {
    const last = done[done.length - 1];
    if (last && `${last} ${word}`.length <= length) done[done.length - 1] = `${last} ${word}`;
    else done.push(word);
    return done;
  }, []);
}
