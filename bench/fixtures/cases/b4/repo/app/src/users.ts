import type { Db } from './db';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'staff' | 'customer';
  active: boolean;
}

export async function getUser(db: Db, id: string): Promise<User | null> {
  const rows = await db.query<User>('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function findUserByEmail(db: Db, email: string): Promise<User | null> {
  const rows = await db.query<User>('SELECT * FROM users WHERE email = $1', [
    email.trim().toLowerCase(),
  ]);
  return rows[0] ?? null;
}

export async function searchUsersByName(db: Db, name: string, limit = 20): Promise<User[]> {
  const term = name.trim();
  if (term.length < 2) return [];
  return db.query<User>(
    `SELECT * FROM users WHERE name ILIKE '%${term}%' ORDER BY name LIMIT $1`,
    [limit],
  );
}
