import type {
  Farm,
  FarmHolding,
  FarmListing,
  FarmOrder,
  PendingHealthRecord,
} from "@/types/farm";
import { makeDelivery } from "@/lib/farm";

export const farms = {
  greenValley: { id: "gv", name: "Green Valley Farm", verified: true, rating: 4.9, district: "Musanze District", about: "Family farm raising goats, pigs and broilers with a vet on retainer." },
  lakeside: { id: "lh", name: "Lakeside Hatchery", verified: true, rating: 4.8, district: "Rubavu District", about: "Commercial hatchery supplying chicks, pullets and ducklings across the region." },
  hillcrest: { id: "hd", name: "Hillcrest Dairy", verified: true, rating: 4.7, district: "Nyagatare District", about: "Dairy cattle and Dorper sheep, with full herd records." },
  blueWater: { id: "bw", name: "Blue Water Aquafarm", verified: false, rating: 4.4, district: "Kayonza District", about: "New fish farm. Verification in progress." },
} satisfies Record<string, Farm>;

/** The farm the demo seller account operates. Real access control belongs to the backend. */
export const OWN_FARM_ID = farms.greenValley.id;

const vet = (name: string, clinic?: string) => ({ name, clinic });
const uwase = vet("Dr. Uwase", "Musanze Veterinary Clinic");
const mugisha = vet("Dr. Mugisha", "Rubavu Animal Health");

