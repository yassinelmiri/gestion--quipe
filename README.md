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

La clé publishable peut être utilisée dans le navigateur avec RLS activé. Ne jamais exposer une clé `service_role` ou une clé secrète dans une variable `NEXT_PUBLIC_*`.

## État actuel
- Dashboard responsive avec ambiance sombre naturelle, paysage montagneux et bascule clair/sombre.
- Structure des menus et indicateurs du dashboard.
- Clients Supabase navigateur et serveur.
- Middleware Next.js 15 pour actualiser les sessions Auth via cookies.
- La connexion aux données, l'authentification avec écrans de connexion, le schéma SQL, les règles RLS et les modules CRUD restent à implémenter et à tester sur le projet Supabase cible.

## Règles métier du cahier des charges
- Un Admin accède à tous les centres.
- Un Manager est limité à son centre.
- Chaque centre possède un seul responsable.
- Un agent peut avoir un seul poste actif à la fois.
- Un poste inactif ne peut pas être affecté.
- Une affectation rend le poste occupé ; sa libération le rend disponible.
- Les affectations terminées et les journaux d'activité sont conservés.
- Les suppressions d'agents et de postes doivent être logiques pour préserver l'historique.
- Les accès 3CX, AnyDesk, VOX, EYBEM et CRM sont sensibles : chiffrement côté serveur, accès limité, masquage par défaut et journalisation des consultations/modifications.

## Modules prévus
Centres · Responsables · Agents · Postes · Affectations · Accès professionnels · Historique et journal d'activité.
