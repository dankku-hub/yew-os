const showDateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });

export function ShowDate({ date }: { date: string }) {
  const value = new Date(`${date}T12:00:00+07:00`);
  if (Number.isNaN(value.getTime())) return <span className="admin-date">Date TBD</span>;
  const parts = showDateFormat.formatToParts(value);
  return <time className="admin-date" dateTime={date} aria-label={showDateFormat.format(value)}>
    <strong>{parts.find((part) => part.type === "day")?.value}</strong>
    <span>{parts.find((part) => part.type === "month")?.value}</span>
    <small>{parts.find((part) => part.type === "year")?.value}</small>
  </time>;
}
