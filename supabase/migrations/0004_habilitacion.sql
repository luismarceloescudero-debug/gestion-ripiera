-- Una persona vinculada por /start no puede usar el bot hasta que el administrador la habilite.
alter table personas add column habilitada boolean not null default false;
