// Reuse Medusa's Postgres-backed scheduled jobs (worker/shared mode).
// Only the private bearer secret crosses to Payload, never merchant tokens.
export default async function refreshSquareMerchants() {
  const raw = process.env.SQUARE_REFRESH_URL
  const secret = process.env.SQUARE_REFRESH_SECRET
  if (!raw && !secret) return // explicitly unconfigured
  if (!raw || !secret || secret.length < 32) throw new Error("Incomplete Square refresh worker configuration")
  const url = new URL(raw)
  if (url.protocol !== "https:" || url.pathname !== "/payload-api/square/refresh-due" || url.search || url.hash || url.username || url.password) {
    throw new Error("Invalid Square refresh worker endpoint")
  }
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: "Bearer " + secret },
    redirect: "error",
    signal: AbortSignal.timeout(270_000),
  })
  if (!response.ok) throw new Error("Square refresh worker reported an incomplete renewal; retry on the next durable tick")
}

export const config = {
  name: "refresh-square-merchants",
  schedule: "23 * * * *",
}
