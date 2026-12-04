/** The pool methods the store uses. Payload's adapter and this package resolve
 * different @types/pg copies, so the store takes this shape, not pg's Pool. */
type Queryable = {
  query<R extends Record<string, unknown> = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
};
export type ConciergePool = Queryable & { connect(): Promise<Queryable & { release(): void }> };

export type TextTurn = { requestId: string; prompt: string; reply: string; createdAt: string };
type Row = { request_id: string; prompt: string; reply: string; created_at: Date };
type Reservation =
  | { state: 'reserved'; history: TextTurn[] }
  | { state: 'answered'; turn: TextTurn }
  | { state: 'pending' | 'unavailable' | 'limited' | 'conflict' };

const show = (row: Row): TextTurn => ({
  requestId: row.request_id, prompt: row.prompt, reply: row.reply, createdAt: row.created_at.toISOString(),
});
const read = `SELECT request_id, prompt, reply, created_at FROM atelier_concierge.text_turn
  WHERE customer_id=$1 AND state='answered' AND created_at > now() - interval '30 days'
  AND EXISTS (SELECT FROM payload.users WHERE id=$1 AND role='customer')
  ORDER BY created_at DESC, request_id DESC LIMIT $2`;

export function createConciergeTextStore(pool: ConciergePool) {
  return {
    async history(user: number): Promise<TextTurn[]> {
      return (await pool.query<Row>(read, [user, 24])).rows.reverse().map(show);
    },
    async reserve(user: number, key: string, prompt: string, language: string, dailyLimit: number): Promise<Reservation> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // One installation-wide lock is only held for bounded DB work, not provider I/O.
        // This keeps both the per-owner and deployment-wide daily limits atomic.
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended('atelier.concierge.text.quota.v1',0))");
        const owner = await client.query("SELECT id FROM payload.users WHERE id=$1 AND role='customer' FOR SHARE", [user]);
        if (!owner.rowCount) {
          await client.query('COMMIT');
          return { state: 'unavailable' };
        }
        await client.query("DELETE FROM atelier_concierge.text_daily WHERE utc_day < (now() AT TIME ZONE 'UTC')::date - 30");
        await client.query("DELETE FROM atelier_concierge.text_turn WHERE created_at <= now() - interval '30 days'");
        await client.query(`UPDATE atelier_concierge.text_turn SET state='failed',prompt=NULL,language=NULL
          WHERE customer_id=$1 AND state='pending' AND created_at < now() - interval '90 seconds'`, [user]);
        const previous = (await client.query<Row & { state: string; language: string }>(`SELECT * FROM atelier_concierge.text_turn
          WHERE customer_id=$1 AND request_id=$2`, [user, key])).rows[0];
        let result: Reservation;
        if (previous) {
          result = previous.state === 'failed' || previous.state === 'cleared' ? { state: 'unavailable' }
            : previous.prompt !== prompt || previous.language !== language ? { state: 'conflict' }
              : previous.state === 'answered' ? { state: 'answered', turn: show(previous) } : { state: 'pending' };
        } else {
          const total = (await client.query<{ all_today: number; user_today: number; in_progress: number }>(`
            SELECT coalesce((SELECT attempts FROM atelier_concierge.text_daily WHERE utc_day=(now() AT TIME ZONE 'UTC')::date), 0) AS all_today,
                   count(*) FILTER (WHERE customer_id=$1 AND created_at >= date_trunc('day', now(), 'UTC'))::int AS user_today,
                   count(*) FILTER (WHERE customer_id=$1 AND state='pending')::int AS in_progress
            FROM atelier_concierge.text_turn WHERE created_at >= least(date_trunc('day', now(), 'UTC'), now()-interval '90 seconds')`, [user])).rows[0];
          if (!total || total.all_today >= dailyLimit || total.user_today >= 24) result = { state: 'limited' };
          else if (total.in_progress) result = { state: 'pending' };
          else {
            const history = (await client.query<Row>(read, [user, 3])).rows.reverse().map(show);
            await client.query(`INSERT INTO atelier_concierge.text_turn(customer_id,request_id,prompt,language) VALUES ($1,$2,$3,$4)`,
              [user, key, prompt, language]);
            await client.query(`INSERT INTO atelier_concierge.text_daily(utc_day,attempts) VALUES ((now() AT TIME ZONE 'UTC')::date,1)
              ON CONFLICT (utc_day) DO UPDATE SET attempts=atelier_concierge.text_daily.attempts + 1`);
            result = { state: 'reserved', history };
          }
        }
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async finish(user: number, key: string, reply: string): Promise<TextTurn | undefined> {
      const row = (await pool.query<Row>(`UPDATE atelier_concierge.text_turn t SET state='answered',reply=$3
        WHERE customer_id=$1 AND request_id=$2 AND state='pending'
        AND EXISTS (SELECT FROM payload.users u WHERE u.id=t.customer_id AND u.role='customer')
        RETURNING request_id,prompt,reply,created_at`, [user, key, reply])).rows[0];
      return row ? show(row) : undefined;
    },
    async fail(user: number, key: string): Promise<void> {
      await pool.query(`UPDATE atelier_concierge.text_turn SET state='failed',prompt=NULL,language=NULL
        WHERE customer_id=$1 AND request_id=$2 AND state='pending'`, [user, key]);
    },
    async clear(user: number): Promise<void> {
      // Do not delete request IDs from today's accounting; scrubbing the contents also prevents a late response from resurrecting it.
      await pool.query(`UPDATE atelier_concierge.text_turn SET state='cleared',prompt=NULL,reply=NULL,language=NULL
        WHERE customer_id=$1 AND state IN ('pending','answered')`, [user]);
    },
  };
}
