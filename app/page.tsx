"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Activity, ArrowUpRight, Building2, ClipboardList, Headset, LayoutDashboard,
  Moon, Settings2, ShieldCheck, Sun, Users, Workflow, Menu, Search,
  Bell, ChevronDown, Mountain, LockKeyhole, CircleDot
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

const metrics = [
  { label: "Centres", value: "—", note: "Données à connecter", icon: Building2 },
  { label: "Agents", value: "—", note: "Données à connecter", icon: Users },
  { label: "Postes disponibles", value: "—", note: "Données à connecter", icon: Headset },
  { label: "Postes occupés", value: "—", note: "Données à connecter", icon: Workflow },
];

const modules = [
  { title: "Centres", detail: "Sites, responsables et état de chaque centre.", icon: Building2, tag: "Organisation" },
  { title: "Équipes & agents", detail: "Profils, statut et historique des agents.", icon: Users, tag: "Ressources" },
  { title: "Postes de travail", detail: "Postes disponibles, occupés ou inactifs.", icon: Headset, tag: "Matériel" },
  { title: "Affectations", detail: "Attribuer ou libérer un poste en conservant l'historique.", icon: Workflow, tag: "Opérations" },
  { title: "Accès professionnels", detail: "Accès 3CX, AnyDesk, VOX, EYBEM et CRM protégés.", icon: LockKeyhole, tag: "Sécurité" },
  { title: "Journal d'activité", detail: "Traçabilité des actions et des modifications.", icon: ClipboardList, tag: "Audit" },
];

export default function Home() {
  const router = useRouter();
  const [account, setAccount] = useState({ name: "Utilisateur", role: "Compte professionnel" });
  const [dark, setDark] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return;
    const supabase = createClient();
    let mounted = true;

    async function loadAccount() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !mounted) return;
      const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle();
      if (!mounted) return;
      const roleLabel = profile?.role === "admin" ? "Administrateur" : profile?.role === "manager" ? "Manager" : "Membre";
      setAccount({ name: profile?.full_name?.trim() || user.email || "Utilisateur", role: roleLabel });
    }

    void loadAccount();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { void loadAccount(); });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className={dark ? "app-shell theme-dark" : "app-shell theme-light"}>
      <aside className={mobileNav ? "sidebar sidebar-open" : "sidebar"}>
        <a className="brand" href="/" aria-label="Gestion Équipe - accueil">
          <span className="brand-mark"><Mountain size={20} /></span>
          <span><strong>Gestion Équipe</strong><small>ESPACE DE PILOTAGE</small></span>
        </a>
        <div className="nav-caption">MENU PRINCIPAL</div>
        <nav className="navigation" aria-label="Navigation principale">
          {navigation.map(({ label, icon: Icon, active }) => (
            <a className={active ? "nav-link active" : label === "Postes" ? "nav-link" : "nav-link disabled"} href={active ? "/" : label === "Postes" ? "/posts" : "#"} aria-disabled={!active && label !== "Postes"} key={label} title={label}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {active && <span className="nav-indicator" />}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note"><ShieldCheck size={18} /><span><strong>Environnement sécurisé</strong><small>Accès selon votre rôle</small></span></div>
          <div className="profile"><div className="avatar">AD</div><span><strong>{account.name}</strong><small>{account.role}</small></span><Settings2 size={17} /></div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Ouvrir le menu"><Menu size={19} /></button>
            <div className="breadcrumb">Espace de travail <span>/</span> <strong>Vue d'ensemble</strong></div>
          </div>
          <div className="topbar-right">
            <span className="environment"><i /> Configuration initiale</span>
            <button className="icon-button" aria-label={dark ? "Activer le thème clair" : "Activer le thème sombre"} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="icon-button" aria-label="Notifications"><Bell size={18} /></button>
            <div className="top-user"><span className="top-user-name">{account.name}</span><button className="logout-button" onClick={handleSignOut}>Déconnexion</button></div>
          </div>
        </header>

        <div className="content">
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow"><span /> VOTRE ESPACE DE GESTION</div>
              <h1>Tout votre centre,<br /><em>en harmonie.</em></h1>
              <p>Une vision claire de vos équipes, de vos postes et de vos opérations quotidiennes.</p>
              <div className="hero-meta"><span><CircleDot size={14} /> Tableau de bord administrateur</span><span className="hero-separator">·</span><span>Version 0.1</span></div>
            </div>
            <div className="mountain-scene" aria-hidden="true">
              <div className="moon-glow" />
              <div className="mountain mountain-back" />
              <div className="mountain mountain-mid" />
              <div className="mountain mountain-front" />
              <div className="tree-line" />
              <div className="scene-caption"><Mountain size={14} /> PRENDRE DE LA HAUTEUR</div>
            </div>
          </section>

          <section className="metrics-grid" aria-label="Indicateurs">
            {metrics.map(({ label, value, note, icon: Icon }) => (
              <article className="metric-card" key={label}>
                <div className="metric-head"><span>{label}</span><span className="metric-icon"><Icon size={17} /></span></div>
                <div className="metric-value">{value}</div>
                <div className="metric-note"><span className="metric-dot" />{note}</div>
              </article>
            ))}
          </section>

          <section className="section-heading">
            <div><div className="eyebrow compact">VOTRE ORGANISATION</div><h2>Les espaces de gestion</h2><p>Retrouvez les outils essentiels depuis un seul endroit.</p></div>
            <div className="search-chip"><Search size={15} /><span>Recherche globale bientôt disponible</span></div>
          </section>

          <section className="module-grid">
            {modules.map(({ title, detail, icon: Icon, tag }, index) => (
              <article className="module-card" key={title}>
                <div className="module-top"><span className="module-icon"><Icon size={19} /></span><span className="module-tag">{tag}</span></div>
                <h3>{title}</h3><p>{detail}</p>
                <div className="module-footer"><span>Module à connecter</span><span className="module-index">0{index + 1}</span></div>
              </article>
            ))}
          </section>

          <footer className="footer"><span>© 2026 Gestion Équipe <b>·</b> Espace professionnel</span><span>Clarté · Sécurité · Organisation</span></footer>
        </div>
      </section>
    </main>
  );
}
