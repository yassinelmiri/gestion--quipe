# Initialiser le premier administrateur

À faire une seule fois après avoir créé l'utilisateur dans **Supabase Auth**.

1. Dans Supabase Dashboard → Authentication → Users, créer l'utilisateur avec son adresse e-mail professionnelle.
2. Ouvrir SQL Editor avec un compte propriétaire du projet.
3. Remplacer l'adresse e-mail et le nom dans la requête ci-dessous, puis l'exécuter.

```sql
insert into public.profiles (id, full_name, role, center_id, is_active)
select id, 'Administrateur principal', 'admin', null, true
from auth.users
where email = 'admin@votre-entreprise.ma'
on conflict (id) do update
set full_name = excluded.full_name,
    role = 'admin',
    center_id = null,
    is_active = true,
    updated_at = now();
```

Vérifier qu'une seule ligne Admin a été créée :

```sql
select id, full_name, role, center_id, is_active
from public.profiles
where role = 'admin';
```

Ne jamais donner le rôle Admin depuis un formulaire public ou depuis les métadonnées modifiables par l'utilisateur. La création des autres profils et l'attribution des centres doivent être réservées à un administrateur.

**Important :** ce guide ne crée aucun utilisateur et n'exécute aucune opération. Il s'agit d'une étape manuelle à réaliser dans le bon projet Supabase après application des migrations.
