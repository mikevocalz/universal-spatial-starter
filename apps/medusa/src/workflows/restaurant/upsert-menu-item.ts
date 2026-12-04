import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { restaurant } from "../../restaurant"
import { assertGroupRule, type GroupRule, type ModifierRule } from "../../modules/restaurant/menu"
import type { MenuItemRow } from "../../modules/restaurant/service"

export type UpsertMenuItemInput = {
  product_id: string
  prep_minutes?: number | null
  groups: {
    name: string
    min_select: number
    max_select: number
    sort_order?: number
    modifiers: { name: string; prices: Record<string, number>; is_available?: boolean; sort_order?: number }[]
  }[]
}

type Undo = { menu_item: { id: string; created: boolean; prep_minutes: number | null }; removed_groups: string[]; removed_modifiers: string[]; added_groups: string[]; added_modifiers: string[] }

function checkPrices(prices: unknown, name: string): Record<string, number> {
  if (!prices || typeof prices !== "object" || Array.isArray(prices)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${name}: prices must map currency codes to whole minor units.`)
  const out: Record<string, number> = {}
  for (const [code, value] of Object.entries(prices)) {
    if (!/^[a-z]{3}$/.test(code) || !Number.isSafeInteger(value) || (value as number) < 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `${name}: prices must map lower-case currency codes to whole minor units (150 is 1.50).`)
    }
    out[code] = value as number
  }
  return out
}

/**
 * Makes a Medusa product a menu item with these modifier groups, replacing
 * any it had. Replaced groups and choices are soft-deleted, so a bag holding
 * an old choice is refused at checkout ("the menu changed") rather than
 * charged a stale price.
 */
export const upsertMenuItemStep = createStep(
  "upsert-menu-item",
  async (input: UpsertMenuItemInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "product", fields: ["id"], filters: { id: input.product_id } })
    if (!data.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That product does not exist.")
    if (input.prep_minutes != null && (!Number.isInteger(input.prep_minutes) || input.prep_minutes < 0 || input.prep_minutes > 24 * 60)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "prep_minutes must be whole minutes, at most a day.")
    }
    if (!Array.isArray(input.groups) || input.groups.length > 30) throw new MedusaError(MedusaError.Types.INVALID_DATA, "groups must be a list of at most 30.")
    for (const group of input.groups) {
      if (!Array.isArray(group.modifiers) || !group.modifiers.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${group.name ?? "A group"} needs choices.`)
      assertGroupRule(group, group.modifiers.length)
      for (const m of group.modifiers) {
        if (typeof m.name !== "string" || !m.name.trim()) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Every choice needs a name.")
        m.prices = checkPrices(m.prices, m.name)
      }
    }

    const service = restaurant(container)
    const [existing] = (await service.listMenuItems({ product_id: input.product_id })) as unknown as MenuItemRow[]
    const undo: Undo = {
      menu_item: existing ? { id: existing.id, created: false, prep_minutes: existing.prep_minutes } : { id: "", created: true, prep_minutes: null },
      removed_groups: [],
      removed_modifiers: [],
      added_groups: [],
      added_modifiers: [],
    }
    const item = existing
      ? ((await service.updateMenuItems({ id: existing.id, prep_minutes: input.prep_minutes ?? null })) as unknown as MenuItemRow)
      : ((await service.createMenuItems({ product_id: input.product_id, prep_minutes: input.prep_minutes ?? null })) as unknown as MenuItemRow)
    undo.menu_item.id = item.id

    const oldGroups = (await service.listModifierGroups({ product_id: input.product_id })) as unknown as GroupRule[]
    const oldModifiers = oldGroups.length ? ((await service.listModifiers({ group_id: oldGroups.map((g) => g.id) })) as unknown as ModifierRule[]) : []
    if (oldModifiers.length) await service.softDeleteModifiers(oldModifiers.map((m) => m.id))
    if (oldGroups.length) await service.softDeleteModifierGroups(oldGroups.map((g) => g.id))
    undo.removed_groups = oldGroups.map((g) => g.id)
    undo.removed_modifiers = oldModifiers.map((m) => m.id)

    for (const [index, group] of input.groups.entries()) {
      const created = (await service.createModifierGroups({
        product_id: input.product_id,
        name: group.name.trim(),
        min_select: group.min_select,
        max_select: group.max_select,
        sort_order: group.sort_order ?? index,
      })) as unknown as GroupRule
      undo.added_groups.push(created.id)
      const modifiers = (await service.createModifiers(
        group.modifiers.map((m, i) => ({ group_id: created.id, name: m.name.trim(), prices: m.prices, is_available: m.is_available ?? true, sort_order: m.sort_order ?? i })),
      )) as unknown as ModifierRule[]
      undo.added_modifiers.push(...modifiers.map((m) => m.id))
    }
    return new StepResponse({ menu_item: item }, undo)
  },
  async (undo: Undo | undefined, { container }) => {
    if (!undo) return
    const service = restaurant(container)
    if (undo.added_modifiers.length) await service.deleteModifiers(undo.added_modifiers)
    if (undo.added_groups.length) await service.deleteModifierGroups(undo.added_groups)
    if (undo.removed_groups.length) await service.restoreModifierGroups(undo.removed_groups)
    if (undo.removed_modifiers.length) await service.restoreModifiers(undo.removed_modifiers)
    if (undo.menu_item.created) await service.deleteMenuItems([undo.menu_item.id])
    else await service.updateMenuItems({ id: undo.menu_item.id, prep_minutes: undo.menu_item.prep_minutes })
  },
)

export const upsertMenuItemWorkflow = createWorkflow("upsert-menu-item", (input: UpsertMenuItemInput) => {
  return new WorkflowResponse(upsertMenuItemStep(input))
})
