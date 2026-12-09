import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

import { consultasDemo } from "./consultas-demo";
import { consultasSupabase } from "./consultas-supabase";
import type { Consultas } from "./consultas";

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Sin URL de Supabase la app muestra datos de ejemplo. La clave publica solo sirve con una sesion iniciada (RLS). */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1" || !URL || !CLAVE;

export const supabase = DEMO
  ? null
  : createClient(URL!, CLAVE!, {
      auth: { storage: Platform.OS === "web" ? undefined : AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });

export const consultas: Consultas = supabase ? consultasSupabase(supabase) : consultasDemo;
