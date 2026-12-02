import { UserActions } from "@/components/admin/user-actions";
import { requirePageRole } from "@/server/auth/viewer";
import { searchUsers } from "@/server/services/moderation";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const viewer = await requirePageRole();
  const { q = "" } = await searchParams;
  const users = await searchUsers(q.slice(0, 80));
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Users</h1>
      <form className="flex gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search username, name or email" aria-label="Search users" className="h-12 min-w-0 flex-1 rounded-full border-2 border-line bg-surface px-5 focus:border-ink focus:outline-none" />
        <button className="h-12 rounded-full bg-ink px-5 font-bold text-bg">Search</button>
      </form>
      <ul className="space-y-2">
        {users.map((u) => (
          <li key={u.userId} className="flex flex-col gap-3 rounded-[1.5rem] border-2 border-line bg-surface p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-bold">@{u.username} <span className="font-normal text-muted">· {u.displayName}</span></p>
              <p className="break-all text-sm text-muted">{u.email} {u.emailVerified ? "✔" : "(unverified)"} · joined {timeAgo(u.createdAt)}</p>
              {u.status !== "active" ? <p className="text-sm font-bold text-danger">{u.status}{u.statusReason ? ` — ${u.statusReason}` : ""}</p> : null}
            </div>
            {u.userId !== viewer.user.id ? <UserActions userId={u.userId} username={u.username} status={u.status} isAdmin={viewer.role === "admin"} /> : <span className="text-sm text-muted">You</span>}
          </li>
        ))}
        {users.length === 0 ? <li className="rounded-[1.5rem] bg-surface-2 p-6 text-center text-muted">No users found.</li> : null}
      </ul>
    </div>
  );
}
