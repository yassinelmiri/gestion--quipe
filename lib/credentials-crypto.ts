import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm" as const;
const IV_LENGTH = 12;
const KEY_LENGTH = 32;
const AAD = Buffer.from("gestion-equipe:post-credentials:v1", "utf8");

export type CredentialPayload = {
  threeCx: { login: string; password: string };
  anyDesk: { address: string; password: string };
  vox: { login: string; password: string };
  eybem: { sip: string };
  crm: { login: string; password: string };
};

export type EncryptedCredentialPayload = {
  version: 1;
  algorithm: typeof ALGORITHM;
  iv: string;
  tag: string;
  ciphertext: string;
};

export function isCredentialPayload(value: unknown): value is CredentialPayload {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  const isText = (value: unknown) => typeof value === "string";

  const threeCx = item.threeCx as Record<string, unknown> | undefined;
  const anyDesk = item.anyDesk as Record<string, unknown> | undefined;
  const vox = item.vox as Record<string, unknown> | undefined;
  const eybem = item.eybem as Record<string, unknown> | undefined;
  const crm = item.crm as Record<string, unknown> | undefined;

  return Boolean(
    threeCx && isText(threeCx.login) && isText(threeCx.password) &&
    anyDesk && isText(anyDesk.address) && isText(anyDesk.password) &&
    vox && isText(vox.login) && isText(vox.password) &&
    eybem && isText(eybem.sip) &&
    crm && isText(crm.login) && isText(crm.password)
  );
}

function getEncryptionKey(): Buffer {
  const rawKey = process.env.CREDENTIALS_ENCRYPTION_KEY?.trim();

  if (!rawKey || !/^[\da-fA-F]{64}$/.test(rawKey)) {
    throw new Error(
      "CREDENTIALS_ENCRYPTION_KEY doit contenir exactement 64 caractères hexadécimaux (32 octets).",
    );
  }

  const key = Buffer.from(rawKey, "hex");
  if (key.length !== KEY_LENGTH) {
    throw new Error("Clé de chiffrement invalide.");
  }

  return key;
}

/**
 * Chiffre les identifiants avant leur enregistrement en base.
 * Cette fonction est réservée au runtime serveur.
 */
export function encryptCredentialPayload(
  payload: CredentialPayload,
): EncryptedCredentialPayload {
  if (!isCredentialPayload(payload)) {
    throw new Error("Format des identifiants professionnels invalide.");
  }

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  cipher.setAAD(AAD);

  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([
    cipher.update(plaintext),
    cipher.final(),
  ]);

  return {
    version: 1,
    algorithm: ALGORITHM,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

/**
 * Déchiffre les identifiants uniquement après contrôle des permissions
 * par l'appelant côté serveur. Ne jamais appeler depuis un composant client.
 */
export function decryptCredentialPayload(
  encrypted: EncryptedCredentialPayload,
): CredentialPayload {
  if (
    encrypted.version !== 1 ||
    encrypted.algorithm !== ALGORITHM ||
    !encrypted.iv ||
    !encrypted.tag ||
    !encrypted.ciphertext
  ) {
    throw new Error("Format des identifiants chiffrés non reconnu.");
  }

  const iv = Buffer.from(encrypted.iv, "base64");
  const tag = Buffer.from(encrypted.tag, "base64");
  const ciphertext = Buffer.from(encrypted.ciphertext, "base64");

  if (iv.length !== IV_LENGTH || tag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Données chiffrées invalides.");
  }

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), iv);
  decipher.setAAD(AAD);
  decipher.setAuthTag(tag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  const parsed: unknown = JSON.parse(plaintext.toString("utf8"));
  if (!isCredentialPayload(parsed)) {
    throw new Error("Contenu des identifiants déchiffrés invalide.");
  }

  return parsed;
}
