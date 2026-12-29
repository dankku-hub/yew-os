import type { DemoState } from "./model";

const provinces = ["Amnat Charoen", "Ang Thong", "Bangkok", "Bueng Kan", "Buri Ram", "Chachoengsao", "Chai Nat", "Chaiyaphum", "Chanthaburi", "Chiang Mai", "Chiang Rai", "Chon Buri", "Chumphon", "Kalasin", "Kamphaeng Phet", "Kanchanaburi", "Khon Kaen", "Krabi", "Lampang", "Lamphun", "Loei", "Lop Buri", "Mae Hong Son", "Maha Sarakham", "Mukdahan", "Nakhon Nayok", "Nakhon Pathom", "Nakhon Phanom", "Nakhon Ratchasima", "Nakhon Sawan", "Nakhon Si Thammarat", "Nan", "Narathiwat", "Nong Bua Lamphu", "Nong Khai", "Nonthaburi", "Pathum Thani", "Pattani", "Phang Nga", "Phatthalung", "Phayao", "Phetchabun", "Phetchaburi", "Phichit", "Phitsanulok", "Phra Nakhon Si Ayutthaya", "Phrae", "Phuket", "Prachin Buri", "Prachuap Khiri Khan", "Ranong", "Ratchaburi", "Rayong", "Roi Et", "Sa Kaeo", "Sakon Nakhon", "Samut Prakan", "Samut Sakhon", "Samut Songkhram", "Sara Buri", "Satun", "Sing Buri", "Sisaket", "Songkhla", "Sukhothai", "Suphan Buri", "Surat Thani", "Surin", "Tak", "Trang", "Trat", "Ubon Ratchathani", "Udon Thani", "Uthai Thani", "Uttaradit", "Yala", "Yasothon"];
const showTypes = [
  { name: "Festival", color: "#8050a0" },
  { name: "Live House", color: "#26628c" },
  { name: "Event", color: "#975023" },
  { name: "Bar", color: "#9c375d" },
  { name: "Campus", color: "#23705f" },
  { name: "Promote", color: "#666920" },
];

const banks = ["BBL", "KBANK", "KTB", "SCB", "BAY", "TTB", "GSB", "GHB", "BAAC", "IBANK", "EXIM", "TISCO", "KKP", "CIMBT", "UOBT", "LHBANK", "ICBCT", "TCRB", "SCBT"];

