# Gestion Équipe

Application de gestion des centres, responsables, agents, postes et affectations.

## Stack
- Next.js 15 + React 19 + TypeScript
- Supabase Auth et PostgreSQL (connexion à finaliser après confirmation du projet Supabase)
- Interface responsive en français

## Démarrage
```bash
npm install
cp .env.example .env.local
npm run dev
```

Variables d'environnement requises :
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Ne jamais placer une clé `service_role` ou une clé secrète dans une variable `NEXT_PUBLIC_*`.

## Règles métier de départ
- Un Admin accède à tous les centres.
- Un Manager est limité à son centre.
- Chaque centre possède un seul responsable.
- Un agent ne peut avoir qu'un seul poste actif à la fois.
- Un poste inactif ne peut pas être affecté.
- Les affectations terminées et les journaux d'activité sont conservés.
- Les identifiants 3CX, AnyDesk, VOX, EYBEM et CRM doivent être chiffrés côté serveur.

## État du projet
Le dépôt initial ne contenait qu'un README. La branche `version-01` reçoit la première structure Next.js. La connexion Supabase, les migrations et les fonctionnalités métier seront ajoutées après validation de l'instance Supabase cible.
