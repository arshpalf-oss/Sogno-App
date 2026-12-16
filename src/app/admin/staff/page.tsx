"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Badge, Button, Card, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { AdminRole } from "@/lib/domain/types";

interface UserRow {
  _id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  sessionVersion: number;
  totpEnabled: boolean;
  collection: string;
}

export default function AdminStaffPage() {
  const { toast } = useToast();
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [open, setOpen] = React.useState(false);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<AdminRole>("payment_verifier");
  const [password, setPassword] = React.useState("");

  const load = React.useCallback(async () => {
    const r = await fetch("/api/admin/staff", { cache: "no-store" });
    if (r.ok) setUsers((await r.json()).users ?? []);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, role, password, isActive: true }),
    });
    const j = await r.json();
    if (!r.ok) toast(j.error ?? "Failed to add user", "error");
    else {
      toast("Staff account created", "success");
      setOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      await load();
    }
  }

  async function toggleUser(u: UserRow) {
    const r = await fetch(`/api/admin/staff/${u._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive, revokeSessions: true }),
    });
    if (r.ok) {
      toast(`${u.name} updated & active sessions refreshed`, "success");
      await load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Staff & Role Permissions
          </h1>
          <p className="text-xs text-[#725A4E]">
            Enforced server-side across AdminUser and StaffUser collections with instant session revocation.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add Staff
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2EAE0] text-[10px] uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">2FA</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D7]">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3 font-semibold">{u.name}</td>
                  <td className="px-4 py-3 font-mono">{u.email}</td>
                  <td className="px-4 py-3"><Badge variant="gold">{ROLE_LABELS[u.role]}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={u.isActive ? "success" : "danger"}>{u.isActive ? "Active" : "Disabled"}</Badge></td>
                  <td className="px-4 py-3 text-[#725A4E]">{u.totpEnabled ? "Enabled" : "Phase 2"}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => void toggleUser(u)}>
                      {u.isActive ? "Disable" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Staff / Admin Account">
        <form onSubmit={createUser} className="space-y-3.5">
          <div><Label>Full Name *</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label>Email *</Label><Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div>
            <Label>Role *</Label>
            <Select value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              <option value="payment_verifier">Payment Verifier</option>
              <option value="kitchen_staff">Kitchen Staff</option>
              <option value="dispatcher">Dispatcher</option>
              <option value="support">Support</option>
              <option value="admin">Store Admin</option>
              <option value="owner">Owner</option>
            </Select>
          </div>
          <div>
            <Label>Strong Password *</Label>
            <Input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 10 chars, upper, lower, number" />
          </div>
          <Button type="submit">Create Account</Button>
        </form>
      </Modal>
    </div>
  );
}
