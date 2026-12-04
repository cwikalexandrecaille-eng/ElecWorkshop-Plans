-- Bibliothèque : lecture pour les comptes connectés, édition sous les politiques admin/chef existantes.
-- Aucun accès anonyme et aucune suppression physique : les symboles retirés restent restaurables.
grant select on public.electrical_symbols to authenticated;
grant insert (slug,name,category,paths,active,created_by) on public.electrical_symbols to authenticated;
grant update (name,category,paths,active) on public.electrical_symbols to authenticated;
