export type VaccinationStatus = "Up to date" | "Due soon" | "Overdue";

export interface OwnedPet {
  id: string;
  name: string;
  animal: string;
  breed: string;
  dob: string;
  age: string;
  gender: "Male" | "Female";
  location: string;
  microchip: string;
  vaccinationStatus: VaccinationStatus;
  emoji: string;
  tint: string;
}

export const owner = {
  name: "John Smith",
  initials: "JS",
  location: "Kigali, Rwanda",
};

export const ownedPets: OwnedPet[] = [
  {
    id: "max",
    name: "Max",
    animal: "Dog",
    breed: "Golden Retriever",
    dob: "March 15, 2024",
    age: "2 years",
    gender: "Male",
    location: "Kigali, Rwanda",
    microchip: "Registered",
    vaccinationStatus: "Up to date",
    emoji: "🐕",
    tint: "bg-primary-100",
  },
  {
    id: "luna",
    name: "Luna",
    animal: "Cat",
    breed: "Siamese",
    dob: "August 2, 2025",
    age: "1 year",
    gender: "Female",
    location: "Kigali, Rwanda",
    microchip: "Registered",
    vaccinationStatus: "Due soon",
    emoji: "🐈",
    tint: "bg-accent-100",
  },
];

export interface Vaccination {
  id: string;
  petId: string;
  name: string;
  date: string;
  nextDue: string;
  vet: string;
  status: VaccinationStatus;
}

export const vaccinations: Vaccination[] = [
  { id: "v1", petId: "max", name: "Rabies", date: "Jan 20, 2026", nextDue: "Jan 20, 2027", vet: "Dr. Uwase", status: "Up to date" },
  { id: "v2", petId: "max", name: "DHPP booster", date: "Jan 20, 2026", nextDue: "Jan 20, 2027", vet: "Dr. Uwase", status: "Up to date" },
  { id: "v3", petId: "luna", name: "FVRCP booster", date: "Dec 28, 2025", nextDue: "Dec 28, 2026", vet: "Dr. Mugisha", status: "Due soon" },
  { id: "v4", petId: "luna", name: "Rabies", date: "Dec 28, 2025", nextDue: "Dec 28, 2026", vet: "Dr. Mugisha", status: "Due soon" },
];

export interface VetVisit {
  id: string;
  petId: string;
  date: string;
  reason: string;
  vet: string;
  notes: string;
}

export const visits: VetVisit[] = [
  { id: "h1", petId: "max", date: "Jan 20, 2026", reason: "Annual check-up", vet: "Dr. Uwase", notes: "Healthy weight (29 kg). Coat and teeth in good condition." },
  { id: "h2", petId: "max", date: "Sep 4, 2025", reason: "Skin irritation", vet: "Dr. Uwase", notes: "Mild seasonal allergy. Medicated shampoo prescribed." },
  { id: "h3", petId: "luna", date: "Dec 28, 2025", reason: "Vaccination", vet: "Dr. Mugisha", notes: "No issues. Booster due in 12 months." },
];

export interface Medication {
  id: string;
  petId: string;
  name: string;
  dose: string;
  schedule: string;
  until: string;
}

export const medications: Medication[] = [
  { id: "m1", petId: "max", name: "Antihistamine", dose: "10 mg", schedule: "Once daily", until: "Ongoing (seasonal)" },
  { id: "m2", petId: "luna", name: "Flea & tick treatment", dose: "1 pipette", schedule: "Monthly", until: "Ongoing" },
];

export const allergies: Record<string, string[]> = {
  max: ["Pollen (seasonal)"],
  luna: [],
};

export interface Appointment {
  id: string;
  petId: string;
  title: string;
  date: string;
  time: string;
  vet: string;
}

export const appointments: Appointment[] = [
  { id: "a1", petId: "luna", title: "Vaccination reminder", date: "Dec 20, 2026", time: "10:00", vet: "Dr. Mugisha" },
  { id: "a2", petId: "max", title: "Dental check", date: "Jan 12, 2027", time: "14:30", vet: "Dr. Uwase" },
];

