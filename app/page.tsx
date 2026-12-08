import {
  Activity,
  ArrowUpRight,
  Building2,
  ClipboardList,
  Headset,
  LayoutDashboard,
  Settings2,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";

const navigation = [
  { label: "Vue d'ensemble", icon: LayoutDashboard, active: true },
  { label: "Centres", icon: Building2 },
  { label: "Responsables", icon: ShieldCheck },
  { label: "Agents", icon: Users },
  { label: "Postes", icon: Headset },
  { label: "Affectations", icon: Workflow },
  { label: "Historique", icon: Activity },
];

const modules = [
  { title: "Centres", detail: "Organiser les sites et leurs responsables.", icon: Building2 },
  { title: "Équipes & agents", detail: "Gérer les profils et leur rattachement.", icon: Users },
  { title: "Postes de travail", detail: "Suivre les postes disponibles, occupés ou inactifs.", icon: Headset },
  { title: "Affectations", detail: "Attribuer et libérer les postes avec un historique.", icon: Workflow },
  { title: "Accès professionnels", detail: "Centraliser les accès 3CX, AnyDesk, VOX, EYBEM et CRM.", icon: ShieldCheck },
  { title: "Journal d'activité", detail: "Tracer les actions et les changements importants.", icon: ClipboardList },
];

export default function Home() {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Gestion Équipe - accueil">
          <span className="brand-mark"><Users size={19} /></span>
          <span><strong>Gestion Équipe</strong><small>ESPACE DE PILOTAGE</small></span>
        </a>
        <div className="nav-caption">ESPACE DE TRAVAIL</div>
        <nav className="navigation" aria-label="Navigation principale">
          {navigation.map(({ label, icon: Icon, active }) => (
            <a className={active ? "nav-link active" : "nav-link disabled"} href={active ? "/" : "#"} aria-disabled={!active} key={label}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {active && <span className="nav-indicator" />}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note"><ShieldCheck size={17} /><span><strong>Espace sécurisé</strong><small>Accès protégé par rôle</small></span></div>
          <div className="profile"><div className="avatar">AD</div><span><strong>Administrateur</strong><small>Profil à connecter</small></span><Settings2 size={17} /></div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Application <span>/</span> <strong>Vue d'ensemble</strong></div>
          <div className="topbar-right"><span className="environment"><i /> Initialisation du projet</span><div className="avatar small">AD</div></div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow">GESTION CENTRALISÉE</div>
              <h1>Vue d'ensemble</h1>
              <p className="intro">Pilotez vos centres, vos équipes et les postes de travail depuis un seul espace.</p>
            </div>
            <div className="date-chip"><Activity size={16} /> Espace administrateur</div>
          </section>

          <section className="setup-banner">
            <div className="setup-icon"><Settings2 size={21} /></div>
            <div className="setup-copy"><strong>Votre espace est en cours de configuration</strong><p>La structure de l'application est prête. La connexion Supabase et les premiers comptes seront activés à l'étape suivante.</p></div>
            <span className="setup-state">À CONFIGURER</span>
          </section>

          <section className="section-heading">
            <div><h2>Modules de gestion</h2><p>Les fonctionnalités principales de votre application.</p></div>
            <span className="module-count">06 MODULES</span>
          </section>

          <section className="module-grid">
            {modules.map(({ title, detail, icon: Icon }, index) => (
              <article className="module-card" key={title}>
                <div className="module-top"><span className="module-icon"><Icon size={20} /></span><span className="module-number">0{index + 1}</span></div>
                <h3>{title}</h3><p>{detail}</p>
                <div className="module-footer"><span>Configuration à venir</span><ArrowUpRight size={16} /></div>
              </article>
            ))}
          </section>

          <footer className="footer"><span>Gestion Équipe <b>·</b> Version 0.1.0</span><span>Une gestion claire, des équipes bien organisées.</span></footer>
        </div>
      </section>
    </main>
  );
}
