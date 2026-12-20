import { CrisisScenario, Slot, Volunteer, VolunteerRole } from "./types";

const VOLUNTEER_NAMES = [
  "Aarav Kulkarni", "Ananya Deshmukh", "Rohan Sharma", "Priya Nair", "Kabir Mehta",
  "Ishita Verma", "Siddharth Iyer", "Meera Menon", "Vikramaditya Rao", "Sneha Joshi",
  "Arjun Malhotra", "Divya Krishnan", "Karan Patel", "Nandini Gupta", "Aditya Bansal",
  "Riya Chatterjee", "Harsh Vardhan", "Tanvi Sawant", "Nikhil Reddy", "Pooja Hegde",
  "Yash Agarwal", "Shruti Kulkarni", "Varun Kapoor", "Kavya Sundaram", "Pranav Joshi",
  "Aditi Saxena", "Rahul Mishra", "Sanya Arora", "Deepak Choudhary", "Aishwarya Pillai",
  "Kunal Deshpande", "Bhavna Singh", "Tarun Tiwari", "Simran Kaur", "Manish Jain",
  "Neha Bhatt", "Gaurav Sengupta", "Ritika Sharma", "Abhishek Dubey", "Swati Gokhale",
  "Saurabh Pandey", "Pallavi Naik", "Devansh Shah", "Komal Thakur", "Omkar Patil",
  "Roshni Sen", "Vivek Nambiar", "Jhanvi Rao", "Ritesh Kumar", "Tanya Srivastava",
];

function buildVolunteers(slots: Slot[]): Volunteer[] {
  const roles: VolunteerRole[] = ["tech", "crowd", "logistics", "general"];
  return VOLUNTEER_NAMES.map((name, idx) => {
    const id = `VOL-${String(idx + 1).padStart(2, "0")}`;
    const role = roles[idx % roles.length];
    // Realistic shifts: 26 full-fest, 12 Day-1-heavy (with evening/Day-2 overlap), 12 Day-2-heavy
    let availableSlots: string[];
    if (idx < 26) {
      availableSlots = slots.map((s) => s.id);
    } else if (idx < 38) {
      availableSlots = ["S1", "S2", "S3", "S4"];
    } else {
      availableSlots = ["S2", "S3", "S4", "S5", "S6"];
    }
    return { id, name, role, availableSlots };
  });
}

const TARANG_SLOTS: Slot[] = [
  { id: "S1", day: 1, label: "Day 1 · Morning", shortLabel: "D1 AM", timeRange: "09:00 – 11:30", order: 1 },
  { id: "S2", day: 1, label: "Day 1 · Afternoon", shortLabel: "D1 PM", timeRange: "12:30 – 15:00", order: 2 },
  { id: "S3", day: 1, label: "Day 1 · Evening", shortLabel: "D1 Eve", timeRange: "16:00 – 19:00", order: 3 },
  { id: "S4", day: 2, label: "Day 2 · Morning", shortLabel: "D2 AM", timeRange: "09:00 – 11:30", order: 4 },
  { id: "S5", day: 2, label: "Day 2 · Afternoon", shortLabel: "D2 PM", timeRange: "12:30 – 15:00", order: 5 },
  { id: "S6", day: 2, label: "Day 2 · Evening", shortLabel: "D2 Eve", timeRange: "16:00 – 19:00", order: 6 },
];

