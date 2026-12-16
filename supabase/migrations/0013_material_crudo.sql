-- Material «crudo»: las paladas del chat viejo que no dicen material son crudo de las dos Dibacco (dueño, 15/12/2026).
-- Las tn salen al sumar con tn_de (palada = 2 m3, 1,55 tn/m3), como el resto de la produccion en paladas.
insert into materiales(nombre) values ('crudo') on conflict (nombre) do nothing;
