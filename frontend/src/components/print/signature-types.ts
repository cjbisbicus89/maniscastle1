export type SignatureMode = 'manual' | 'electronic';
export type ElectronicSignatureStyle = 'draw' | 'typed';

export interface SignatureSlotData {
  label: string;
  mode: SignatureMode;
  signerName: string;
  signerRole: string;
  style: ElectronicSignatureStyle;
  drawnDataUrl?: string;
  signedAt?: string;
  verificationCode?: string;
}

export interface SavedSignatureProfile {
  signerName: string;
  signerRole: string;
  style: ElectronicSignatureStyle;
  drawnDataUrl?: string;
}

const PROFILE_STORAGE_KEY = 'maniscastle_electronic_signature_profile_v1';
const DOC_STORAGE_PREFIX = 'maniscastle_doc_signatures_v1_';

export function createDefaultSignatureSlots(
  labels: [string, string, string],
): [SignatureSlotData, SignatureSlotData, SignatureSlotData] {
  return [
    { label: labels[0], mode: 'manual', signerName: '', signerRole: '', style: 'draw' },
    { label: labels[1], mode: 'manual', signerName: '', signerRole: '', style: 'draw' },
    { label: labels[2], mode: 'manual', signerName: '', signerRole: '', style: 'draw' },
  ];
}

export function generateVerificationCode(
  documentCode: string,
  slotIndex: number,
  signerName: string,
  signedAt: string,
): string {
  const input = `${documentCode}|${slotIndex}|${signerName.trim().toUpperCase()}|${signedAt}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `MC-${hex.slice(0, 6)}`;
}

export function formatSignatureTimestamp(date = new Date()): string {
  return date.toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function loadSavedSignatureProfile(): SavedSignatureProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedSignatureProfile;
  } catch {
    return null;
  }
}

export function saveSignatureProfile(profile: SavedSignatureProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

export function loadDocumentSignatures(
  documentCode: string,
  labels: [string, string, string],
): [SignatureSlotData, SignatureSlotData, SignatureSlotData] {
  const defaults = createDefaultSignatureSlots(labels);
  if (typeof window === 'undefined' || !documentCode) return defaults;
  try {
    const raw = window.localStorage.getItem(`${DOC_STORAGE_PREFIX}${documentCode}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as SignatureSlotData[];
    if (!Array.isArray(parsed) || parsed.length !== 3) return defaults;
    return [
      { ...defaults[0], ...parsed[0], label: labels[0] },
      { ...defaults[1], ...parsed[1], label: labels[1] },
      { ...defaults[2], ...parsed[2], label: labels[2] },
    ];
  } catch {
    return defaults;
  }
}

export function saveDocumentSignatures(
  documentCode: string,
  slots: [SignatureSlotData, SignatureSlotData, SignatureSlotData],
): void {
  if (typeof window === 'undefined' || !documentCode) return;
  try {
    window.localStorage.setItem(`${DOC_STORAGE_PREFIX}${documentCode}`, JSON.stringify(slots));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}
