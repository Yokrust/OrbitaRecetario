-- Sección propia para las limonadas (pedido de la usuaria, 2026-12-13).
-- Solo añade el valor: Postgres no deja usarlo en la misma transacción, y moverlas va en 20261213200100.
alter type public.categoria_receta add value if not exists 'limonadas' before 'cocteleria';
