export type AppRole = "admin" | "manager" | "member";

export type CredentialScope = {
  role: AppRole;
  userCenterId: string | null;
  credentialCenterId: string;
};

/**
 * L'Admin peut consulter les identifiants de tous les centres.
 * Le Manager peut consulter les identifiants de son centre uniquement.
 * Les autres rôles n'ont pas accès aux secrets professionnels.
 *
 * À utiliser exclusivement côté serveur, avant tout déchiffrement.
 */
export function canViewProfessionalCredentials({
  role,
  userCenterId,
  credentialCenterId,
}: CredentialScope): boolean {
  if (role === "admin") return true;

  if (role === "manager") {
    return Boolean(userCenterId && userCenterId === credentialCenterId);
  }

  return false;
}
