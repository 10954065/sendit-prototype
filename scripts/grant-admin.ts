/**
 * Bootstrap the first administrator:  npm run admin:grant -- you@example.com [admin|moderator]
 * The user must have registered and completed onboarding first.
 */
import "dotenv/config";
import { Pool } from "pg";

async function main(): Promise<void> {
  const [email, role = "admin"] = process.argv.slice(2);
  if (!email || !["admin", "moderator"].includes(role)) throw new Error("Usage: npm run admin:grant -- <email> [admin|moderator]");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    const user = await pool.query<{ id: string }>("SELECT id FROM users WHERE lower(email) = lower($1)", [email]);
    const id = user.rows[0]?.id;
    if (!id) throw new Error(`No user with email ${email}`);
    await pool.query(
      `INSERT INTO admin_roles (user_id, role) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, granted_at = now()`,
      [id, role],
    );
    await pool.query(`INSERT INTO audit_logs (action, target_type, target_id, justification) VALUES ($1, 'user', $2, 'Granted via CLI')`, [`role.${role}`, id]);
    process.stdout.write(`Granted ${role} to ${email}\n`);
  } finally {
    await pool.end();
  }
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
