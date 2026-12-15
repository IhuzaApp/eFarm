/** What the admin "Health & activity" page shows. Built on the server from the registry, never from sample data. */

export interface Count {
  label: string;
  value: number;
}

export interface MonthLifecycle {
  month: string;
  born: number;
  died: number;
}

export interface FlaggedAnimal {
  id: string;
  name: string;
  owner: string;
  note?: string;
  by?: string;
  on?: string;
  lastVaccine?: string;
  lastVaccineOn?: string;
}

export interface VetActivity {
  id: string;
  name: string;
  clinic?: string;
  status: string;
  records: number;
  lookups: number;
  bookingsOpen: number;
  bookingsDone: number;
  /** Net of the platform fee, from completed wallet entries. */
  earned: number;
}

export interface HealthOverview {
  totals: { animals: number; head: number; batches: number; pendingAnimals: number; records: number; unverifiedRecords: number };
  recordsByType: Count[];
  vaccines: {
    given: number;
    verified: number;
    unverified: number;
    overdue: number;
    dueSoon: number;
    top: Count[];
    perMonth: Count[];
  };
  lifecycle: MonthLifecycle[];
  flagged: FlaggedAnimal[];
  vets: VetActivity[];
  bookings: { total: number; byStatus: Count[]; held: number; released: number; urgentWaiting: number };
}