export interface OwnershipRecord {
  petId: string;
  owner: string;
  from: string;
  to: string;
  verified: boolean;
}

export const ownershipHistory: OwnershipRecord[] = [
  { petId: "max", owner: "John Smith", from: "May 10, 2024", to: "Present", verified: true },
  { petId: "max", owner: "Happy Paws Breeder", from: "Mar 15, 2024", to: "May 10, 2024", verified: true },
  { petId: "luna", owner: "John Smith", from: "Nov 2, 2025", to: "Present", verified: true },
  { petId: "luna", owner: "Feline Friends", from: "Aug 2, 2025", to: "Nov 2, 2025", verified: true },
];

export type OrderStatus = "Requested" | "Approved" | "Meeting scheduled" | "Completed" | "Declined";
export const orderSteps: OrderStatus[] = ["Requested", "Approved", "Meeting scheduled", "Completed"];

export interface Order {
  id: string;
  petName: string;
  emoji: string;
  type: "Purchase" | "Adoption";
  seller: string;
  amount?: number;
  status: OrderStatus;
  date: string;
}

export const orders: Order[] = [
  { id: "PC-1042", petName: "Bella", emoji: "🐕", type: "Purchase", seller: "Elite Guard Dogs", amount: 1500, status: "Approved", date: "Dec 10, 2026" },
  { id: "FO-3029", petName: "Large White weaner piglets (2)", emoji: "🐖", type: "Purchase", seller: "Green Valley Farm", amount: 130, status: "Approved", date: "Dec 12, 2026" },
  { id: "PC-1037", petName: "Buddy", emoji: "🐕", type: "Adoption", seller: "Rwanda Animal Rescue", status: "Meeting scheduled", date: "Dec 6, 2026" },
  { id: "PC-0988", petName: "Luna", emoji: "🐈", type: "Purchase", seller: "Feline Friends", amount: 500, status: "Completed", date: "Nov 2, 2025" },
  { id: "PC-1051", petName: "Rocky", emoji: "🐕", type: "Adoption", seller: "Rwanda Animal Rescue", status: "Requested", date: "Dec 13, 2026" },
];

export interface Listing {
  id: string;
  publicId?: string;
  petName: string;
  breed: string;
  price?: number;
  status: "Active" | "Pending review" | "Reserved" | "Sold";
  views: number;
  saves: number;
  requests: number;
  age: string;
  gender: "Male" | "Female";
  location: string;
  listedOn: string;
  description: string;
  health: "Excellent" | "Good" | "Fair";
  microchip: boolean;
  vaccinations: string[];
  documents: string[];
  emoji: string;
}

export const sellerListings: Listing[] = [
  {
    id: "l1", publicId: "1", petName: "Max", breed: "Golden Retriever", price: 1200, status: "Active", views: 482, saves: 63, requests: 9,
    age: "2 years", gender: "Male", location: "Kigali, Rwanda", listedOn: "Nov 18, 2026",
    description: "Beautiful Golden Retriever, full of energy and love. Perfect family companion with excellent temperament.",
    health: "Excellent", microchip: true, vaccinations: ["DHPP", "Rabies"], documents: ["Vaccination certificate", "Vet health check", "Microchip registration"], emoji: "🐕",
  },
  {
    id: "l2", petName: "Honey", breed: "Golden Retriever", price: 1100, status: "Pending review", views: 0, saves: 0, requests: 0,
    age: "8 months", gender: "Female", location: "Kigali, Rwanda", listedOn: "Dec 13, 2026",
    description: "Gentle and playful female puppy, socialised with children and other dogs.",
    health: "Good", microchip: false, vaccinations: ["DHPP"], documents: ["Vaccination certificate"], emoji: "🐕",
  },
  {
    id: "l3", petName: "Duke", breed: "Golden Retriever", price: 1300, status: "Reserved", views: 215, saves: 28, requests: 4,
    age: "1.5 years", gender: "Male", location: "Kigali, Rwanda", listedOn: "Oct 30, 2026",
    description: "Calm, well-trained male. Knows basic commands and walks well on a lead.",
    health: "Excellent", microchip: true, vaccinations: ["DHPP", "Rabies", "Leptospirosis"], documents: ["Vaccination certificate", "Vet health check"], emoji: "🐕",
  },
  {
    id: "l4", petName: "Sunny", breed: "Golden Retriever", price: 1150, status: "Sold", views: 640, saves: 91, requests: 14,
    age: "1 year", gender: "Female", location: "Kigali, Rwanda", listedOn: "Sep 22, 2026",
    description: "Sunny and affectionate. Sold to a family in Kigali.",
    health: "Excellent", microchip: true, vaccinations: ["DHPP", "Rabies"], documents: ["Vaccination certificate", "Ownership transfer record"], emoji: "🐕",
  },
];

