import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  decryptCredentialPayload,
  encryptCredentialPayload,
  isCredentialPayload,
  type EncryptedCredentialPayload,
} from "@/lib/credentials-crypto";
import { canViewProfessionalCredentials, type AppRole } from "@/lib/permissions";

type RouteContext = { params: Promise<{ postId: string }> };

async function authorizePost(postId: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { response: NextResponse.json({ error: "Authentification requise." }, { status: 401 }) } as const;
  }

  const [{ data: profile, error: profileError }, { data: post, error: postError }] =
    await Promise.all([
      supabase.from("profiles").select("id, role, center_id, is_active").eq("id", user.id).maybeSingle(),
      supabase.from("posts").select("id, center_id").eq("id", postId).is("deleted_at", null).maybeSingle(),
    ]);

  if (profileError || postError) {
    return { response: NextResponse.json({ error: "Impossible de vérifier les autorisations." }, { status: 500 }) } as const;
  }

  if (!profile || !profile.is_active || !post) {
    return { response: NextResponse.json({ error: "Poste introuvable ou accès refusé." }, { status: 404 }) } as const;
  }

  const allowed = canViewProfessionalCredentials({
    role: profile.role as AppRole,
    userCenterId: profile.center_id,
    credentialCenterId: post.center_id,
  });

  if (!allowed) {
    return { response: NextResponse.json({ error: "Vous n'avez pas accès aux identifiants de ce centre." }, { status: 403 }) } as const;
  }

  return { supabase, user, post } as const;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { postId } = await context.params;
    const access = await authorizePost(postId);
    if ("response" in access) return access.response;

    const { data: credentials, error } = await access.supabase
      .from("post_credentials")
      .select("encrypted_payload")
      .eq("post_id", postId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "Impossible de récupérer les identifiants." }, { status: 500 });
    }
    if (!credentials) {
      return NextResponse.json({ error: "Aucun identifiant enregistré pour ce poste." }, { status: 404 });
    }

    // Le RPC écrit l'audit avant toute révélation et échoue si la journalisation est impossible.
    const { error: auditError } = await access.supabase.rpc("record_credential_reveal", {
      target_post: postId,
    });

    if (auditError) {
      return NextResponse.json({ error: "Consultation non autorisée: journalisation indisponible." }, { status: 500 });
    }

    const payload = decryptCredentialPayload(
      credentials.encrypted_payload as EncryptedCredentialPayload,
    );

    return NextResponse.json({ credentials: payload }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return NextResponse.json({ error: "Erreur serveur lors de la consultation des identifiants." }, { status: 500 });
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { postId } = await context.params;
    const access = await authorizePost(postId);
    if ("response" in access) return access.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
    }

    if (!isCredentialPayload(body)) {
      return NextResponse.json({ error: "Les champs des identifiants sont incomplets ou invalides." }, { status: 400 });
    }

    const encryptedPayload = encryptCredentialPayload(body);
    // Enregistrement et journalisation dans une seule transaction PostgreSQL.
    const { error: saveError } = await access.supabase.rpc("save_post_credentials", {
      target_post: postId,
      payload: encryptedPayload,
    });

    if (saveError) {
      return NextResponse.json({ error: "Impossible d'enregistrer les identifiants." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur lors de l'enregistrement des identifiants." }, { status: 500 });
  }
}
