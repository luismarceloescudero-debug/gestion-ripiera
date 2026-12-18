-- Deposito privado de fotos del check list (T3). Solo la funcion `checklist` (clave de servicio) sube y firma enlaces.
-- Se puede correr dos veces. Si el esquema `storage` no existe (la base de pruebas en memoria), no hace nada.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('checklist-fotos', 'checklist-fotos', false)
    on conflict (id) do update set public = false;
  end if;
end $$;
