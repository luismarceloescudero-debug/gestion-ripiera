import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';

import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

/** Pantalla de ingreso: los datos de la ripiera solo se ven con una cuenta. */
export function Login() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string>();
  const [entrando, setEntrando] = useState(false);

  const entrar = async () => {
    if (!supabase) return;
    setEntrando(true);
    setError(undefined);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    if (e) setError('No pude ingresar. Revisá el mail y la clave.');
    setEntrando(false);
  };

  const campo = [styles.campo, { borderColor: t.borde, backgroundColor: t.backgroundElement, color: t.text }];
  return (
    <Pantalla titulo="Ingresar">
      <Tarjeta>
        <TextInput style={campo} value={email} onChangeText={setEmail} placeholder="Mail" placeholderTextColor={t.textSecondary} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <TextInput style={campo} value={clave} onChangeText={setClave} placeholder="Clave" placeholderTextColor={t.textSecondary} secureTextEntry autoComplete="password" onSubmitEditing={entrar} />
        {error ? <Text style={[styles.error, { color: t.alerta }]}>{error}</Text> : null}
        <Pressable accessibilityRole="button" onPress={entrar} disabled={entrando} style={[styles.boton, { backgroundColor: t.aviso, borderColor: t.text, opacity: entrando ? 0.6 : 1 }]}>
          <Text style={[styles.botonTexto, { color: t.text }]}>{entrando ? 'Ingresando…' : 'Ingresar'}</Text>
        </Pressable>
      </Tarjeta>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  campo: { borderWidth: 3, borderRadius: 16, padding: 14, fontSize: 20, fontWeight: '600' },
  boton: { borderWidth: 3, borderRadius: 16, padding: 14, alignItems: 'center' },
  botonTexto: { fontSize: 22, fontWeight: '800' },
  error: { fontSize: 18, fontWeight: '700' },
});
