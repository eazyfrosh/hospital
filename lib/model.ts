export const roles = [
  "Patient",
  "Doctor",
  "Super Administrator",
  "Hospital Administrator",
  "Nurse",
  "Receptionist",
  "Laboratory Technician",
  "Pharmacist",
  "Billing Officer",
  "Content Manager",
] as const;
export type Role = (typeof roles)[number];
export const isAdmin = (role: string) => role.includes("Administrator");
export const visits = ["In person", "Virtual", "Follow-up"];
export const statuses = [
  "Pending",
  "Confirmed",
  "Checked In",
  "In Progress",
  "Completed",
  "Cancelled",
  "Rescheduled",
  "No Show",
  "Held",
  "Waitlisted",
];
export const active = (status: string) =>
  ["Pending", "Confirmed", "Checked In", "In Progress", "Held"].includes(
    status,
  );
export const specialties = [
  [
    "Cardiology",
    "Heart consultations, rhythm assessment and follow-up care.",
    31,
  ],
  [
    "Neurology",
    "Appointments for concerns involving the brain, spine and nerves.",
    34,
  ],
  ["Oncology", "Cancer consultations, care planning and ongoing support.", 32],
  [
    "Orthopedics",
    "Joint, bone and sports injury care, from assessment to recovery.",
    19,
  ],
  [
    "Pediatrics",
    "Checkups, developmental visits and support for growing families.",
    25,
  ],
  [
    "General Medicine",
    "A first point of contact for checkups and ongoing care.",
    23,
  ],
  ["Dermatology", "Consultations for skin, hair and nail concerns.", 16],
  [
    "Obstetrics & Gynecology",
    "Reproductive health, pregnancy care and postpartum visits.",
    11,
  ],
  ["Urology", "Specialist assessment of urinary and reproductive health.", 14],
  [
    "Gastroenterology",
    "Digestive health consultations and endoscopy planning.",
    29,
  ],
  [
    "Emergency Medicine",
    "Emergency assessment and coordination of urgent care.",
    30,
  ],
  [
    "General Surgery",
    "Surgical consultations, procedure planning and follow-up.",
    13,
  ],
] as const;
export type Topic = {
  id: string;
  name: string;
  description: string;
  image: string;
};
export type Doctor = Topic & {
  department: string;
  location: string;
  qualification: string;
  years: number;
  languages: string;
  fee: number;
  duration: number;
  start: number;
  end: number;
  days: string;
  holidays: string;
  types: string[];
  enabled: boolean;
  approval: boolean;
};
export const topic = (
  id: string,
  name: string,
  description: string,
  image: number | string,
): Topic => ({ id, name, description, image: "/media/" + image + ".webp" });
export const currency = "USD";
export const defaultSite = {
  name: "Alderwell",
  logo: "/mark.svg",
  navy: "#092c49",
  accent: "#00776f",
  headline: "Exceptional care.",
  second: "Always personal.",
  subtitle:
    "Find a specialist, book an appointment and manage your care in one place.",
  hero: "/media/welcome.webp",
  phone: "+1 (202) 555-0148",
  emergency: "+1 (202) 555-0108",
  email: "care@alderwell.example",
  hours: "Monday to Saturday, 8 am to 6 pm",
  insurers:
    "Bring your insurance card and ask your insurer about coverage before your visit.",
  footer: "Specialist care, close to home.",
  seo: "Explore care, meet our doctors and schedule your next visit.",
  news: "Saturday appointments are available at our main campus.",
  nav: "Home|Find a Doctor|Medical Services|Patients & Visitors|Locations|Health & Wellness|About Us|Contact",
  sections: "specialties,about,doctors,facilities,locations,articles,faq",
  zone: "Africa/Lagos",
  currency,
  open: 8,
  close: 18,
  prepay: false,
  departments: specialties.map(([name, d, i], k) => topic("s" + k, name, d, i)),
  locations: [
    topic(
      "l0",
      "Main Hospital",
      "10 Linden Avenue, Central District. Enter through the main atrium for reception and inpatient admissions.",
      9,
    ),
    topic(
      "l1",
      "Riverside Clinic",
      "22 Riverside Walk, Garden District. Ground-floor outpatient suites with step-free access.",
      8,
    ),
  ],
  articles: [
    topic(
      "a0",
      "Make the most of your next checkup",
      "Write down what you want to discuss, starting with your top concern. Bring a list of medicines, recent test reports and your questions. Before you leave, ask who to contact about results and when to book a follow-up.",
      23,
    ),
    topic(
      "a1",
      "Preparing for a virtual visit",
      "Choose a quiet, private room. Charge your device and test the camera, sound and connection. Sign in to the patient portal ahead of time. Check with the care team about documents to have ready.",
      7,
    ),
    topic(
      "a2",
      "How to support someone in hospital",
      "Ask when your loved one would welcome a visit and check with the ward first. Offer practical help such as organising transport, picking up personal items or sharing updates with permission.",
      25,
    ),
  ],
  faqs: [
    topic(
      "f0",
      "How do I book a visit?",
      "Choose a specialty and location, then select a clinician and an open time. Review the fee before confirming. You can manage the visit in your portal.",
      8,
    ),
    topic(
      "f1",
      "Can I change my appointment?",
      "Open Appointments in your portal. Choose Reschedule on a future visit and pick an available time. Your original slot stays reserved until you confirm the change.",
      8,
    ),
    topic(
      "f2",
      "What should I bring?",
      "Please bring your appointment reference, identification, insurance details and any relevant referral letters or recent reports.",
      8,
    ),
    topic(
      "f3",
      "Where can I find my results?",
      "Sign in and open Laboratory. Your reports appear there after review and release by your care team.",
      8,
    ),
  ],
};
export type Site = typeof defaultSite;
export const staffNames = [
  "Daniel Okafor",
  "Anika Shah",
  "James Reed",
  "Mei Chen",
  "Zara Cole",
  "Samuel Adeyemi",
  "Helen Wood",
  "Ravi Mehta",
  "Amara Bello",
  "Idris Ali",
  "Grace King",
  "Chidi Udo",
];
export const initialDoctors: Doctor[] = staffNames.map((name, i) => ({
  ...topic(
    "d" + i,
    "Dr. " + name,
    specialties[i][1] +
      " Dr. " +
      name.split(" ")[1] +
      " works with patients and families to plan each visit and coordinate follow-up with their referring clinician.",
    i < 9 ? "d" + i : [2, 4, 5][i - 9],
  ),
  qualification: i % 3 ? "MBBS, FMCP" : "MD, MSc",
  years: 8 + ((i * 7 + 8) % 14),
  department: "s" + i,
  location: "l" + (i % 2),
  languages: [
    "English, Igbo",
    "English, Hindi",
    "English, French",
    "English, Mandarin",
    "English, Yoruba",
  ][i % 5],
  fee: 20 + (i % 4) * 5,
  duration: 30,
  start: 9,
  end: 16,
  days: "1,2,3,4,5,6",
  holidays: "",
  types:
    i === 10 ? ["Follow-up"] : i === 11 ? ["In person", "Follow-up"] : visits,
  enabled: true,
  approval: i === 11,
}));
export type User = {
  id: string;
  name: string;
  role: Role;
  email: string;
  phone: string;
  enabled: boolean;
  contact?: string;
  insurance?: string;
  alerts?: boolean;
  registered?: string;
  consent?: string;
};
export type Appointment = {
  id: string;
  patient: string;
  doctor: string;
  day: string;
  time: string;
  type: string;
  status: string;
  duration: number;
  fee: number;
  expires?: number;
  prior?: string;
  reminded?: boolean;
};
export type Invoice = {
  id: string;
  patient: string;
  visit: string;
  title: string;
  amount: number;
  status: string;
  reference?: string;
  attempts?: string[];
  paidAt?: string;
  currency: string;
};
export type Entry = {
  id: string;
  kind: string;
  patient: string;
  doctor: string;
  author: string;
  body: string;
  status: string;
  date: string;
  previous?: string;
  visit?: string;
  file?: string;
  assignee?: string;
};
export type Audit = {
  id: string;
  user: string;
  date: string;
  action: string;
  target: string;
};
export type PublicData = {
  site: Site;
  doctors: Doctor[];
  busy: string[];
  now: string;
  demo: boolean;
  pay: boolean;
};
export type View = PublicData & {
  browserDemo?: boolean;
  user?: User;
  users: User[];
  appointments: Appointment[];
  invoices: Invoice[];
  entries: Entry[];
  audit: Audit[];
  draft?: Site;
};
export const blank: View = {
  site: defaultSite,
  doctors: initialDoctors,
  busy: [],
  now: "",
  demo: true,
  pay: false,
  users: [],
  appointments: [],
  invoices: [],
  entries: [],
  audit: [],
};
export const label = (list: { id: string; name: string }[], id: string) =>
  list.find((x) => x.id === id)?.name || id;
