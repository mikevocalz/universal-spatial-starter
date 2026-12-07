import { demoDb } from './db.ts';

/** Only the demo store provisions appointments with simulated advisors. */
export async function replenishDemoConsultations() {
  if (process.env.ATELIER_DEMO_STORE !== 'true') return;
  // A single simple-query message runs all statements in one transaction.
  await demoDb().query(`SELECT pg_advisory_xact_lock(617336, 42);

-- Demo-only advisor identities have no credentials, phone numbers or deliverable emails.
INSERT INTO payload.users (email, name, role, email_verified)
VALUES ('design-consultations@atelier.example.invalid', 'Atelier Demo Designer', 'designer', true),
       ('sales-consultations@atelier.example.invalid', 'Atelier Demo Sales Advisor', 'sales-rep', true)
ON CONFLICT (email) DO NOTHING;

-- Preserve previously offered times regardless of booking status.
INSERT INTO payload.consultation_slots (staff_id, starts_at, ends_at, note)
SELECT advisor.id, times.starts_at, times.starts_at + interval '30 minutes',
       'Demo appointment · Practice booking with Atelier. No advisor will attend.'
FROM payload.users advisor
CROSS JOIN generate_series(1, 7) day_offset
CROSS JOIN (VALUES (time '11:00'), (time '15:00')) hours(local_time)
CROSS JOIN LATERAL (SELECT (((now() AT TIME ZONE 'America/New_York')::date + day_offset)
                            + hours.local_time) AT TIME ZONE 'America/New_York' AS starts_at) times
WHERE (advisor.email, advisor.role::text) IN (
  ('design-consultations@atelier.example.invalid', 'designer'),
  ('sales-consultations@atelier.example.invalid', 'sales-rep'))
AND NOT EXISTS (SELECT 1 FROM payload.consultation_slots slot
                WHERE slot.staff_id = advisor.id AND slot.starts_at = times.starts_at);
`);
}
