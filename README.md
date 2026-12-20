# AI Universe — version UCL WORKSPACE

Espace IA des vendeurs : assistant, créateur de PDF, fiches produit, publicités, images, textes, service client, outil sur mesure, bilan des ventes, boîte à outils.

L'accès est réservé aux abonnés : UCL WORKSPACE ouvre ce site avec un jeton de connexion, et la fonction serveur vérifie le compte et l'abonnement avant chaque demande IA.

## Variables d'environnement (Netlify)
Voir `.env.example`.

## Table Supabase (quota quotidien)
```sql
create table if not exists public.ai_usage(user_id uuid not null, day date not null default current_date, n int not null default 0, primary key(user_id,day));
alter table public.ai_usage enable row level security;
grant all on public.ai_usage to service_role;
```
