-- La limonada sale de «Matcha y tés». Pink y dirty lemonade llevan alcohol y siguen en coctelería.
-- No la mueve si el equipo ya le cambió la sección desde la app.
update public.recetas
set categoria = 'limonadas'
where slug = 'limonada' and categoria = 'matcha_tes';
