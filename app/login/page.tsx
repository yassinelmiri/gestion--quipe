"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Mountain, ShieldCheck, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError("Adresse e-mail ou mot de passe incorrect.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Configuration Supabase manquante ou indisponible. Vérifiez les variables d'environnement.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-landscape" aria-hidden="true">
        <div className="login-sun" />
        <div className="login-ridge ridge-one" />
        <div className="login-ridge ridge-two" />
        <div className="login-ridge ridge-three" />
      </div>
      <section className="login-card">
        <div className="login-brand">
          <span className="login-brand-icon"><Mountain size={21} /></span>
          <span><strong>Gestion Équipe</strong><small>ESPACE PROFESSIONNEL</small></span>
        </div>
        <div className="login-intro">
          <div className="login-eyebrow"><ShieldCheck size={14} /> ACCÈS SÉCURISÉ</div>
          <h1>Bienvenue<br /><em>dans votre espace.</em></h1>
          <p>Connectez-vous pour accéder à votre centre et à vos outils de gestion.</p>
        </div>
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">Adresse e-mail</label>
          <input id="login-email" type="email" autoComplete="username" placeholder="nom@entreprise.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <label htmlFor="login-password">Mot de passe</label>
          <div className="password-field">
            <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Votre mot de passe" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="button" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
          </div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="login-submit" type="submit" disabled={loading}>
            {loading ? <><LoaderCircle size={17} className="login-spinner" /> Connexion...</> : "Se connecter"}
          </button>
        </form>
        <div className="login-security"><ShieldCheck size={15} /> Connexion protégée par Supabase Auth</div>
      </section>
      <footer className="login-footer">© 2026 Gestion Équipe · Clarté · Sécurité · Organisation</footer>
    </main>
  );
}
