-- Guias dudosas: Mineria tiene guias de prueba o mal hechas (sobre todo al principio). Se cargan todas, pero con el motivo en `duda`.
-- duda is null = guia buena. Los cruces y resumenes usan solo `where duda is null`.
alter table guias add column if not exists duda text;
create index if not exists guias_duda_idx on guias (fecha) where duda is null;
