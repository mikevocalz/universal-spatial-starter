export function squareEnvironment(env: NodeJS.ProcessEnv = process.env): "sandbox" | "production" {
  const name = env.SQUARE_ENVIRONMENT?.trim()
  if (!name || name === "sandbox") return "sandbox"
  if (name === "production") return name
  throw new Error("Unknown Square environment")
}
