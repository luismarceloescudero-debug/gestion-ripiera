import { useCarga } from '@/hooks/use-carga';
import { SIN_CHECKLIST, type ChecklistDia } from '@/lib/checklist-vista';
import { consultas } from '@/lib/supabase';

/** Check list de los equipos de un día (solo lectura). `error` distingue «no pude traerlo» de «no hay». */
export function useChecklistDia(fecha: string): { dia: ChecklistDia; cargando: boolean; error?: string } {
  const c = useCarga(() => consultas.checklistDelDia(fecha), [fecha]);
  return { dia: c.datos ?? SIN_CHECKLIST, cargando: c.cargando, error: c.error };
}
