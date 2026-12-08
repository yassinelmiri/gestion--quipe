# Gestion Équipe

Application de gestion des centres, responsables, agents, postes, accès professionnels et affectations.

## Stack technique
- Next.js 15 + React 19 + TypeScript
- Supabase Auth + PostgreSQL
- `@supabase/ssr` pour les sessions sécurisées par cookies
- Interface responsive avec thème sombre naturel et thème clair

## Démarrage local
```bash
npm install
cp .env.example .env.local
npm run dev
```

Renseigner dans `.env.local` :
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `CREDENTIALS_ENCRYPTION_KEY` (clé secrète de 32 octets encodée en 64 caractères hexadécimaux)

Générer une clé avec :
```bash
openssl rand -hex 32
```

Ne jamais committer la vraie clé de chiffrement. La clé ne doit jamais être préfixée par `NEXT_PUBLIC_`, ni envoyée au navigateur. La clé publishable peut être utilisée dans le navigateur avec RLS activé. Ne jamais exposer une clé `service_role` ou une clé secrète dans une variable `NEXT_PUBLIC_*`.

## État actuel
- Dashboard responsive avec ambiance sombre naturelle, paysage montagneux et bascule clair/sombre.
- Structure des menus et indicateurs du dashboard.
- Clients Supabase navigateur et serveur.
- Middleware Next.js 15 pour actualiser les sessions Auth via cookies.
- Fonction de chiffrement/déchiffrement AES-256-GCM côté serveur pour les identifiants professionnels (`lib/credentials-crypto.ts`).
- Page de connexion Supabase Auth (e-mail/mot de passe), protection des routes et déconnexion.
- Schéma SQL initial, règles RLS, fonctions d'affectation/libération et audit atomique des identifiants préparés dans `supabase/migrations/`.
- API serveur de consultation et de modification des identifiants, avec contrôle Admin/Manager, chiffrement AES-256-GCM et journalisation sans valeurs secrètes.
- Module Postes: liste filtrée par centre, création, affectation/libération transactionnelle, désactivation, popup des identifiants et sauvegarde chiffrée via API serveur.
- Les migrations n'ont pas encore été appliquées au projet Supabase cible. Les modules Centres, Responsables et Agents, l'historique complet de toutes les opérations et les tests d'intégration restent à finaliser.

## Règles métier du cahier des charges
- Un Admin accède à tous les centres.
- Un Manager est limité à son centre.
- Chaque centre possède un seul responsable.
- Un agent peut avoir un seul poste actif à la fois.
- Un poste inactif ne peut pas être affecté.
- Une affectation rend le poste occupé ; sa libération le rend disponible.
- Les affectations terminées et les journaux d'activité sont conservés.
- Les suppressions d'agents et de postes doivent être logiques pour préserver l'historique.
- Chaque poste contient les accès 3CX (login/mot de passe), AnyDesk (ID/mot de passe), VOX (login/mot de passe), EYBEM (SIP) et CRM (login/mot de passe).
- L'Admin peut consulter les identifiants de tous les centres ; le Manager peut consulter, copier et modifier ceux de son propre centre uniquement ; les autres rôles n'y ont pas accès.
- Les secrets ne sont jamais affichés automatiquement. Ils restent chiffrés au repos avec AES-256-GCM et ne peuvent être déchiffrés que côté serveur après vérification du rôle et du périmètre du centre.
- Toute consultation/révélation ou modification des identifiants est inscrite dans le journal d'activité. Les valeurs secrètes ne doivent jamais être écrites dans les logs.

## Mise en service Supabase
1. Créer/configurer le projet Supabase cible et renseigner l'URL et la clé publishable dans les variables d'environnement de déploiement.
2. Définir `CREDENTIALS_ENCRYPTION_KEY` uniquement côté serveur avec `openssl rand -hex 32`. Conserver une sauvegarde sécurisée de cette clé : perdre la clé rend les secrets chiffrés irrécupérables.
3. Appliquer les migrations SQL de `supabase/migrations/` dans l'ordre chronologique.
4. Créer le premier utilisateur dans Supabase Auth, puis lui attribuer le rôle Admin dans `public.profiles` depuis l'environnement SQL sécurisé. Ne jamais créer un Admin à partir d'une valeur de rôle fournie par le navigateur.
5. Créer les profils Managers et leur centre; un seul Manager par centre est autorisé.

Les migrations sont préparées mais **non exécutées** sur le projet distant tant que l'accès au projet Supabase n'est pas disponible. Ne pas saisir de vrais mots de passe professionnels avant d'avoir configuré la clé serveur et appliqué les migrations.

## Modules prévus
Centres · Responsables · Agents · Postes · Affectations · Accès professionnels · Historique et journal d'activité.