export const seedState: DemoState = {
  projects: [
    { id: "p-album", name: "Second Nature — Album", description: "Final production, artwork and release preparation.", status: "In Progress", dueDate: "2027-01-20", members: ["Dan", "Pee", "Thiw", "Tsup"] },
    { id: "p-live", name: "Live Shows 2027", description: "Plan upcoming performances and production details.", status: "In Progress", dueDate: "2027-02-15", members: ["Dan", "Pee", "Tsup"] },
    { id: "p-video", name: "Music Video — Track 02", description: "Creative direction and video production.", status: "Planning", dueDate: "2027-02-12", members: ["Pee", "Thiw"] },
    { id: "p-merch", name: "Merch Collection", description: "Prepare the next YEW merchandise collection.", status: "Planning", dueDate: "2027-03-01", members: ["Dan", "Tsup"] },
  ],
  tasks: [
    { id: "t-art", title: "Approve final artwork", projectId: "p-album", status: "Review", priority: "High", dueDate: "2026-12-07", assignee: "Dan", checklist: [{ id: "c1", text: "Review final cover", done: true }, { id: "c2", text: "Approve print files", done: false }], comments: ["Waiting for the final export."] },
    { id: "t-stage", title: "Send stage plot to organizer", projectId: "p-live", showId: "s-cat", status: "In Progress", priority: "Urgent", dueDate: "2026-12-08", assignee: "Dan", checklist: [], comments: [] },
    { id: "t-mix", title: "Review mix notes — track 04", projectId: "p-album", status: "In Progress", priority: "Medium", dueDate: "2026-12-10", assignee: "Thiw", checklist: [], comments: [] },
    { id: "t-rehearsal", title: "Confirm rehearsal time", projectId: "p-live", status: "To Do", priority: "Medium", dueDate: "2026-12-09", assignee: "Pee", checklist: [], comments: [] },
    { id: "t-transport", title: "Book transport for the crew", projectId: "p-live", showId: "s-cat", status: "To Do", priority: "High", dueDate: "2026-12-09", assignee: "Tsup", checklist: [], comments: [] },
    { id: "t-video", title: "Finalize video treatment", projectId: "p-video", status: "In Progress", priority: "Low", dueDate: "2026-12-14", assignee: "Pee", checklist: [], comments: [] },
    { id: "t-done", title: "Share updated setlist", projectId: "p-live", status: "Done", priority: "Low", dueDate: "2026-12-04", assignee: "Dan", checklist: [], comments: [] },
  ],
  shows: [
    { id: "s-cat", showType: showTypes[0], name: "Cat Expo Thailand", date: "2026-12-18", time: "19:30", durationMinutes: null, setlist: [], soundCheckTime: "16:30", notes: "Main stage performance. Confirm stage plot with the organizer.", venueMapUrl: "https://maps.google.com/?q=Thunder+Dome", venueMapName: "https://maps.google.com/?q=Thunder+Dome", hotelMapUrl: "", hotelMapName: "", venue: "Thunder Dome", city: "Nonthaburi", organizer: "Cat Expo", status: "Confirmed", fee: 80000, expenses: 12500, projectId: "p-live", members: ["c-dan", "c-pee", "c-thiw", "c-tsup"], documents: [{ label: "Technical rider", url: "https://dropbox.com/" }, { label: "Stage plot", url: "https://dropbox.com/" }], photoIds: [] },
    { id: "s-chang", showType: null, name: "Chang Music Connection", date: "2026-12-28", time: "20:00", durationMinutes: null, setlist: [], soundCheckTime: "", notes: "", venueMapUrl: "https://maps.google.com/?q=CentralWorld", venueMapName: "https://maps.google.com/?q=CentralWorld", hotelMapUrl: "", hotelMapName: "", venue: "CentralWorld", city: "Bangkok", organizer: "Chang Music", status: "Confirmed", fee: 65000, expenses: 8000, projectId: "p-live", members: ["c-dan", "c-pee", "c-thiw"], documents: [{ label: "Show folder", url: "https://dropbox.com/" }], photoIds: [] },
    { id: "s-bud", showType: showTypes[1], name: "Bud Live House", date: "2027-01-09", time: "18:00", durationMinutes: null, setlist: [], soundCheckTime: "", notes: "", venueMapUrl: "https://maps.google.com/?q=Union+Hall", venueMapName: "https://maps.google.com/?q=Union+Hall", hotelMapUrl: "", hotelMapName: "", venue: "Union Hall", city: "Bangkok", organizer: "Bud Live", status: "To Be Confirmed", fee: 50000, expenses: 0, projectId: "p-live", members: ["c-dan", "c-pee", "c-tsup"], documents: [], photoIds: [] },
  ],
  contacts: [
    { id: "c-dan", name: "Dan N.", phone: "081-000-0001", roles: ["Band member", "Admin"], bankName: "BBL", accountName: "Dan N.", accountNumber: "000-0-00000-0" },
    { id: "c-pee", name: "Pee", phone: "081-000-0002", roles: ["Band member"], bankName: "", accountName: "", accountNumber: "" },
    { id: "c-thiw", name: "Thiw", phone: "081-000-0003", roles: ["Band member"], bankName: "", accountName: "", accountNumber: "" },
    { id: "c-tsup", name: "Tsup", phone: "081-000-0004", roles: ["Band member"], bankName: "", accountName: "", accountNumber: "" },
  ],
  resources: [
    { id: "r-year", section: "Year Plan", name: "YEW Annual Plan", url: "https://docs.google.com/", notes: "Sample link — replace with the band's current plan." },
    { id: "r-rider", section: "Technical Rider", name: "YEW Technical Rider", url: "https://dropbox.com/", notes: "Sample external resource." },
    { id: "r-stage", section: "Stage Plot", name: "YEW Stage Plot", url: "https://drive.google.com/", notes: "Sample external resource." },
  ],
  options: { cities: provinces, positions: ["Band member", "Admin", "Manager", "Booking agent", "Tour manager", "Sound engineer", "Lighting engineer", "Photographer", "Videographer", "Guitar tech"], banks, showTypes, showDurations: [30, 40, 45, 50, 55, 60], defaultShowTeam: ["c-dan"], songs: [] },
  products: [
    { id: "m-tee", slug: "second-nature-tee", name: "Second Nature Tee", description: "A heavyweight cotton tee made for everyday wear.", category: "Apparel", status: "Published", image: "◉", variants: [{ id: "v-tee-s", sku: "YEW-SN-TS-S", size: "S", color: "Black", price: 790, cost: 320, stock: 18 }, { id: "v-tee-m", sku: "YEW-SN-TS-M", size: "M", color: "Black", price: 790, cost: 320, stock: 24 }, { id: "v-tee-l", sku: "YEW-SN-TS-L", size: "L", color: "Black", price: 790, cost: 320, stock: 12 }] },
    { id: "m-tote", slug: "yew-everyday-tote", name: "YEW Everyday Tote", description: "A durable canvas tote for the things you carry.", category: "Accessories", status: "Published", image: "▱", variants: [{ id: "v-tote-one", sku: "YEW-ACC-TOTE", size: "One size", color: "Natural", price: 490, cost: 180, stock: 31 }] },
    { id: "m-cap", slug: "studio-cap", name: "Studio Cap", description: "An easy, adjustable cap with a small embroidered mark.", category: "Accessories", status: "Published", image: "⌂", variants: [{ id: "v-cap-one", sku: "YEW-ACC-CAP", size: "One size", color: "Black", price: 650, cost: 250, stock: 8 }] },
    { id: "m-vinyl", slug: "second-nature-vinyl", name: "Second Nature Vinyl", description: "A limited-run record from the latest album cycle.", category: "Music", status: "Draft", image: "◉", variants: [{ id: "v-vinyl-one", sku: "YEW-SN-VINYL", size: "One size", color: "Black", price: 1250, cost: 700, stock: 0 }] },
  ],
  orders: [
    { id: "o-1", number: "YEW-26012001", customer: "Nicha S.", email: "nicha@example.com", phone: "081-000-0101", address: "Bangkok, Thailand", createdAt: "2026-12-06T09:20:00+07:00", status: "Payment Submitted", items: [{ productId: "m-tee", variantId: "v-tee-m", productName: "Second Nature Tee", sku: "YEW-SN-TS-M", size: "M", color: "Black", price: 790, quantity: 1 }], paymentNote: "Bank transfer slip received (demo)." },
    { id: "o-2", number: "YEW-26012002", customer: "Arthit K.", email: "arthit@example.com", phone: "082-000-0202", address: "Chiang Mai, Thailand", createdAt: "2026-12-05T16:10:00+07:00", status: "Processing", items: [{ productId: "m-tote", variantId: "v-tote-one", productName: "YEW Everyday Tote", sku: "YEW-ACC-TOTE", size: "One size", color: "Natural", price: 490, quantity: 2 }], trackingNumber: "TH-DEMO-1245" },
    { id: "o-3", number: "YEW-26012003", customer: "Mali P.", email: "mali@example.com", phone: "083-000-0303", address: "Bangkok, Thailand", createdAt: "2026-12-04T11:45:00+07:00", status: "Pending Payment", items: [{ productId: "m-cap", variantId: "v-cap-one", productName: "Studio Cap", sku: "YEW-ACC-CAP", size: "One size", color: "Black", price: 650, quantity: 1 }] },
  ],
  movements: [
    { id: "im-1", variantId: "v-tee-m", productName: "Second Nature Tee", sku: "YEW-SN-TS-M", delta: 24, reason: "Initial stock", createdAt: "2026-11-30T10:00:00+07:00" },
    { id: "im-2", variantId: "v-tote-one", productName: "YEW Everyday Tote", sku: "YEW-ACC-TOTE", delta: 31, reason: "Initial stock", createdAt: "2026-11-30T10:05:00+07:00" },
    { id: "im-3", variantId: "v-cap-one", productName: "Studio Cap", sku: "YEW-ACC-CAP", delta: 8, reason: "Initial stock", createdAt: "2026-11-30T10:10:00+07:00" },
  ],
  cart: [],
};
