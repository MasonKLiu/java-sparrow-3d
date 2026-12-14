import { create } from 'zustand';
import {
  readCageFromUrl,
  type BirdMorph,
  type CagePropConfig,
} from '../utils/shareCage';

export type BirdBehavior = 'Idle' | 'Hop' | 'Peck' | 'Mochi';
export type ModelMode = 'glb' | 'whitebox';
export type RenderQuality = 'balanced' | 'high';

export interface MilletSeed {
  id: string;
  position: [number, number, number];
}

interface PersistedState {
  birdName: string;
  morph: BirdMorph;
  intimacy: number;
  hunger: number;
  props: CagePropConfig[];
  quality: RenderQuality;
}

interface BirdStoreState extends PersistedState {
  behavior: BirdBehavior;
  isPetting: boolean;
  milletSeeds: MilletSeed[];
  modelMode: ModelMode;
  loadedFromShareUrl: boolean;

  setBirdName: (name: string) => void;
  setMorph: (morph: BirdMorph) => void;
  setBehavior: (behavior: BirdBehavior) => void;
  setIsPetting: (petting: boolean) => void;
  petBird: () => void;
  addMillet: (position: [number, number, number]) => void;
  consumeMillet: (id: string) => void;
  toggleProp: (id: string) => void;
  setModelMode: (mode: ModelMode) => void;
  setQuality: (quality: RenderQuality) => void;
}

const STORAGE_KEY = 'java-sparrow-3d:v1';

const DEFAULT_PROPS: CagePropConfig[] = [
  { id: 'perch-main', type: 'perch', enabled: true, position: [0, 0.36, -0.55] },
  { id: 'swing-top', type: 'swing', enabled: true, position: [-0.65, 0.85, -0.2] },
  { id: 'bath-bowl', type: 'bath', enabled: true, position: [0.68, 0.04, 0.25] },
];

const DEFAULT_PERSISTED: PersistedState = {
  birdName: '麻糬',
  morph: 'white',
  intimacy: 20,
  hunger: 75,
  props: DEFAULT_PROPS,
  quality: 'balanced',
};

function readLocalStorage(): Partial<PersistedState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function getInitialState(): PersistedState & { loadedFromShareUrl: boolean } {
  const fromUrl = readCageFromUrl();
  const fromStorage = readLocalStorage();

  const merged: PersistedState = {
    birdName:
      fromUrl?.birdName ??
      (typeof fromStorage?.birdName === 'string' && fromStorage.birdName.trim()
        ? fromStorage.birdName.trim().slice(0, 20)
        : DEFAULT_PERSISTED.birdName),
    morph: fromUrl?.morph ?? fromStorage?.morph ?? DEFAULT_PERSISTED.morph,
    intimacy:
      typeof fromStorage?.intimacy === 'number'
        ? Math.min(100, Math.max(0, fromStorage.intimacy))
        : DEFAULT_PERSISTED.intimacy,
    hunger:
      typeof fromStorage?.hunger === 'number'
        ? Math.min(100, Math.max(0, fromStorage.hunger))
        : DEFAULT_PERSISTED.hunger,
    props:
      fromUrl && fromUrl.props.length > 0
        ? fromUrl.props
        : Array.isArray(fromStorage?.props) && fromStorage.props.length > 0
          ? fromStorage.props
          : DEFAULT_PROPS,
    quality:
      fromStorage?.quality === 'high' || fromStorage?.quality === 'balanced'
        ? fromStorage.quality
        : DEFAULT_PERSISTED.quality,
  };

  return {
    ...merged,
    loadedFromShareUrl: Boolean(fromUrl),
  };
}

const initial = getInitialState();

export const useBirdStore = create<BirdStoreState>((set) => ({
  ...initial,
  behavior: 'Idle',
  isPetting: false,
  milletSeeds: [],
  modelMode: 'glb',

  setBirdName: (name) =>
    set({ birdName: name.trim().slice(0, 20) || DEFAULT_PERSISTED.birdName }),

  setMorph: (morph) => set({ morph }),

  setBehavior: (behavior) => set({ behavior }),

  setIsPetting: (isPetting) => set({ isPetting }),

  petBird: () =>
    set((state) => ({
      behavior: 'Mochi',
      isPetting: true,
      intimacy: Math.min(100, state.intimacy + 3),
    })),

  addMillet: (position) =>
    set((state) => {
      const next: MilletSeed = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        position,
      };
      const seeds = [...state.milletSeeds.slice(-19), next];
      return { milletSeeds: seeds };
    }),

  consumeMillet: (id) =>
    set((state) => ({
      milletSeeds: state.milletSeeds.filter((s) => s.id !== id),
      hunger: Math.min(100, state.hunger + 8),
      intimacy: Math.min(100, state.intimacy + 2),
    })),

  toggleProp: (id) =>
    set((state) => ({
      props: state.props.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    })),

  setModelMode: (modelMode) => set({ modelMode }),

  setQuality: (quality) => set({ quality }),
}));

// Single save point for localStorage persistence (Pre-flight Rule 5)
if (typeof window !== 'undefined') {
  useBirdStore.subscribe((state) => {
    const snapshot: PersistedState = {
      birdName: state.birdName,
      morph: state.morph,
      intimacy: state.intimacy,
      hunger: state.hunger,
      props: state.props,
      quality: state.quality,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota or private-browsing storage errors
    }
  });
}