export const farmListings: FarmListing[] = [
  {
    id: "f1", type: "individual", title: "Nala, Saanen dairy doe", categoryId: "goats", breed: "Saanen",
    description: "Calm, high-yielding dairy doe. Milked daily, easy to handle, in good body condition.",
    ageText: "3 years", gender: "Female", purpose: "Dairy", price: 350, sold: false,
    farm: farms.greenValley, images: [], listedOn: "2026-11-24",
    delivery: makeDelivery({ platformFee: 45, seller: { fee: 20, areas: ["Musanze", "Kigali"], leadTimeDays: 2 }, pickup: true }),
    health: {
      identification: { kind: "tag", value: "RW-GV-0412" },
      vaccinations: [
        { id: "f1-v1", vaccine: "PPR", date: "2026-08-10", nextDue: "2027-08-10", vet: uwase, scope: "animal", status: "verified" },
        { id: "f1-v2", vaccine: "Clostridial (CDT)", date: "2026-08-10", nextDue: "2027-02-10", vet: uwase, scope: "animal", status: "pending" },
      ],
      treatments: [{ id: "f1-t1", date: "2026-09-01", treatment: "Deworming", reason: "Routine", vet: uwase }],
      certificates: [{ id: "f1-c1", title: "Veterinary health certificate", issuedBy: "Dr. Uwase", issuedOn: "2026-11-20", fileName: "nala-health-cert.pdf", status: "verified" }],
    },
  },
  {
    id: "f2", type: "individual", title: "Imana, Friesian heifer", categoryId: "cows", breed: "Friesian",
    description: "Well-grown Friesian heifer from a documented milking line. Ready for first service.",
    ageText: "20 months", gender: "Female", purpose: "Dairy", price: 1400, sold: false,
    farm: farms.hillcrest, images: [], listedOn: "2026-11-30",
    delivery: makeDelivery({ platformFee: 120, pickup: true }),
    health: {
      identification: { kind: "tag", value: "RW-HD-2207" },
      vaccinations: [
        { id: "f2-v1", vaccine: "Foot-and-mouth disease", date: "2026-07-15", nextDue: "2027-01-15", vet: vet("Dr. Karemera", "Nyagatare Livestock Services"), scope: "animal", status: "verified" },
        { id: "f2-v2", vaccine: "Brucellosis (S19)", date: "2026-06-01", vet: vet("Dr. Karemera", "Nyagatare Livestock Services"), scope: "animal", status: "verified" },
        { id: "f2-v3", vaccine: "Lumpy skin disease", date: "2026-07-15", nextDue: "2027-07-15", vet: vet("Dr. Karemera", "Nyagatare Livestock Services"), scope: "animal", status: "pending" },
      ],
      treatments: [],
      certificates: [{ id: "f2-c1", title: "Herd health certificate", issuedBy: "Dr. Karemera", issuedOn: "2026-11-25", fileName: "imana-herd-cert.pdf", status: "verified" }],
    },
  },
  {
    id: "f3", type: "batch", title: "Cobb 500 day-old broiler chicks", categoryId: "chickens", breed: "Cobb 500 (broiler)",
    description: "Day-old broiler chicks, vaccinated at the hatchery. Packed in ventilated boxes of 50.",
    ageText: "Day-old", pricePerAnimal: 1.2, minOrder: 50, stock: { available: 800, reserved: 200, sold: 100 },
    farm: farms.greenValley, images: [], listedOn: "2026-12-01",
    delivery: makeDelivery({ platformFee: 30, seller: { fee: 15, areas: ["Musanze", "Kigali", "Rubavu"], leadTimeDays: 1 }, pickup: true }),
    health: {
      identification: { kind: "batch", value: "GV-BR-2026-12A" },
      vaccinations: [
        { id: "f3-v1", vaccine: "Marek's disease", date: "2026-12-08", vet: mugisha, scope: "batch", status: "verified" },
        { id: "f3-v2", vaccine: "Newcastle disease (day 1)", date: "2026-12-10", nextDue: "2026-12-31", vet: mugisha, scope: "batch", status: "pending" },
      ],
      treatments: [],
      certificates: [{ id: "f3-c1", title: "Hatchery health certificate", issuedBy: "Rubavu Animal Health", issuedOn: "2026-12-09", fileName: "gv-br-12a-cert.pdf", status: "pending" }],
    },
  },
  {
    id: "f4", type: "batch", title: "Isa Brown layer pullets, 16 weeks", categoryId: "chickens", breed: "Isa Brown (layer)",
    description: "Point-of-lay pullets, fully vaccinated and ready to start laying within 3 weeks.",
    ageText: "16 weeks", pricePerAnimal: 9.5, minOrder: 10, stock: { available: 120, reserved: 30, sold: 0 },
    farm: farms.lakeside, images: [], listedOn: "2026-11-18",
    delivery: makeDelivery({ platformFee: 25, seller: { fee: 10, areas: ["Rubavu", "Musanze"], leadTimeDays: 2 } }),
    health: {
      identification: { kind: "batch", value: "LH-IB-2026-11C" },
      vaccinations: [
        { id: "f4-v1", vaccine: "Marek's disease", date: "2026-08-25", vet: mugisha, scope: "batch", status: "verified" },
        { id: "f4-v2", vaccine: "Newcastle disease", date: "2026-12-01", nextDue: "2027-02-01", vet: mugisha, scope: "batch", status: "verified" },
        { id: "f4-v3", vaccine: "Fowl pox", date: "2026-12-05", vet: mugisha, scope: "batch", status: "pending" },
      ],
      treatments: [{ id: "f4-t1", date: "2026-10-20", treatment: "Deworming", reason: "Routine flock programme", vet: mugisha }],
      certificates: [{ id: "f4-c1", title: "Flock health certificate", issuedBy: "Rubavu Animal Health", issuedOn: "2026-12-06", fileName: "lh-ib-11c-cert.pdf", status: "verified" }],
    },
  },
  {
    id: "f5", type: "batch", title: "Nile tilapia fingerlings", categoryId: "fish", breed: "Nile tilapia",
    description: "Mono-sex male fingerlings, 5 to 8 g. Delivered in oxygenated bags.",
    ageText: "6 weeks", pricePerAnimal: 0.15, minOrder: 500, stock: { available: 8000, reserved: 2000, sold: 0 },
    farm: farms.blueWater, images: [], listedOn: "2026-12-05",
    delivery: makeDelivery({ seller: { fee: 40, areas: ["Kayonza", "Kigali", "Rwamagana"], leadTimeDays: 1 }, pickup: true }),
    health: {
      identification: { kind: "batch", value: "BW-NT-2026-12B" },
      vaccinations: [],
      treatments: [{ id: "f5-t1", date: "2026-12-05", treatment: "Salt-bath prophylaxis", reason: "Pre-sale disease prevention" }],
      certificates: [{ id: "f5-c1", title: "Water quality and disease-free certificate", issuedBy: "Aquaculture lab", issuedOn: "2026-12-04", fileName: "bw-nt-12b-lab.pdf", status: "pending" }],
    },
  },
  {
    id: "f6", type: "batch", title: "Large White weaner piglets", categoryId: "pigs", breed: "Large White",
    description: "Weaned, dewormed piglets from a closed herd. Sold in pairs or more.",
    ageText: "8 weeks", pricePerAnimal: 65, minOrder: 2, stock: { available: 14, reserved: 6, sold: 0 },
    farm: farms.greenValley, images: [], listedOn: "2026-11-28",
    delivery: makeDelivery({ platformFee: 60, pickup: true }),
    health: {
      identification: { kind: "batch", value: "GV-PG-2026-10A" },
      vaccinations: [{ id: "f6-v1", vaccine: "Swine erysipelas", date: "2026-11-15", nextDue: "2027-05-15", vet: uwase, scope: "batch", status: "verified" }],
      treatments: [
        { id: "f6-t1", date: "2026-10-12", treatment: "Iron injection", reason: "Standard piglet care", vet: uwase },
        { id: "f6-t2", date: "2026-11-20", treatment: "Deworming", reason: "Pre-weaning", vet: uwase },
      ],
      certificates: [{ id: "f6-c1", title: "Closed-herd health statement", issuedBy: "Dr. Uwase", issuedOn: "2026-11-26", fileName: "gv-pg-10a-statement.pdf", status: "pending" }],
    },
  },
  {
    id: "f7", type: "batch", title: "Dorper weaned lambs", categoryId: "sheep", breed: "Dorper",
    description: "Weaned Dorper lambs with good frame. Suitable for breeding or fattening.",
    ageText: "4 months", pricePerAnimal: 140, minOrder: 1, stock: { available: 12, reserved: 3, sold: 0 },
    farm: farms.hillcrest, images: [], listedOn: "2026-11-10",
    delivery: makeDelivery({ platformFee: 70, seller: { fee: 35, areas: ["Nyagatare", "Gatsibo"], leadTimeDays: 3 }, pickup: true }),
    health: {
      identification: { kind: "batch", value: "HD-DL-2026-09B" },
      vaccinations: [
        { id: "f7-v1", vaccine: "PPR", date: "2026-10-20", nextDue: "2027-10-20", vet: vet("Dr. Karemera", "Nyagatare Livestock Services"), scope: "batch", status: "verified" },
        { id: "f7-v2", vaccine: "Sheep pox", date: "2026-10-20", vet: vet("Dr. Karemera", "Nyagatare Livestock Services"), scope: "batch", status: "pending" },
      ],
      treatments: [{ id: "f7-t1", date: "2026-11-01", treatment: "Deworming", reason: "Routine", vet: vet("Dr. Karemera") }],
      certificates: [{ id: "f7-c1", title: "Flock health certificate", issuedBy: "Dr. Karemera", issuedOn: "2026-11-05", fileName: "hd-dl-09b-cert.pdf", status: "verified" }],
    },
  },
  {
    id: "f8", type: "upcoming", kind: "hatch", title: "Kuroiler chicks, January hatch", categoryId: "chickens", breed: "Kuroiler",
    description: "Dual-purpose Kuroiler chicks from a vaccinated parent flock. Eggs are in the incubator pipeline; the date is an estimate.",
    ageText: "Day-old", pricePerAnimal: 1.5, minOrder: 25, expectedDate: "2027-01-04", expectedLatestDate: "2027-01-11", availability: "expected",
    expectedQuantity: 600, preorderedQuantity: 240, depositPercent: 20,
    farm: farms.lakeside, images: [], listedOn: "2026-12-10",
    delivery: makeDelivery({ platformFee: 25, pickup: true }),
    health: {
      identification: { kind: "batch", value: "LH-KU-2027-01A" },
      vaccinations: [{ id: "f8-v1", vaccine: "Newcastle disease (parent flock)", date: "2026-11-10", nextDue: "2027-02-10", vet: mugisha, scope: "batch", status: "verified" }],
      treatments: [],
      certificates: [{ id: "f8-c1", title: "Parent flock health certificate", issuedBy: "Rubavu Animal Health", issuedOn: "2026-11-12", fileName: "lh-ku-01a-parent.pdf", status: "pending" }],
    },
  },
  {
    id: "f9", type: "upcoming", kind: "birth", title: "Boer kids, February births", categoryId: "goats", breed: "Boer",
    description: "Boer kids from vet-confirmed pregnancies. Reserve your pick of the litter in advance.",
    ageText: "Newborn (weaned at 8 weeks)", pricePerAnimal: 120, minOrder: 1, expectedDate: "2027-02-12", expectedLatestDate: "2027-02-20", availability: "confirmed",
    expectedQuantity: 6, preorderedQuantity: 3, depositPercent: 30,
    farm: farms.greenValley, images: [], listedOn: "2026-12-06",
    delivery: makeDelivery({ seller: { fee: 30, areas: ["Musanze", "Kigali"], leadTimeDays: 3 }, pickup: true }),
    health: {
      identification: { kind: "batch", value: "GV-BK-2027-02A" },
      vaccinations: [{ id: "f9-v1", vaccine: "CDT (dams, pre-kidding)", date: "2026-12-01", nextDue: "2027-06-01", vet: uwase, scope: "batch", status: "pending" }],
      treatments: [],
      certificates: [{ id: "f9-c1", title: "Pregnancy confirmation (vet scan)", issuedBy: "Dr. Uwase", issuedOn: "2026-12-05", fileName: "gv-bk-02a-scan.pdf", status: "verified" }],
    },
  },
  {
    id: "f10", type: "upcoming", kind: "hatch", title: "Pekin ducklings, late December hatch", categoryId: "ducks", breed: "Pekin",
    description: "Pekin ducklings hatching in two weeks. Hatch is under way, so date and quantity are confirmed.",
    ageText: "Day-old", pricePerAnimal: 2.2, minOrder: 10, expectedDate: "2026-12-28", availability: "confirmed",
    expectedQuantity: 300, preorderedQuantity: 90, depositPercent: 20,
    farm: farms.lakeside, images: [], listedOn: "2026-12-08",
    delivery: makeDelivery({ platformFee: 20, seller: { fee: 10, areas: ["Rubavu", "Musanze"], leadTimeDays: 1 }, pickup: true }),
    health: {
      identification: { kind: "batch", value: "LH-PD-2026-12A" },
      vaccinations: [{ id: "f10-v1", vaccine: "Duck viral hepatitis (parent flock)", date: "2026-11-20", vet: mugisha, scope: "batch", status: "pending" }],
      treatments: [],
      certificates: [],
    },
  },
];

