import { useEffect, useState } from 'react';

import { Login } from '@/screens/login';
import { DEMO, supabase } from '@/lib/supabase';

/** Deja pasar solo con sesion iniciada. En modo demo (sin Supabase) deja pasar siempre. */
export function Puerta({ children }: { children: React.ReactNode }) {
  const [sesion, setSesion] = useState<'cargando' | 'si' | 'no'>(DEMO ? 'si' : 'cargando');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSesion(data.session ? 'si' : 'no'));
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s ? 'si' : 'no'));
    return () => data.subscription.unsubscribe();
  }, []);

  if (sesion === 'cargando') return null;
  if (sesion === 'no') return <Login />;
  return <>{children}</>;
}
