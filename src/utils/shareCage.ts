import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string';

export type BirdMorph = 'white' | 'sakura' | 'silver';
export type CagePropType = 'perch' | 'swing' | 'bath';

export interface CagePropConfig {
  id: string;
  type: CagePropType;
  enabled: boolean;
  position: [number, number, number];
}

export interface ShareableCageState {
  v: 1;
  birdName: string;
  morph: BirdMorph;
  props: CagePropConfig[];
}

const VALID_MORPHS = new Set<BirdMorph>(['white', 'sakura', 'silver']);
const VALID_PROP_TYPES = new Set<CagePropType>(['perch', 'swing', 'bath']);

export function encodeCageState(state: Omit<ShareableCageState, 'v'>): string {
  const payload: ShareableCageState = {
    v: 1,
    birdName: state.birdName.slice(0, 20),
    morph: state.morph,
    props: state.props,
  };
  return compressToEncodedURIComponent(JSON.stringify(payload));
}

export function decodeCageState(encoded: string): ShareableCageState | null {
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<ShareableCageState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.morph || !VALID_MORPHS.has(parsed.morph)) return null;

    const birdName =
      typeof parsed.birdName === 'string' && parsed.birdName.trim().length > 0
        ? parsed.birdName.trim().slice(0, 20)
        : '麻糬';

    const props: CagePropConfig[] = Array.isArray(parsed.props)
      ? parsed.props
          .filter(
            (p): p is CagePropConfig =>
              Boolean(p) &&
              typeof p.id === 'string' &&
              VALID_PROP_TYPES.has(p.type as CagePropType) &&
              typeof p.enabled === 'boolean' &&
              Array.isArray(p.position) &&
              p.position.length === 3 &&
              p.position.every((n) => typeof n === 'number' && Number.isFinite(n))
          )
          .slice(0, 12)
      : [];

    return {
      v: 1,
      birdName,
      morph: parsed.morph,
      props,
    };
  } catch {
    return null;
  }
}

export function readCageFromUrl(): ShareableCageState | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('cage');
    if (!encoded) return null;
    return decodeCageState(encoded);
  } catch {
    return null;
  }
}

export function buildShareUrl(state: Omit<ShareableCageState, 'v'>): string {
  const url = new URL(window.location.href);
  url.searchParams.set('cage', encodeCageState(state));
  return url.toString();
}
