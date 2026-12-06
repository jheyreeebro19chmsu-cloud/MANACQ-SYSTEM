import { useState, type FormEvent } from "react";
import {
  SYSTEM_ROLES,
  type CreateManagedUserPayload,
  type ManagedUser,
  type SystemRole,
  type UpdateManagedUserPayload,
} from "../api/grpmis";
import { getRolePermissions } from "../store/localStore";
import { Icon } from "./Icons";

interface AccessManagementViewProps {
  currentRole: string;
  users: ManagedUser[];
  onSwitchActiveRole: (role: SystemRole) => Promise<void>;
  onCreateUser: (payload: CreateManagedUserPayload) => Promise<void>;
  onUpdateUser: (id: number, payload: UpdateManagedUserPayload) => Promise<void>;
  onDeleteUser: (id: number) => Promise<void>;
}

const PERMISSION_MATRIX: { module: string; roles: Record<SystemRole, string> }[] = [
  {
    module: "Student Dashboard",
    roles: {
      "Graduate Student": "Full",
      "Faculty Adviser": "View Advisees",
      "Graduate Program Coordinator": "View Cohort",
      "Research Administrator": "View All",
      "System Administrator": "Full",
    },
  },
  {
    module: "Research Progress Tracker",
    roles: {
      "Graduate Student": "Edit Own",
      "Faculty Adviser": "Review & Comment",
      "Graduate Program Coordinator": "Monitor",
      "Research Administrator": "Monitor",
      "System Administrator": "Full",
    },
  },
  {
    module: "Publication Management",
    roles: {
      "Graduate Student": "Manage Own",
      "Faculty Adviser": "Co-Author / Review",
      "Graduate Program Coordinator": "Monitor",
      "Research Administrator": "Monitor",
      "System Administrator": "Full",
    },
  },
  {
    module: "Mentorship & Adviser Support",
    roles: {
      "Graduate Student": "Consult & Reply",
      "Faculty Adviser": "Log & Feedback",
      "Graduate Program Coordinator": "Assign Advisers",
      "Research Administrator": "Audit",
      "System Administrator": "Full",
    },
  },
  {
    module: "Research Resource Repository",
    roles: {
      "Graduate Student": "View & Download",
      "Faculty Adviser": "Upload & Download",
      "Graduate Program Coordinator": "Manage",
      "Research Administrator": "Manage Policies",
      "System Administrator": "Full",
    },
  },
  {
    module: "Administrative Dashboard",
    roles: {
      "Graduate Student": "Restricted",
      "Faculty Adviser": "Advisee View",
      "Graduate Program Coordinator": "Program View",
      "Research Administrator": "Institutional View",
      "System Administrator": "Full",
    },
  },
  {
    module: "User & Access Management",
    roles: {
      "Graduate Student": "Self Profile",
      "Faculty Adviser": "Self Profile",
      "Graduate Program Coordinator": "Program Users",
      "Research Administrator": "View & Audit",
      "System Administrator": "Full RBAC",
    },
  },
];

export default function AccessManagementView({
  currentRole,
  users,
  onSwitchActiveRole,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
}: AccessManagementViewProps) {
  const [roleFilter, setRoleFilter] = useState("All");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<SystemRole>("Graduate Student");
  const [program, setProgram] = useState("Master of Science in Education");

  const filteredUsers =
    roleFilter === "All" ? users : users.filter((u) => u.role === roleFilter);

  const handleAddUser = async (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    await onCreateUser({
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      role,
      program: program.trim() || "Graduate School",
      research_progress: role === "Graduate Student" ? 20 : 100,
      research_stage: role === "Graduate Student" ? "Proposal" : "Research Completion",
      publication_status: role === "Graduate Student" ? "Drafting" : "Published",
    });
    setFullName("");
    setEmail("");
  };

  return (
    <div className="space-y-6">
      {/* Active Role Switcher & Permission Preview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Role-Based Access Control (RBAC)
            </div>
            <h2 className="mt-1 font-display text-xl font-extrabold text-slate-950">
              Active Session Role: {currentRole}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Switch active system roles below to preview permissions, Administrative Dashboard visibility, and role-scoped tools.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SYSTEM_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onSwitchActiveRole(r)}
                className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  currentRole === r
                    ? "bg-blue-950 text-white shadow-md"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          {getRolePermissions((SYSTEM_ROLES.includes(currentRole as SystemRole) ? currentRole : "Graduate Student") as SystemRole).map(
            (perm) => (
              <div key={perm} className="flex items-start gap-2 text-xs text-slate-700">
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <Icon name="check" className="size-3" />
                </span>
                <span>{perm}</span>
              </div>
            ),
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        {/* Institutional User Directory */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              Institutional User Directory ({filteredUsers.length})
            </h3>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
            >
              <option value="All">All Roles</option>
              {SYSTEM_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">User</th>
                  <th className="pb-3 pr-4">Assigned Role</th>
                  <th className="pb-3 pr-4">Program / Unit</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-slate-900">{u.full_name}</div>
                      <div className="text-[11px] text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.role}
                        onChange={(e) => onUpdateUser(u.id, { role: e.target.value })}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        {SYSTEM_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{u.program}</td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => onUpdateUser(u.id, { active: !u.active })}
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                          u.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.active ? "Active" : "Suspended"}
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteUser(u.id)}
                        title="Remove user"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Icon name="trash" className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Provision New Account */}
        <form
          onSubmit={handleAddUser}
          className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
        >
          <h3 className="font-display text-lg font-extrabold text-slate-950">
            Provision User Account
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Assign institutional email credentials and role-based permissions.
          </p>
          <div className="mt-4 space-y-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700">Full name *</span>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Dr. Ramon Villanueva"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700">Institutional email *</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@chmsu.edu.ph"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700">System role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as SystemRole)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {SYSTEM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700">Program / Office</span>
              <input
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white hover:bg-blue-900"
            >
              <Icon name="plus" className="size-4 text-amber-300" />
              Add user to directory
            </button>
          </div>
        </form>
      </div>

      {/* Role Permission Matrix */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <h3 className="font-display text-lg font-extrabold text-slate-950">
          Role-Based Access Matrix
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-4">GRPMIS Module</th>
                {SYSTEM_ROLES.map((r) => (
                  <th key={r} className="pb-3 pr-3">
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_MATRIX.map((row) => (
                <tr key={row.module}>
                  <td className="py-3 pr-4 font-bold text-slate-800">{row.module}</td>
                  {SYSTEM_ROLES.map((r) => (
                    <td key={r} className="py-3 pr-3">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          row.roles[r] === "Restricted"
                            ? "bg-slate-100 text-slate-400"
                            : "bg-blue-50 text-blue-800"
                        }`}
                      >
                        {row.roles[r]}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
