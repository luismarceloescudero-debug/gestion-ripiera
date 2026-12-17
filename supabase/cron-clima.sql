-- Cron del clima (se aplica UNA vez, a mano, con el OK del dueno; NO es una migracion porque lleva la direccion del proyecto).
-- Antes: desplegar la funcion:  npx supabase functions deploy clima-diario --no-verify-jwt --project-ref <REF>
-- Reemplazar <REF> por la referencia del proyecto (la de la direccion https://<REF>.supabase.co).
-- Deshacer:  select cron.unschedule('clima-diario');  y  npx supabase functions delete clima-diario --project-ref <REF>
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('clima-diario', '5 * * * *', $$
  select net.http_post(url := 'https://<REF>.supabase.co/functions/v1/clima-diario', body := '{}'::jsonb)
$$);
