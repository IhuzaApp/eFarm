import AdminShell from "@/components/admin/AdminShell";

// Access control for /admin must be enforced by the backend. This layout only provides the admin look and navigation.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
