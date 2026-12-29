export const teamFieldLabels = {
  teamName: "Show name",
  date: "Date",
  time: "Show time",
  soundCheckTime: "S/C",
  venue: "Venue",
  venueMapUrl: "Venue map",
  showType: "Show type",
  status: "Status",
  city: "City",
  durationMinutes: "Show duration",
  hotel: "Hotel",
  hotelMapUrl: "Hotel map",
  setlist: "Setlist",
  members: "Show team",
  notes: "Notes",
  photos: "Show images",
};

export type TeamField = keyof typeof teamFieldLabels;
export const teamFields = Object.keys(teamFieldLabels) as TeamField[];
