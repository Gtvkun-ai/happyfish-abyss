# Supabase staging review (not a migration)

The ZIP contains a client and public configuration, but no database schema, policies or RPC bodies. Do not execute guessed CREATE POLICY statements on a live database.

Run the following read-only inventory in the SQL editor for the project's own staging database:

```sql
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public' order by tablename, policyname;
select n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r','p');
select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args,
       p.prosecdef, p.proconfig
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' order by p.proname;
```

Review tables actually used by online.js (including profiles, player_saves, market_listings, player_inbox and friendship records). Confirm owner-only access to private saves; friend previews must require a server-validated accepted relationship and return only permitted fields. Auth identity must be derived from auth.uid(), not caller-provided identity. No service-role key in client. Restrict execute grants and set a safe search_path for SECURITY DEFINER functions.

Critical RPCs: buy_market_listing, claim_inbox_item, reclaim_market_listing, sweep_expired_listings, gift and friend care RPCs. Use transactions, row locking, unique idempotency keys and server-authoritative balances/inventory. Validate species, price, quantities, numeric bounds and ownership. Buy: one atomic debit, escrow move, seller credit/inbox, and buyer inbox. Claim: durable receipt linked to the exact inbox item; retry returns the same receipt without duplicate grant. Local snapshots must not be an authoritative source of online currency or ownership. Client-authored save coins are not proof of balance. Cross-device version CAS only prevents stale writes, not malicious users. Test as anonymous and two distinct authenticated users, simultaneous claims, offline retry and malicious payloads. Stage schema migrations only after reviewing actual definitions and backups.