export const TARANG_FULL_SCENARIO: CrisisScenario = {
  id: "tarang-26",
  name: "Tarang '26 — Full Festival",
  tagline: "5,000 attendees · 50 volunteers · 10 venues · 30 events · ₹5.00L",
  description:
    "Full 2-day campus festival operations scenario with sequential disruptions: Day 1 morning locks, keynote cancels, two venues close, title sponsor cuts 30% (₹1.50L), 8 volunteers drop out, and a workshop surges past its room limit.",
  festivalName: "Tarang '26",
  initialBudget: 500000,
  slots: TARANG_SLOTS,
  venues: [
    { id: "V1", name: "Main Amphitheatre", building: "North Quad", capacity: 600, rentalCost: 10000, type: "stage", indoor: false },
    { id: "V2", name: "Tagore Auditorium", building: "Admin Block", capacity: 420, rentalCost: 9000, type: "auditorium", indoor: true },
    { id: "V3", name: "Central Open Lawn", building: "Campus Heart", capacity: 500, rentalCost: 7500, type: "outdoor", indoor: false },
    { id: "V4", name: "Convention Hall A", building: "Academic Wing", capacity: 280, rentalCost: 6000, type: "hall", indoor: true },
    { id: "V5", name: "Seminar Hall B", building: "East Wing", capacity: 220, rentalCost: 4500, type: "hall", indoor: true },
    { id: "V6", name: "Lecture Theatre 1", building: "Science Block", capacity: 220, rentalCost: 4000, type: "hall", indoor: true },
    { id: "V7", name: "Innovation Lab", building: "Maker Hub", capacity: 150, rentalCost: 3500, type: "lab", indoor: true },
    { id: "V8", name: "Courtyard Stage", building: "Hostel Spine", capacity: 260, rentalCost: 5000, type: "stage", indoor: false },
    { id: "V9", name: "Black Box Studio", building: "Arts Centre", capacity: 120, rentalCost: 3000, type: "studio", indoor: true },
    { id: "V10", name: "Media Commons", building: "Library Annexe", capacity: 100, rentalCost: 2500, type: "lab", indoor: true },
  ],
  volunteers: buildVolunteers(TARANG_SLOTS),
  // Expected attendance sums to EXACTLY 5,000
  events: [
    // Day 1 Morning (S1) — 900 attendees
    { id: "EV-01", title: "Opening Ceremony & Lamp Lighting", category: "Flagship", expectedAttendance: 400, minStaff: 8, operatingCost: 16000, priority: 5, preferredVenueTypes: ["auditorium", "stage"], preferredSlotId: "S1", preferredRole: "crowd" },
    { id: "EV-02", title: "RoboWars Prelims", category: "Technical", expectedAttendance: 200, minStaff: 6, operatingCost: 12000, priority: 4, preferredVenueTypes: ["hall", "outdoor"], preferredSlotId: "S1", preferredRole: "tech" },
    { id: "EV-03", title: "Classical Instrumental Ensemble", category: "Cultural", expectedAttendance: 140, minStaff: 4, operatingCost: 7000, priority: 3, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S1", preferredRole: "logistics", requiresIndoor: true },
    { id: "EV-04", title: "Product Design Lab", category: "Workshop", expectedAttendance: 80, minStaff: 3, operatingCost: 5000, priority: 3, preferredVenueTypes: ["lab", "studio"], preferredSlotId: "S1", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-05", title: "Campus Sustainability Walk", category: "Community", expectedAttendance: 80, minStaff: 3, operatingCost: 3000, priority: 2, preferredVenueTypes: ["outdoor", "stage"], preferredSlotId: "S1", preferredRole: "logistics" },

    // Day 1 Afternoon (S2) — 890 attendees
    { id: "EV-06", title: "24-Hour AI Hackathon Kickoff", category: "Flagship", expectedAttendance: 260, minStaff: 7, operatingCost: 18000, priority: 5, preferredVenueTypes: ["hall", "auditorium"], preferredSlotId: "S2", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-07", title: "Nukkad Natak — Street Play", category: "Cultural", expectedAttendance: 220, minStaff: 5, operatingCost: 8500, priority: 4, preferredVenueTypes: ["stage", "outdoor"], preferredSlotId: "S2", preferredRole: "crowd" },
    { id: "EV-08", title: "FinTech Founders Panel", category: "Talk", expectedAttendance: 120, minStaff: 4, operatingCost: 11000, priority: 3, preferredVenueTypes: ["hall", "studio"], preferredSlotId: "S2", preferredRole: "logistics", requiresIndoor: true },
    { id: "EV-09", title: "IoT Hardware Bootcamp", category: "Workshop", expectedAttendance: 90, minStaff: 4, operatingCost: 8000, priority: 2, preferredVenueTypes: ["lab"], preferredSlotId: "S2", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-10", title: "Keynote: Responsible AI Systems", category: "Talk", expectedAttendance: 200, minStaff: 5, operatingCost: 19000, priority: 4, preferredVenueTypes: ["auditorium", "hall"], preferredSlotId: "S2", preferredRole: "crowd", requiresIndoor: true, speakerName: "Dr. Meera Nair" },

    // Day 1 Evening (S3) — 960 attendees
    { id: "EV-11", title: "Battle of the Bands", category: "Flagship", expectedAttendance: 380, minStaff: 9, operatingCost: 22000, priority: 5, preferredVenueTypes: ["stage", "outdoor"], preferredSlotId: "S3", preferredRole: "crowd" },
    { id: "EV-12", title: "Stand-Up Comedy Night", category: "Cultural", expectedAttendance: 240, minStaff: 5, operatingCost: 16000, priority: 4, preferredVenueTypes: ["auditorium", "hall"], preferredSlotId: "S3", preferredRole: "crowd", requiresIndoor: true },
    { id: "EV-13", title: "Night Drone Obstacle Trial", category: "Competition", expectedAttendance: 140, minStaff: 5, operatingCost: 9500, priority: 3, preferredVenueTypes: ["outdoor", "stage"], preferredSlotId: "S3", preferredRole: "tech" },
    { id: "EV-14", title: "Generative UI Design Workshop", category: "Workshop", expectedAttendance: 110, minStaff: 4, operatingCost: 6500, priority: 4, preferredVenueTypes: ["lab", "hall"], preferredSlotId: "S3", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-15", title: "Alumni Chai & Mentorship", category: "Community", expectedAttendance: 90, minStaff: 3, operatingCost: 7500, priority: 1, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S3", preferredRole: "logistics" },

    // Day 2 Morning (S4) — 600 attendees
    { id: "EV-16", title: "Startup Pitch Arena Finals", category: "Flagship", expectedAttendance: 220, minStaff: 6, operatingCost: 15000, priority: 5, preferredVenueTypes: ["auditorium", "hall"], preferredSlotId: "S4", preferredRole: "logistics", requiresIndoor: true },
    { id: "EV-17", title: "Competitive Coding Cup", category: "Competition", expectedAttendance: 140, minStaff: 5, operatingCost: 8000, priority: 4, preferredVenueTypes: ["lab", "hall"], preferredSlotId: "S4", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-18", title: "Documentary Photo Critique", category: "Community", expectedAttendance: 60, minStaff: 2, operatingCost: 4500, priority: 1, preferredVenueTypes: ["studio", "lab"], preferredSlotId: "S4", preferredRole: "general" },
    { id: "EV-19", title: "Cybersecurity Capture the Flag", category: "Technical", expectedAttendance: 100, minStaff: 4, operatingCost: 7000, priority: 3, preferredVenueTypes: ["lab"], preferredSlotId: "S4", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-20", title: "Climate Action Roundtable", category: "Talk", expectedAttendance: 80, minStaff: 3, operatingCost: 6000, priority: 2, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S4", preferredRole: "logistics", requiresIndoor: true },

    // Day 2 Afternoon (S5) — 650 attendees
    { id: "EV-21", title: "RoboWars Grand Finale", category: "Flagship", expectedAttendance: 240, minStaff: 7, operatingCost: 16500, priority: 5, preferredVenueTypes: ["hall", "stage"], preferredSlotId: "S5", preferredRole: "tech" },
    { id: "EV-22", title: "Student Short Film Festival", category: "Cultural", expectedAttendance: 130, minStaff: 4, operatingCost: 7500, priority: 3, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S5", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-23", title: "Parliamentary Debate Finals", category: "Competition", expectedAttendance: 90, minStaff: 3, operatingCost: 5500, priority: 2, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S5", preferredRole: "logistics", requiresIndoor: true },
    { id: "EV-24", title: "Cloud Ops & Reliability Clinic", category: "Workshop", expectedAttendance: 80, minStaff: 3, operatingCost: 6000, priority: 3, preferredVenueTypes: ["lab"], preferredSlotId: "S5", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-25", title: "National Campus Quiz Finals", category: "Competition", expectedAttendance: 110, minStaff: 4, operatingCost: 7000, priority: 3, preferredVenueTypes: ["hall", "studio"], preferredSlotId: "S5", preferredRole: "crowd", requiresIndoor: true },

    // Day 2 Evening (S6) — 1,000 attendees
    { id: "EV-26", title: "Closing Gala & Pro Concert", category: "Flagship", expectedAttendance: 450, minStaff: 10, operatingCost: 26000, priority: 5, preferredVenueTypes: ["stage", "outdoor"], preferredSlotId: "S6", preferredRole: "crowd" },
    { id: "EV-27", title: "Choreo & Cultural Finale", category: "Cultural", expectedAttendance: 260, minStaff: 6, operatingCost: 13000, priority: 4, preferredVenueTypes: ["auditorium", "stage"], preferredSlotId: "S6", preferredRole: "crowd" },
    { id: "EV-28", title: "Hardware Makers Expo", category: "Technical", expectedAttendance: 130, minStaff: 4, operatingCost: 8000, priority: 2, preferredVenueTypes: ["hall", "lab"], preferredSlotId: "S6", preferredRole: "tech", requiresIndoor: true },
    { id: "EV-29", title: "Acoustic Unplugged Session", category: "Cultural", expectedAttendance: 100, minStaff: 3, operatingCost: 6500, priority: 2, preferredVenueTypes: ["studio", "outdoor"], preferredSlotId: "S6", preferredRole: "general" },
    { id: "EV-30", title: "Volunteer Appreciation Circle", category: "Community", expectedAttendance: 60, minStaff: 2, operatingCost: 5500, priority: 1, preferredVenueTypes: ["studio", "lab"], preferredSlotId: "S6", preferredRole: "logistics" },
  ],
  defaultUpdates: [
    {
      id: "UPD-1",
      order: 1,
      type: "event_complete",
      title: "Day 1 Morning wraps",
      description: "All Day 1 Morning sessions concluded on schedule and are permanently locked against future edits.",
      slotId: "S1",
    },
    {
      id: "UPD-2",
      order: 2,
      type: "speaker_cancel",
      title: "Keynote speaker cancels",
      description: "Dr. Meera Nair's flight is cancelled; Responsible AI Systems keynote has no confirmed substitute.",
      eventId: "EV-10",
      speakerName: "Dr. Meera Nair",
    },
    {
      id: "UPD-3",
      order: 3,
      type: "venue_close",
      title: "Two venues close",
      description: "Main Amphitheatre (lightning/rain advisory) and Seminar Hall B (HVAC failure) are taken offline immediately.",
      venueIds: ["V1", "V5"],
      reason: "weather safety & HVAC outage",
    },
    {
      id: "UPD-4",
      order: 4,
      type: "sponsor_withdraw",
      title: "Sponsor withdraws ₹1.50L (-30%)",
      description: "Lead sponsor pulls ₹1,50,000, dropping total available budget from ₹5,00,000 to ₹3,50,000.",
      amountCut: 150000,
      sponsorName: "Kinetix Cloud",
    },
    {
      id: "UPD-5",
      order: 5,
      type: "volunteer_drop",
      title: "8 volunteers unavailable",
      description: "8 volunteers are pulled away unexpectedly for mandatory department lab exams.",
      count: 8,
      reason: "exam conflict",
    },
    {
      id: "UPD-6",
      order: 6,
      type: "attendance_surge",
      title: "Workshop registration surge",
      description: "Generative UI Design Workshop RSVPs jump from 110 to 195 after Day 1 demos go viral.",
      eventId: "EV-14",
      newAttendance: 195,
      reason: "viral Day 1 waitlist",
    },
  ],
};

const DEMO_SLOTS: Slot[] = [
  { id: "S1", day: 1, label: "Day 1 · Morning", shortLabel: "D1 AM", timeRange: "10:00 – 12:00", order: 1 },
  { id: "S2", day: 1, label: "Day 1 · Afternoon", shortLabel: "D1 PM", timeRange: "14:00 – 16:00", order: 2 },
  { id: "S3", day: 1, label: "Day 1 · Evening", shortLabel: "D1 Eve", timeRange: "17:00 – 19:00", order: 3 },
];

export const HACKATHON_DEMO_SCENARIO: CrisisScenario = {
  id: "demo-case",
  name: "Official Demo Case (200-Seat Workshop)",
  tagline: "Budget ₹5L → ₹3.5L · 200-seat room lost · 120 vs 220 seat choices",
  description:
    "Exact walkthrough from the problem statement: the budget drops 30% to ₹3,50,000 and a 200-attendee workshop loses its room. The smaller 120-seat room is rejected while the 220-seat venue is selected.",
  festivalName: "Tarang '26 · Demo",
  initialBudget: 500000,
  slots: DEMO_SLOTS,
  venues: [
    { id: "V1", name: "Main Seminar Hall", building: "Block A", capacity: 240, rentalCost: 30000, type: "hall", indoor: true },
    { id: "V2", name: "Mini Conference Room", building: "Block B", capacity: 120, rentalCost: 22000, type: "studio", indoor: true },
    { id: "V3", name: "East Auditorium Annex", building: "Block C", capacity: 220, rentalCost: 35000, type: "hall", indoor: true },
    { id: "V4", name: "Central Hall", building: "Main Wing", capacity: 320, rentalCost: 65000, type: "auditorium", indoor: true },
    { id: "V5", name: "Open Courtyard", building: "Quad", capacity: 280, rentalCost: 40000, type: "outdoor", indoor: false },
  ],
  volunteers: buildVolunteers(DEMO_SLOTS).slice(0, 20),
  events: [
    { id: "DM-01", title: "Opening Address", category: "Flagship", expectedAttendance: 250, minStaff: 6, operatingCost: 60000, priority: 5, preferredVenueTypes: ["auditorium", "hall"], preferredSlotId: "S1", preferredRole: "crowd", requiresIndoor: true },
    { id: "DM-02", title: "Applied AI Workshop (200 seats)", category: "Workshop", expectedAttendance: 200, minStaff: 6, operatingCost: 55000, priority: 5, preferredVenueTypes: ["hall"], preferredSlotId: "S2", preferredRole: "tech", requiresIndoor: true },
    { id: "DM-03", title: "Design Systems Clinic", category: "Workshop", expectedAttendance: 110, minStaff: 4, operatingCost: 40000, priority: 3, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S3", preferredRole: "tech", requiresIndoor: true },
    { id: "DM-04", title: "Acoustic Showcase", category: "Cultural", expectedAttendance: 260, minStaff: 5, operatingCost: 85000, priority: 2, preferredVenueTypes: ["outdoor", "auditorium"], preferredSlotId: "S3", preferredRole: "crowd" },
    { id: "DM-05", title: "Founders Fireside", category: "Talk", expectedAttendance: 100, minStaff: 3, operatingCost: 45000, priority: 3, preferredVenueTypes: ["studio", "hall"], preferredSlotId: "S3", preferredRole: "logistics", requiresIndoor: true },
  ],
  defaultUpdates: [
    {
      id: "DUPD-1",
      order: 1,
      type: "event_complete",
      title: "Opening Address wraps",
      description: "Day 1 Morning session is completed and locked permanently.",
      slotId: "S1",
    },
    {
      id: "DUPD-2",
      order: 2,
      type: "sponsor_withdraw",
      title: "Budget drops 30% (₹5L → ₹3.5L)",
      description: "Sponsor reduces available funds by ₹1,50,000 to ₹3,50,000.",
      amountCut: 150000,
      sponsorName: "Demo Sponsor",
    },
    {
      id: "DUPD-3",
      order: 3,
      type: "venue_close",
      title: "Workshop loses Main Seminar Hall",
      description: "Main Seminar Hall (240 seats) closes. Replacements available: 120-seat room (too small) and 220-seat annex (fits 200).",
      venueIds: ["V1"],
      reason: "urgent electrical repair",
    },
  ],
};

export const SCENARIOS: CrisisScenario[] = [
  TARANG_FULL_SCENARIO,
  HACKATHON_DEMO_SCENARIO,
];

export function getScenarioById(id: string): CrisisScenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
