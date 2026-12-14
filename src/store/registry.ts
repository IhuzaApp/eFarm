import { create } from "zustand";
import type { RecordKind, RecordSource, RegistryEvent } from "@/data/registry";
import { timestampNow } from "@/lib/admin";

export interface AccessEntry {
  id: string;
  animalId: string;
  by: string;
  at: string;
}

interface NewRecord {
  date: string;
  type: RecordKind;
  summary: string;
  by: string;
  source: RecordSource;
  verified: boolean;
}

interface RegistryState {
  /** Records added this session, keyed by registry ID. Kept in memory only (demo). */
  added: Record<string, RegistryEvent[] | undefined>;
  /** Who looked up an animal's file. Owners and admins can see this. */
  access: AccessEntry[];
  addRecord: (animalId: string, record: NewRecord) => void;
  logAccess: (animalId: string, by: string) => void;
}

export const useRegistryStore = create<RegistryState>()((set, get) => ({
  added: {},
  access: [],

  addRecord: (animalId, record) => {
    const count = (get().added[animalId]?.length ?? 0) + 1;
    const event: RegistryEvent = { id: `added-${animalId}-${count}`, ...record };
    set((s) => ({ added: { ...s.added, [animalId]: [...(s.added[animalId] ?? []), event] } }));
  },

  logAccess: (animalId, by) => {
    const entry: AccessEntry = { id: `access-${get().access.length + 1}`, animalId, by, at: timestampNow() };
    set((s) => ({ access: [entry, ...s.access] }));
  },
}));