export const cents = (amount: number) => Math.round(amount * 100);
export const money = (fee: number, s: Pick<Site, "currency">) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: s.currency,
    maximumFractionDigits: 2,
  }).format(fee);
export function clock(zone: string, at = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}
export const plus = (day: string, i: number) =>
  new Date(Date.parse(day.slice(0, 10) + "T00:00:00Z") + i * 86400000)
    .toISOString()
    .slice(0, 10);
export const pretty = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export const tick = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const key = (doc: string, day: string, m: number) =>
  doc + "_" + day + "_" + tick(m);
export const minutes = (t: string) =>
  Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export function busyTimes(a: Appointment[]) {
  return a
    .filter((x) => active(x.status) && (!x.expires || x.expires > Date.now()))
    .flatMap((x) =>
      Array.from({ length: x.duration / 15 }, (_, i) =>
        key(x.doctor, x.day, minutes(x.time) + 15 * i),
      ),
    );
}
export function slots(d: Doctor, day: string, v: PublicData) {
  const results: string[] = [];
  if (
    !d.enabled ||
    !v.now ||
    !d.days
      .split(",")
      .includes(String(new Date(day + "T00:00Z").getUTCDay())) ||
    d.holidays.includes(day) ||
    day > plus(v.now, 60) ||
    d.duration < 15
  )
    return results;
  for (
    let m = Math.max(v.site.open, d.start) * 60;
    m + d.duration <= Math.min(d.end, v.site.close) * 60;
    m += d.duration
  ) {
    if (day + "T" + tick(m) <= v.now) continue;
    if (
      Array.from({ length: d.duration / 15 }, (_, i) =>
        key(d.id, day, m + i * 15),
      ).every((k) => !v.busy.includes(k))
    )
      results.push(tick(m));
  }
  return results;
}
export function days(d: Doctor, v: PublicData) {
  if (!v.now) return [];
  return Array.from({ length: 61 }, (_, i) => plus(v.now, i)).filter(
    (day) => slots(d, day, v).length,
  );
}
export const routes = [
  "",
  "doctors",
  "services",
  "patients",
  "locations",
  "wellness",
  "about",
  "contact",
];
export const resources: Record<string, [string, string, string, number]> = {
  about: [
    "About our hospital",
    "Our model brings outpatient clinics, inpatient teams and specialist care together. A single patient portal connects appointments, messages and released records.",
    "Our facilities include consultation rooms, operating theatres and a clinical laboratory. Our research programme focuses on improving the experience of moving between services.",
    9,
  ],
  patients: [
    "Patients & visitors",
    "Plan your visit, find a ward and get support with your account. Our reception team can help arrange step-free access or interpreter assistance.",
    "Use the main entrance for appointments. For a ward visit, check in with reception before going upstairs.",
    8,
  ],
  admissions: [
    "Admission information",
    "Check your arrival time with the admissions team. Bring identification, a referral if applicable, and your insurance or payment information.",
    "Pack personal essentials and a list of your medicines. Ask the ward about storage and overnight visitor arrangements.",
    11,
  ],
  visiting: [
    "Visiting hours",
    "General ward hours are 11 am to 1 pm and 4 pm to 7 pm daily. Please check with the ward before making a journey.",
    "Two visitors are welcome at a time. Some units have different arrangements for children and overnight carers.",
    25,
  ],
  insurance: [
    "Insurance & billing",
    "Check your cover, referral requirements and any out-of-pocket costs with your insurer.",
    "You can view invoices and download payment receipts in the billing section of your portal.",
    7,
  ],
  virtual: [
    "Virtual consultations",
    "Select Virtual when booking an eligible specialist. Use a private space with a stable connection and a camera.",
    "When your appointment is confirmed, check Virtual visits in your portal. Only your care team can provide a meeting link.",
    7,
  ],
  emergency: [
    "Emergency care",
    "For a medical emergency, contact local emergency services immediately. Routine appointment requests and portal messages are not monitored for emergencies.",
    "This demonstration website cannot provide emergency assistance or dispatch an ambulance.",
    30,
  ],
  careers: [
    "Careers",
    "Our teams work across clinical care, patient services, technology and operations.",
    "There are no open positions listed at the moment. New vacancies will appear on this page.",
    12,
  ],
  privacy: [
    "Privacy notice",
    "This development version is for fictional information only. Account, appointment, billing and care entries are stored to run the demonstration.",
    "Shared demo profiles are accessible to other demo sessions. Do not submit personal or medical information. Contact the site operator to arrange removal of test data.",
    8,
  ],
  terms: [
    "Terms of use",
    "This is a software demonstration. Appointments do not reserve care at a real facility. No physician relationship is created.",
    "Use only synthetic information. The site does not provide medical advice, emergency services or live treatment.",
    9,
  ],
  accessibility: [
    "Accessibility",
    "Use Tab to navigate controls, Enter to activate links and Escape to dismiss menus. A skip link leads to main content.",
    "Text can be enlarged using browser zoom. Please report access problems through Contact and mention the device and page involved.",
    8,
  ],
  technology: [
    "Technology & research",
    "Clinical teams use imaging, surgical equipment and laboratory instruments to coordinate care.",
    "Research activity in this example focuses on improving communication across departments and reducing delays between testing and follow-up.",
    16,
  ],
};
export const patientLinks = [
  "admissions",
  "visiting",
  "insurance",
  "virtual",
  "emergency",
  "faq",
];
