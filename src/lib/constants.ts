import type { MealType } from './types'
export const MEAL_LABEL: Record<MealType, string> = {
  desayuno: 'Desayuno', almuerzo: 'Almuerzo', merienda: 'Merienda', cena: 'Cena', snack: 'Snack'
}
export const MEAL_ORDER: MealType[] = ['desayuno', 'almuerzo', 'merienda', 'cena', 'snack']
export const FAST_PROTOCOLS = [
  { value: '12:12', label: '12/12', hours: 12 },
  { value: '14:10', label: '14/10', hours: 14 },
  { value: '16:8', label: '16/8', hours: 16 },
  { value: 'custom', label: 'Personalizado', hours: 0 }
] as const
