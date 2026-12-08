"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, RefreshCw, LockKeyhole, Eye, EyeOff, X, Save, UserRound, Monitor, CircleAlert, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Role = "admin" | "manager" | "member";
type Center = { id: string; name: string };
type Agent = { id: string; full_name: string; center_id: string };
type Post = { id: string; name: string; status: "available" | "occupied" | "inactive"; center_id: string; created_at: string };
type Credentials = {
  threeCx: { login: string; password: string };
  anyDesk: { address: string; password: string };
  vox: { login: string; password: string };
  eybem: { sip: string };
  crm: { login: string; password: string };
};

const emptyCredentials: Credentials = {
  threeCx: { login: "", password: "" },
  anyDesk: { address: "", password: "" },
  vox: { login: "", password: "" },
  eybem: { sip: "" },
  crm: { login: "", password: "" },
};

export default function PostsPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("member");
  const [centerId, setCenterId] = useState("");
  const [centers, setCenters] = useState<Center[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedCenter, setSelectedCenter] = useState("");
  const [newPostName, setNewPostName] = useState("");
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [credentialsPost, setCredentialsPost] = useState<Post | null>(null);
  const [credentials, setCredentials] = useState<Credentials>(emptyCredentials);
  const [credentialsLoaded, setCredentialsLoaded] = useState(false);
  const [credentialsVisible, setCredentialsVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/login"); return; }

      const { data: profile, error: profileError } = await supabase
        .from("profiles").select("role, center_id, is_active").eq("id", user.id).maybeSingle();
      if (profileError || !profile?.is_active) throw new Error("Profil utilisateur introuvable ou désactivé.");
      const currentRole = profile.role as Role;
      setRole(currentRole);
      setCenterId(profile.center_id || "");

      const [{ data: centerRows, error: centerError }, { data: postRows, error: postError }, { data: agentRows, error: agentError }] = await Promise.all([
        supabase.from("centers").select("id, name").order("name"),
        supabase.from("posts").select("id, name, status, center_id, created_at").is("deleted_at", null).order("name"),
        supabase.from("agents").select("id, full_name, center_id").eq("status", "active").is("deleted_at", null).order("full_name"),
      ]);
      if (centerError || postError || agentError) throw new Error("Impossible de charger les données du centre.");
      setCenters((centerRows || []) as Center[]);
      setPosts((postRows || []) as Post[]);
      setAgents((agentRows || []) as Agent[]);
      if (currentRole === "admin" && centerRows?.length && !selectedCenter) setSelectedCenter(centerRows[0].id);
      if (currentRole === "manager") setSelectedCenter(profile.center_id || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }, [router, selectedCenter]);

  useEffect(() => { void loadData(); }, [loadData]);

  const visiblePosts = role === "admin" ? posts : posts.filter((post) => post.center_id === centerId);
  const activeAgents = agents.filter((agent) => agent.center_id === (role === "admin" ? selectedCenter : centerId));
  const centerName = (id: string) => centers.find((center) => center.id === id)?.name || "Centre";

  async function createPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetCenter = role === "admin" ? selectedCenter : centerId;
    if (!targetCenter || !newPostName.trim()) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error: insertError } = await supabase.from("posts").insert({
        name: newPostName.trim(), center_id: targetCenter, status: "available",
      }).select("id").single();
      if (insertError) throw insertError;
      await supabase.from("activity_logs").insert({
        actor_id: user?.id, center_id: targetCenter, action: "post.created",
        entity_type: "post", entity_id: data.id, metadata: { name: newPostName.trim() },
      });
      setNewPostName(""); setMessage("Poste créé.");
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Création impossible.");
    } finally { setBusy(false); }
  }

  async function assignPost(post: Post) {
    const agentId = assignments[post.id];
    if (!agentId) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc("assign_post", { target_post: post.id, target_agent: agentId });
      if (rpcError) throw rpcError;
      setMessage("Poste affecté avec succès.");
      await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "Affectation impossible."); }
    finally { setBusy(false); }
  }

  async function releasePost(post: Post) {
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc("release_post", { target_post: post.id });
      if (rpcError) throw rpcError;
      setMessage("Poste libéré.");
      await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "Libération impossible."); }
    finally { setBusy(false); }
  }

  async function deactivatePost(post: Post) {
    if (!window.confirm("Désactiver ce poste ? Cette action le rendra indisponible.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const { error: updateError } = await supabase.from("posts").update({ status: "inactive", updated_at: new Date().toISOString() }).eq("id", post.id);
      if (updateError) throw updateError;
      await supabase.from("activity_logs").insert({
        actor_id: user?.id, center_id: post.center_id, action: "post.deactivated",
        entity_type: "post", entity_id: post.id, metadata: { name: post.name },
      });
      setMessage("Poste désactivé.");
      await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "Désactivation impossible."); }
    finally { setBusy(false); }
  }

  async function openCredentials(post: Post) {
    setCredentialsPost(post);
    setCredentials(emptyCredentials);
    setCredentialsLoaded(false);
    setCredentialsVisible(false);
    setError(""); setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/posts/${post.id}/credentials`, { method: "GET", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        if (response.status !== 404) throw new Error(result.error || "Consultation impossible.");
      } else {
        setCredentials(result.credentials as Credentials);
        setCredentialsLoaded(true);
        setCredentialsVisible(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Consultation impossible.");
    } finally { setBusy(false); }
  }

  async function saveCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!credentialsPost) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/posts/${credentialsPost.id}/credentials`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Enregistrement impossible.");
      setMessage("Identifiants enregistrés et journalisés.");
      setCredentialsLoaded(true);
      setCredentialsVisible(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }

  function updateCredential<K extends keyof Credentials>(key: K, field: keyof Credentials[K], value: string) {
    setCredentials((current) => ({
      ...current,
      [key]: { ...current[key], [field]: value },
    }));
  }

  return (
    <main className="posts-shell">
      <header className="posts-header">
        <Link href="/" className="posts-back"><ArrowLeft size={17} /> Tableau de bord</Link>
        <span className="posts-role">{role === "admin" ? "Administrateur" : role === "manager" ? "Manager" : "Membre"}</span>
      </header>
      <section className="posts-content">
        <div className="posts-title-row">
          <div><div className="posts-eyebrow">GESTION OPÉRATIONNELLE</div><h1>Postes de travail</h1><p>Gérez les postes, les affectations et les accès professionnels de vos centres.</p></div>
          <button className="posts-refresh" onClick={() => void loadData()} disabled={loading}><RefreshCw size={15} /> Actualiser</button>
        </div>

        {error && <div className="posts-alert error"><CircleAlert size={16} />{error}</div>}
        {message && <div className="posts-alert success"><CheckCircle2 size={16} />{message}</div>}

        <div className="posts-toolbar">
          {role === "admin" && <label>Centre<select value={selectedCenter} onChange={(e) => setSelectedCenter(e.target.value)}><option value="">Choisir un centre</option>{centers.map((center) => <option key={center.id} value={center.id}>{center.name}</option>)}</select></label>}
          {(role === "admin" || role === "manager") && <form className="post-create-form" onSubmit={createPost}><input value={newPostName} onChange={(e) => setNewPostName(e.target.value)} placeholder="Nom du nouveau poste" required maxLength={100} /><button disabled={busy || !(role === "admin" ? selectedCenter : centerId)}><Plus size={16} /> Ajouter un poste</button></form>}
        </div>

        {loading ? <div className="posts-empty">Chargement des postes...</div> : visiblePosts.length === 0 ? <div className="posts-empty"><Monitor size={26} /><strong>Aucun poste pour le moment</strong><span>Ajoutez un poste pour commencer la gestion de votre centre.</span></div> : (
          <div className="posts-table-wrap"><table className="posts-table"><thead><tr><th>Poste</th><th>Centre</th><th>Statut</th><th>Affectation</th><th>Accès professionnels</th><th>Actions</th></tr></thead><tbody>
            {visiblePosts.filter((post) => role !== "admin" || !selectedCenter || post.center_id === selectedCenter).map((post) => (
              <tr key={post.id}>
                <td><strong>{post.name}</strong><small>Ajouté le {new Date(post.created_at).toLocaleDateString("fr-FR")}</small></td>
                <td>{centerName(post.center_id)}</td>
                <td><span className={`post-status ${post.status}`}>{post.status === "available" ? "Disponible" : post.status === "occupied" ? "Occupé" : "Inactif"}</span></td>
                <td>{post.status === "occupied" ? <button className="post-action secondary" onClick={() => void releasePost(post)} disabled={busy}>Libérer</button> : post.status === "available" ? <div className="assign-control"><select aria-label={`Choisir un agent pour ${post.name}`} value={assignments[post.id] || ""} onChange={(e) => setAssignments((v) => ({ ...v, [post.id]: e.target.value }))}><option value="">Choisir un agent</option>{agents.filter((agent) => agent.center_id === post.center_id).map((agent) => <option key={agent.id} value={agent.id}>{agent.full_name}</option>)}</select><button className="post-action" onClick={() => void assignPost(post)} disabled={busy || !assignments[post.id]}>Affecter</button></div> : <span className="post-muted">—</span>}</td>
                <td><button className="post-action credentials-action" onClick={() => void openCredentials(post)} disabled={busy}><LockKeyhole size={14} /> Identifiants</button></td>
                <td>{post.status !== "inactive" && <button className="post-text-action" onClick={() => void deactivatePost(post)} disabled={busy}>Désactiver</button>}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </section>

      {credentialsPost && <div className="credentials-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCredentialsPost(null); }}>
        <section className="credentials-modal" role="dialog" aria-modal="true" aria-labelledby="credentials-title">
          <div className="credentials-modal-head"><div><div className="posts-eyebrow">ACCÈS DU POSTE</div><h2 id="credentials-title">{credentialsPost.name}</h2><p>{centerName(credentialsPost.center_id)}</p></div><button className="modal-close" onClick={() => setCredentialsPost(null)} aria-label="Fermer"><X size={18} /></button></div>
          <div className="credentials-info"><LockKeyhole size={15} /> Les mots de passe sont chiffrés en base et leur consultation est journalisée.</div>
          <form className="credentials-form" onSubmit={saveCredentials}>
            <CredentialFields title="3CX" firstLabel="Login" firstValue={credentials.threeCx.login} firstChange={(v) => updateCredential("threeCx","login",v)} secondLabel="Mot de passe" secondValue={credentials.threeCx.password} secondChange={(v) => updateCredential("threeCx","password",v)} password={!credentialsVisible} />
            <CredentialFields title="AnyDesk" firstLabel="ID / Adresse" firstValue={credentials.anyDesk.address} firstChange={(v) => updateCredential("anyDesk","address",v)} secondLabel="Mot de passe" secondValue={credentials.anyDesk.password} secondChange={(v) => updateCredential("anyDesk","password",v)} password={!credentialsVisible} />
            <CredentialFields title="VOX" firstLabel="Login" firstValue={credentials.vox.login} firstChange={(v) => updateCredential("vox","login",v)} secondLabel="Mot de passe" secondValue={credentials.vox.password} secondChange={(v) => updateCredential("vox","password",v)} password={!credentialsVisible} />
            <CredentialFields title="EYBEM" firstLabel="SIP" firstValue={credentials.eybem.sip} firstChange={(v) => updateCredential("eybem","sip",v)} />
            <CredentialFields title="CRM" firstLabel="Login" firstValue={credentials.crm.login} firstChange={(v) => updateCredential("crm","login",v)} secondLabel="Mot de passe" secondValue={credentials.crm.password} secondChange={(v) => updateCredential("crm","password",v)} password={!credentialsVisible} />
            <div className="credentials-actions"><button type="button" className="post-action secondary" onClick={() => setCredentialsVisible((v) => !v)}><>{credentialsVisible ? <EyeOff size={15} /> : <Eye size={15} />}{credentialsVisible ? "Masquer" : "Afficher"}</></button><button className="credentials-save" type="submit" disabled={busy}><Save size={15} /> Enregistrer</button></div>
          </form>
          {!credentialsLoaded && <p className="credentials-hint">Aucun identifiant enregistré ? Saisissez les accès puis cliquez sur Enregistrer.</p>}
        </section>
      </div>}
    </main>
  );
}

function CredentialFields({
  title, firstLabel, firstValue, firstChange, secondLabel, secondValue, secondChange, password = false,
}: {
  title: string; firstLabel: string; firstValue: string; firstChange: (value: string) => void;
  secondLabel?: string; secondValue?: string; secondChange?: (value: string) => void; password?: boolean;
}) {
  return <fieldset className="credential-group"><legend>{title}</legend><label>{firstLabel}<input value={firstValue} onChange={(e) => firstChange(e.target.value)} autoComplete="off" /></label>{secondLabel && <label>{secondLabel}<input type={password ? "password" : "text"} value={secondValue || ""} onChange={(e) => secondChange?.(e.target.value)} autoComplete="new-password" /></label>}</fieldset>;
}
