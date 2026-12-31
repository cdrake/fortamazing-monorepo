import type { FoodItem } from "../types/FoodItem"

/** Returns [] when nothing matches; throws when the lookup itself fails. */
export async function searchFoods(params: { query: string } | { upc: string }): Promise<FoodItem[]> {
  const res = await fetch(`/api/nutrition?${new URLSearchParams(params)}`)
  // The API answers "no match" with a JSON 404; an HTML 404 (route missing) fails to parse and throws.
  const body = await res.json()
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`Nutrition lookup failed (${res.status})`)
  return body
}