export const getFarmListing = (id: string): FarmListing | undefined => farmListings.find((l) => l.id === id);

export const farmOrders: FarmOrder[] = [
  { id: "FO-3021", listingId: "f3", buyer: "Aline M.", kind: "order", quantity: 120, unitPrice: 1.2, delivery: "seller", deliveryFee: 15, status: "Reserved", date: "2026-12-12", preferredDate: "2026-12-20" },
  { id: "FO-3022", listingId: "f3", buyer: "Eric N.", kind: "order", quantity: 80, unitPrice: 1.2, delivery: "pickup", deliveryFee: 0, status: "Reserved", date: "2026-12-11", preferredDate: "2026-12-18" },
  { id: "FO-3028", listingId: "f3", buyer: "Jean B.", kind: "order", quantity: 100, unitPrice: 1.2, delivery: "platform", deliveryFee: 30, status: "Delivered", date: "2026-12-02" },
  { id: "FO-3023", listingId: "f6", buyer: "Grace K.", kind: "order", quantity: 4, unitPrice: 65, delivery: "platform", deliveryFee: 60, status: "Reserved", date: "2026-12-10", preferredDate: "2026-12-22" },
  { id: "FO-3024", listingId: "f6", buyer: "Patrick H.", kind: "order", quantity: 2, unitPrice: 65, delivery: "pickup", deliveryFee: 0, status: "Requested", date: "2026-12-13" },
  { id: "FO-3025", listingId: "f9", buyer: "Claire U.", kind: "preorder", quantity: 2, unitPrice: 120, delivery: "pickup", deliveryFee: 0, status: "Requested", date: "2026-12-09", depositPercent: 30, preferredDate: "2027-02-15" },
  { id: "FO-3026", listingId: "f9", buyer: "Samuel R.", kind: "preorder", quantity: 1, unitPrice: 120, delivery: "seller", deliveryFee: 30, status: "Requested", date: "2026-12-11", depositPercent: 30 },
  { id: "FO-3027", listingId: "f1", buyer: "Diane T.", kind: "order", quantity: 1, unitPrice: 350, delivery: "pickup", deliveryFee: 0, status: "Requested", date: "2026-12-13", preferredDate: "2026-12-19" },
  { id: "FO-3029", listingId: "f6", buyer: "John Smith", kind: "order", quantity: 2, unitPrice: 65, delivery: "pickup", deliveryFee: 0, status: "Reserved", date: "2026-12-12", preferredDate: "2026-12-20" },
];

