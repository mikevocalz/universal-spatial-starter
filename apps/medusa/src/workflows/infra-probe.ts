// Workflows of the infrastructure probe (src/infra-probe/enabled.ts). They
// live in src/workflows because Medusa registers that directory in every
// worker mode: a worker can only resume or compensate a workflow it knows.
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { count, forget, gate, record } from "../infra-probe/record"

type Input = { ref: string }

// --- resume: a failing step is retried by a pg-boss job, on whichever worker is alive.
const resumeA = createStep(
  "infra-probe-resume-a",
  async ({ ref }: Input, { container }) => {
    await record(container, "resume-a", ref)
    return new StepResponse(ref, ref)
  },
  async (ref, { container }) => {
    if (!ref) return
    await forget(container, "resume-a", ref)
    await record(container, "resume-a-undo", ref)
  }
)

const resumeB = createStep(
  { name: "infra-probe-resume-b", maxRetries: 10, retryInterval: 2 },
  async ({ ref }: Input, { container }) => {
    await record(container, "resume-b-attempt", ref)
    if ((await gate(container, ref)) !== "open") throw new Error(`infra probe: gate ${ref} is closed`)
    await record(container, "resume-b", ref)
    return new StepResponse(ref)
  }
)

export const infraProbeResumeWorkflow = createWorkflow(
  { name: "infra-probe-resume", store: true, retentionTime: 3600 },
  (input: Input) => {
    resumeA(input)
    const done = resumeB(input)
    return new WorkflowResponse(done)
  }
)

// --- crash: the process running step B dies; B's timeout job compensates A elsewhere.
// Medusa persists a step timeout only for async steps
// (@medusajs/orchestration dist/transaction/distributed-transaction.js,
// scheduleStepTimeout: "schedule step timeout only if step async"), with Redis
// or here. A synchronous step whose process dies stays "invoking": work that
// must survive a crash belongs in an async step with a timeout, or in steps
// with retries.
const crashA = createStep(
  "infra-probe-crash-a",
  async ({ ref }: Input, { container }) => {
    await record(container, "crash-a", ref)
    return new StepResponse(ref, ref)
  },
  async (ref, { container }) => {
    if (!ref) return
    await forget(container, "crash-a", ref)
    await record(container, "crash-a-undo", ref)
  }
)

const crashB = createStep(
  { name: "infra-probe-crash-b", async: true, backgroundExecution: true, timeout: 5 },
  async ({ ref }: Input, { container }) => {
    await record(container, "crash-b-started", ref)
    // Long enough for the test to kill this process.
    await new Promise((resolve) => setTimeout(resolve, 60_000))
    await record(container, "crash-b", ref)
    return new StepResponse(ref)
  }
)

export const infraProbeCrashWorkflow = createWorkflow(
  { name: "infra-probe-crash", store: true, retentionTime: 3600 },
  (input: Input) => {
    crashA(input)
    const done = crashB(input)
    return new WorkflowResponse(done)
  }
)

// --- flaky: fails once, so it finishes on a worker; the caller waits through LISTEN/NOTIFY.
// The orchestrator publishes to other instances only for flows with async
// steps (workflow-orchestrator.js, notify: `if (publish && isFlowAsync)`), as
// the Redis engine does, so this step is async.
const flaky = createStep(
  { name: "infra-probe-flaky", async: true, backgroundExecution: true, maxRetries: 3, retryInterval: 1 },
  async ({ ref }: Input, { container }) => {
    await record(container, "flaky-attempt", ref)
    if ((await count(container, "flaky-attempt", ref)) < 2) throw new Error("infra probe: first attempt fails")
    await record(container, "flaky-done", ref)
    return new StepResponse({ ref, pid: process.pid, instance: process.env.MEDUSA_INSTANCE_NAME ?? null })
  }
)

export const infraProbeFlakyWorkflow = createWorkflow(
  { name: "infra-probe-flaky", store: true, retentionTime: 3600 },
  (input: Input) => new WorkflowResponse(flaky(input))
)

export const PROBE_WORKFLOWS = {
  resume: infraProbeResumeWorkflow,
  crash: infraProbeCrashWorkflow,
  flaky: infraProbeFlakyWorkflow,
} as const
