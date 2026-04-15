import { atom } from 'nanostores'
import type { AgentStatus } from './chatStore'

export interface AgentDefinition {
  id: string
  name: string
  description: string
  icon?: string
}

export interface PlanStep {
  stepIndex: number
  agentId: string
  task: string
  status: AgentStatus
  dependsOn?: number[]
}

export interface AgentPlan {
  id: string
  goal: string
  steps: PlanStep[]
  currentStepIndex: number
  status: 'idle' | 'running' | 'done' | 'error'
  createdAt: number
}

export const agentPlan = atom<AgentPlan | null>(null)

export const registeredAgents = atom<AgentDefinition[]>([])

// --- Acciones ---

export function setPlan(plan: AgentPlan) {
  agentPlan.set(plan)
}

export function updatePlanStep(stepIndex: number, patch: Partial<PlanStep>) {
  const plan = agentPlan.get()
  if (!plan) return
  agentPlan.set({
    ...plan,
    steps: plan.steps.map(s =>
      s.stepIndex === stepIndex ? { ...s, ...patch } : s
    ),
  })
}

export function advancePlan(nextStepIndex: number) {
  const plan = agentPlan.get()
  if (!plan) return
  agentPlan.set({ ...plan, currentStepIndex: nextStepIndex })
}

export function resetPlan() {
  agentPlan.set(null)
}