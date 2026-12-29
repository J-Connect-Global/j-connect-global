import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Supabase supplies these auth tables/functions in a hosted project. The migration itself runs unmodified.
export async function database() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(
      id uuid primary key, email text, created_at timestamptz not null default now(), last_sign_in_at timestamptz,
      is_anonymous boolean not null default false, deleted_at timestamptz
    );
    create table auth.sessions(id uuid primary key, user_id uuid references auth.users on delete cascade, not_after timestamptz);
    create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$;
    create function auth.uid() returns uuid language sql as $$select (auth.jwt()->>'sub')::uuid$$;
  `);
  await db.exec(await readFile(new URL('../../supabase/migrations/202612030001_my_jconnect.sql',import.meta.url),'utf8'));
  return {
    db,
    async session(uid = randomUUID()) {
      const session_id = randomUUID();
      await db.query('insert into auth.users values ($1) on conflict do nothing',[uid]);
      await db.query('insert into auth.sessions values ($1,$2)',[session_id,uid]);
      return {sub:uid, session_id, exp:Math.floor(Date.now() / 1000) + 3600};
    },
    async as(claims, sql, args = []) {
      return db.transaction(async tx => {
        await tx.exec(claims ? 'set local role authenticated' : 'set local role anon');
        await tx.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims || {})]);
        const {rows} = await tx.query(sql,args);
        return rows[0]?.result;
      });
    }
  };
}
