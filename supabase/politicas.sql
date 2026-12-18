-- Politicas de acceso para Supabase (se aplican DESPUES de las migraciones).
-- La app lee con usuarios autenticados y solo ciertas tablas. El bot y los importadores escriben con la clave de
-- servicio / conexion directa, que no pasa por estas politicas. Los telefonos (personas) y las sesiones del bot no se leen desde la app.

do $$
declare t text;
begin
  foreach t in array array[
    'plantas','equipos','materiales','personas','jornadas','produccion','despachos','paradas',
    'novedades_equipo','stock_diario','consumos','gastos','movimientos','previsto','etiquetas','tipos_service','registros_equipo','cambios_admin','invitaciones','requerimientos','recetas_hormigon','tramos','conjuntos',
    'configuraciones_eje','guias','pesadas','mensajes_originales','sesiones_bot','clima_horas','clima_diario',
    'checklist_puntos','checklist_hechos','checklist_respuestas','checklist_enlaces'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public;
grant usage on schema public to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'plantas','equipos','materiales','jornadas','produccion','despachos','paradas','novedades_equipo',
    'stock_diario','consumos','movimientos','previsto','configuraciones_eje','guias','pesadas','mensajes_originales','etiquetas','tipos_service','registros_equipo','requerimientos','recetas_hormigon','tramos','clima_horas','clima_diario','conjuntos',
    'checklist_puntos','checklist_hechos','checklist_respuestas'
  ] loop
    execute format('grant select on %I to authenticated', t);
    execute format('drop policy if exists lectura_autenticados on %I', t);
    execute format('create policy lectura_autenticados on %I for select to authenticated using (true)', t);
  end loop;
end $$;

-- Requerimientos: la app no lee el texto original ni quien informo (pueden traer nombres o telefonos).
revoke select on requerimientos from authenticated;
grant select (id, fecha_objetivo, planta_hormigon, concepto, material, viajes, m3_hormigon, creada_en) on requerimientos to authenticated;

-- Check list: la app lee la vista; los enlaces personales (checklist_enlaces) no se leen desde la app.
grant select on checklist_del_dia to authenticated;

grant execute on function resumen_diario(uuid, date) to authenticated;
-- Cuenta de toneladas (pura, sin datos): la usa resumen_diario y la puede usar la app.
grant execute on function tn_de(numeric, text, numeric) to authenticated;
grant execute on function tn_de(numeric, text, numeric, uuid) to authenticated;
