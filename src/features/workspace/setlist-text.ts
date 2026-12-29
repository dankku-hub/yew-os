export const formatMinutes = (minutes: number) => `${Number(minutes.toFixed(2))}min`;

export function formatSetlistText(name: string, duration: number | null, tracks: (string | null)[]) {
  const durationLabel = duration === null ? "-" : formatMinutes(duration);
  let number = 0;
  return [`${name} - ${durationLabel}`, "", ...tracks.map((song) => song === null ? "" : `${++number}. ${song}`)].join("\n");
}
