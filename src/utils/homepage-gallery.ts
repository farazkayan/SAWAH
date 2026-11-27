import { Product, Collection } from '../types';

export type StoryboardSceneId = 'print' | 'structure' | 'finish' | 'reveal';

export interface StoryboardSceneMeta {
  id: StoryboardSceneId;
  indexLabel: string;
  title: string;
  headline: string;
  description: string;
  range: [number, number];
}

export const STORYBOARD_SCENES: StoryboardSceneMeta[] = [
  {
    id: 'print',
    indexLabel: '01 / THE IMAGE',
    title: 'The Unframed Print',
    headline: 'Every great frame starts somewhere.',
    description:
      'A photograph left on a phone never catches the morning light. It begins here—printed on archival-grade glossy photo paper, ready for physical form.',
    range: [0, 0.25],
  },
  {
    id: 'structure',
    indexLabel: '02 / THE STRUCTURE',
    title: 'The Architectural Profile',
    headline: 'Built around the photograph.',
    description:
      'Precision-mitred 210 × 297 mm ISO A4 moulding in matte charcoal black or studio satin white converges around the print with balanced margins.',
    range: [0.25, 0.58],
  },
  {
    id: 'finish',
    indexLabel: '03 / THE FINISH',
    title: 'Shatterproof Acrylic Glazing',
    headline: 'Clarity without fragility.',
    description:
      'Crystal-clear 2mm shatterproof acrylic seals the artwork against dust and glare—lightweight for effortless hanging and safe delivery across Dhaka.',
    range: [0.58, 0.80],
  },
  {
    id: 'reveal',
    indexLabel: '04 / THE PLACE',
    title: 'Hung in Your Space',
    headline: 'Some moments deserve a place of their own.',
    description:
      'Complete with a pre-installed wall-hanging hook and protective backing board. Ready to hang the moment it arrives.',
    range: [0.80, 1.0],
  },
];

/**
 * Clamp a numeric value between min and max.
 */
export function clampProgress(value: number, min = 0, max = 1): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Resolve normalized 0..1 sub-progress within a [start, end] scroll interval.
 */
export function getSegmentProgress(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= end ? 1 : 0;
  return clampProgress((progress - start) / (end - start), 0, 1);
}

/**
 * Determine which storyboard scene (0..3) is active for a given normalized scroll progress (0..1).
 */
export function getActiveStoryboardIndex(progress: number): number {
  const p = clampProgress(progress, 0, 1);
  if (p < 0.25) return 0;
  if (p < 0.58) return 1;
  if (p < 0.80) return 2;
  return 3;
}

/**
 * Determine the active storyboard scene metadata for a given scroll progress.
 */
export function getActiveStoryboardScene(progress: number): StoryboardSceneMeta {
  return STORYBOARD_SCENES[getActiveStoryboardIndex(progress)];
}

export interface SelectedWorksPartition {
  statementWork: Product | null;
  accompanyingWorks: Product[];
  railWorks: Product[];
}

/**
 * Partition live catalogue products into an asymmetric exhibition statement work,
 * two accompanying works, and the full list for the horizontal picture rail.
 * Never fabricates missing items—returns only real products provided.
 */
export function partitionSelectedWorks(products: Product[]): SelectedWorksPartition {
  if (!Array.isArray(products) || products.length === 0) {
    return {
      statementWork: null,
      accompanyingWorks: [],
      railWorks: [],
    };
  }

  const featured = products.filter((p) => p.featured);
  const pool = featured.length > 0 ? featured : products;

  const statementWork = pool[0] ?? null;
  const accompanyingWorks = pool.slice(1, 3);

  return {
    statementWork,
    accompanyingWorks,
    railWorks: products,
  };
}

export interface CollectionsShowcasePartition {
  leadCollection: Collection | null;
  supportingCollections: Collection[];
}

/**
 * Partition live collections into an editorial lead feature and supporting suites.
 */
export function partitionCollectionsShowcase(collections: Collection[]): CollectionsShowcasePartition {
  if (!Array.isArray(collections) || collections.length === 0) {
    return {
      leadCollection: null,
      supportingCollections: [],
    };
  }

  return {
    leadCollection: collections[0] ?? null,
    supportingCollections: collections.slice(1),
  };
}
