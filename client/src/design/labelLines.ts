export const labelLines = (name: string, max = 15): string[] => {
  const words = name.split(" ");
  if (name.length <= max || words.length < 2) return [name];
  let best = 1;
  let gap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (d < gap) { gap = d; best = i; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
};
