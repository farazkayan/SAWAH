import { AdminProduct, AdminCollection, CatalogStatus, FrameFinish, FrameOrientation } from '../catalog';

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  severity: ValidationSeverity;
  path: string; // e.g. "products[0].price" or "format"
  message: string;
  suggestion?: string;
}

export interface ParsedProductDimension {
  raw: string | { width?: number; height?: number; unit?: string };
  formatted: string;
  width?: number;
  height?: number;
  unit?: string;
  inferredOrientation?: FrameOrientation;
}

export interface StagedProduct {
  id: string; // temporary client UUID
  rawYamlIndex: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  base_price: number;
  currency: string;
  status: CatalogStatus;
  finish: FrameFinish;
  orientation: FrameOrientation;
  dimensions: string;
  profile_depth: string;
  profile_width: string;
  glazing: string;
  weight_estimate: string;
  featured: boolean;
  sort_order: number;
  category: string;
  tags: string[];
  materials: string[];
  collection_ids: string[];
  collection_names: string[];
  attributes: Record<string, any>;
  issues: ValidationIssue[];
  isValid: boolean;
  hasWarnings: boolean;
}

export interface ComposeValidationResult {
  isValid: boolean;
  formatVersion: string;
  totalProducts: number;
  validProductsCount: number;
  errorCount: number;
  warningCount: number;
  generalIssues: ValidationIssue[];
  products: StagedProduct[];
  rawYaml: string;
}