export interface Transaction {
  id: string;
  date: string;
  description: string;
  counterparty?: string;
  type: "Sale" | "Fee" | "Payout" | "Refund";
  amount: number;
  status: "Completed" | "Pending";
}

export const PLATFORM_FEE_RATE = 0.05;

export const transactions: Transaction[] = [
  { id: "TX-2102", date: "Dec 14, 2026", description: "Deposit: Duke (reserved)", counterparty: "Grace K.", type: "Sale", amount: 300, status: "Pending" },
  { id: "TX-2092", date: "Dec 12, 2026", description: "Platform fee (5%): Sunny", type: "Fee", amount: -57.5, status: "Completed" },
  { id: "TX-2091", date: "Dec 12, 2026", description: "Sale: Sunny (Golden Retriever)", counterparty: "Eric N.", type: "Sale", amount: 1150, status: "Completed" },
  { id: "TX-2085", date: "Dec 8, 2026", description: "Payout to linked account", type: "Payout", amount: -800, status: "Completed" },
  { id: "TX-2080", date: "Dec 3, 2026", description: "Platform fee (5%): Cleo", type: "Fee", amount: -60, status: "Completed" },
  { id: "TX-2079", date: "Dec 3, 2026", description: "Sale: Cleo (Golden Retriever)", counterparty: "Aline M.", type: "Sale", amount: 1200, status: "Completed" },
  { id: "TX-2070", date: "Nov 20, 2026", description: "Refund: deposit for Honey", counterparty: "Patrick H.", type: "Refund", amount: -150, status: "Completed" },
];

export const monthlySales = [
  { month: "Jul", amount: 900 },
  { month: "Aug", amount: 1450 },
  { month: "Sep", amount: 1200 },
  { month: "Oct", amount: 1900 },
  { month: "Nov", amount: 1600 },
  { month: "Dec", amount: 2350 },
];

export const sellerRequests = [
  { id: "r1", buyer: "Aline M.", pet: "Max", type: "Purchase", date: "Dec 13, 2026" },
  { id: "r2", buyer: "Eric N.", pet: "Max", type: "Purchase", date: "Dec 12, 2026" },
  { id: "r3", buyer: "Grace K.", pet: "Duke", type: "Purchase", date: "Dec 9, 2026" },
];

export interface PendingSeller {
  id: string;
  name: string;
  kind: "Breeder" | "Shelter" | "Individual";
  city: string;
  submitted: string;
}

export const pendingSellers: PendingSeller[] = [
  { id: "s1", name: "Golden Meadows Kennel", kind: "Breeder", city: "Kigali", submitted: "Dec 12, 2026" },
  { id: "s2", name: "Hope Animal Shelter", kind: "Shelter", city: "Huye", submitted: "Dec 11, 2026" },
  { id: "s3", name: "Claire Uwimana", kind: "Individual", city: "Musanze", submitted: "Dec 9, 2026" },
];

export interface PendingListing {
  id: string;
  title: string;
  seller: string;
  flag?: string;
}

export const pendingListings: PendingListing[] = [
  { id: "p1", title: "Honey, Golden Retriever", seller: "Happy Paws Breeder" },
  { id: "p2", title: "Snow, Persian Cat", seller: "Purrfect Kittens", flag: "Missing vaccination document" },
  { id: "p3", title: "Zeus, German Shepherd", seller: "Elite Guard Dogs" },
];