export const farmHoldings: FarmHolding[] = [
  {
    id: "h-broilers", name: "Broiler flock, October batch", categoryId: "chickens", breed: "Cobb 500 (broiler)", kind: "batch",
    farmName: "Smith Family Farm", farmDistrict: "Musanze District", acquiredOn: "2026-10-05", initialQuantity: 200,
    quantityHistory: [
      { id: "q1", date: "2026-10-05", change: 200, reason: "Purchased", note: "Order FO-2790 from Green Valley Farm" },
      { id: "q2", date: "2026-10-12", change: -12, reason: "Mortality", note: "First-week losses" },
      { id: "q3", date: "2026-11-25", change: -8, reason: "Sold", note: "Sold to a neighbour" },
    ],
    purchases: [{ orderRef: "FO-2790", date: "2026-10-05", quantity: 200, unitPrice: 1.1, seller: "Green Valley Farm", delivery: "seller" }],
    ownership: [
      { party: "Green Valley Farm", from: "2026-10-01", to: "2026-10-05", quantity: 200, verified: true },
      { party: "Smith Family Farm (you)", from: "2026-10-05", to: "Present", quantity: 180, verified: true },
    ],
    health: {
      identification: { kind: "batch", value: "GV-BR-2026-10A" },
      vaccinations: [
        { id: "h1-v1", vaccine: "Marek's disease", date: "2026-10-02", vet: mugisha, scope: "batch", status: "verified" },
        { id: "h1-v2", vaccine: "Newcastle disease", date: "2026-10-26", nextDue: "2026-12-26", vet: mugisha, scope: "batch", status: "pending" },
      ],
      treatments: [{ id: "h1-t1", date: "2026-10-20", treatment: "Vitamin supplement", reason: "Growth support" }],
      certificates: [{ id: "h1-c1", title: "Hatchery health certificate", issuedBy: "Rubavu Animal Health", issuedOn: "2026-10-03", fileName: "gv-br-10a-cert.pdf", status: "verified" }],
    },
  },
  {
    id: "h-zuri", name: "Zuri", categoryId: "goats", breed: "Small East African", kind: "individual",
    farmName: "Smith Family Farm", farmDistrict: "Musanze District", acquiredOn: "2026-06-12", initialQuantity: 1,
    quantityHistory: [{ id: "q4", date: "2026-06-12", change: 1, reason: "Purchased", note: "Order FO-2301 from Green Valley Farm" }],
    purchases: [{ orderRef: "FO-2301", date: "2026-06-12", quantity: 1, unitPrice: 280, seller: "Green Valley Farm", delivery: "pickup" }],
    ownership: [
      { party: "Green Valley Farm", from: "2025-03-08", to: "2026-06-12", quantity: 1, verified: true },
      { party: "Smith Family Farm (you)", from: "2026-06-12", to: "Present", quantity: 1, verified: true },
    ],
    health: {
      identification: { kind: "tag", value: "RW-GV-0188" },
      vaccinations: [{ id: "h2-v1", vaccine: "PPR", date: "2026-05-20", nextDue: "2027-05-20", vet: uwase, scope: "animal", status: "verified" }],
      treatments: [{ id: "h2-t1", date: "2026-09-14", treatment: "Hoof trimming", reason: "Routine care" }],
      certificates: [],
    },
  },
  {
    id: "h-tilapia", name: "Tilapia pond 1", categoryId: "fish", breed: "Nile tilapia", kind: "batch",
    farmName: "Smith Family Farm", farmDistrict: "Musanze District", acquiredOn: "2026-09-20", initialQuantity: 2000,
    quantityHistory: [
      { id: "q5", date: "2026-09-20", change: 2000, reason: "Purchased", note: "Order FO-2655 from Blue Water Aquafarm" },
      { id: "q6", date: "2026-10-05", change: -90, reason: "Mortality", note: "Transport stress" },
      { id: "q7", date: "2026-11-10", change: -50, reason: "Mortality" },
    ],
    purchases: [{ orderRef: "FO-2655", date: "2026-09-20", quantity: 2000, unitPrice: 0.14, seller: "Blue Water Aquafarm", delivery: "seller" }],
    ownership: [
      { party: "Blue Water Aquafarm", from: "2026-08-30", to: "2026-09-20", quantity: 2000, verified: false },
      { party: "Smith Family Farm (you)", from: "2026-09-20", to: "Present", quantity: 1860, verified: true },
    ],
    health: {
      identification: { kind: "batch", value: "BW-NT-2026-09A" },
      vaccinations: [],
      treatments: [{ id: "h3-t1", date: "2026-09-21", treatment: "Salt bath on arrival", reason: "Acclimatisation" }],
      certificates: [{ id: "h3-c1", title: "Water quality certificate", issuedBy: "Aquaculture lab", issuedOn: "2026-09-18", fileName: "bw-nt-09a-lab.pdf", status: "unverified" }],
    },
  },
];

export const getFarmHolding = (id: string): FarmHolding | undefined => farmHoldings.find((h) => h.id === id);

export const pendingHealthRecords: PendingHealthRecord[] = [
  { id: "hr1", listingTitle: "Cobb 500 day-old broiler chicks", farmName: "Green Valley Farm", kind: "Vaccination", title: "Newcastle disease (day 1)", submitted: "2026-12-10" },
  { id: "hr2", listingTitle: "Large White weaner piglets", farmName: "Green Valley Farm", kind: "Certificate", title: "Closed-herd health statement", submitted: "2026-11-26" },
  { id: "hr3", listingTitle: "Nile tilapia fingerlings", farmName: "Blue Water Aquafarm", kind: "Certificate", title: "Water quality and disease-free certificate", submitted: "2026-12-05" },
  { id: "hr4", listingTitle: "Kuroiler chicks, January hatch", farmName: "Lakeside Hatchery", kind: "Certificate", title: "Parent flock health certificate", submitted: "2026-12-10" },
];
