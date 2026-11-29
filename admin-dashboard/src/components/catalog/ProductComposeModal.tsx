import React, { useState, useEffect } from 'react';
import {
  FileCode2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  ClipboardPaste,
  Trash2,
  FileText,
  HelpCircle,
  Layers,
  ArrowRight,
  Maximize2,
  X,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Info,
} from 'lucide-react';
import { AdminCollection } from '../../lib/catalog';
import {
  validateComposeYaml,
  SUPPORTED_FORMAT_VERSION,
  EXAMPLE_YAML_SINGLE,
  EXAMPLE_YAML_MULTI,
  EXAMPLE_YAML_SPEC_FULL,
} from '../../lib/yaml-importer/validator';
import {
  ComposeValidationResult,
  StagedProduct,
  ValidationIssue,
} from '../../lib/yaml-importer/types';
import { showToast } from '../../lib/toast';

interface ProductComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (stagedProducts: StagedProduct[]) => void;
  availableCollections: AdminCollection[];
}

export const ProductComposeModal: React.FC<ProductComposeModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
  availableCollections,
}) => {
  const [yamlContent, setYamlContent] = useState<string>(EXAMPLE_YAML_MULTI);
  const [validationResult, setValidationResult] = useState<ComposeValidationResult | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'spec'>('editor');
  const [selectedProductIndex, setSelectedProductIndex] = useState<number>(0);
  const [expandedProductIndices, setExpandedProductIndices] = useState<Set<number>>(new Set([0]));
  const [hasValidated, setHasValidated] = useState<boolean>(false);

  // Auto-validate whenever modal is opened
  useEffect(() => {
    if (isOpen) {
      const res = validateComposeYaml(yamlContent, availableCollections);
      setValidationResult(res);
      setHasValidated(true);
    }
  }, [isOpen, availableCollections]);

  if (!isOpen) return null;

  const handleValidate = () => {
    const res = validateComposeYaml(yamlContent, availableCollections);
    setValidationResult(res);
    setHasValidated(true);

    if (res.isValid) {
      showToast(`Configuration validated: ${res.validProductsCount} product(s) ready`, 'success');
    } else if (res.validProductsCount > 0) {
      showToast(`Validated with issues: ${res.validProductsCount} valid, ${res.errorCount} error(s)`, 'info');
    } else {
      showToast(`Validation failed: ${res.errorCount} error(s) found`, 'error');
    }
  };

  const handlePasteClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setYamlContent(text);
          const res = validateComposeYaml(text, availableCollections);
          setValidationResult(res);
          setHasValidated(true);
          showToast('Pasted YAML configuration from clipboard', 'info');
          return;
        }
      }
    } catch (e) {
      // Clipboard permissions denied or unavailable
    }
    showToast('Clipboard access unavailable. Please paste directly into the editor.', 'info');
  };

  const handleLoadExample = (example: string, label: string) => {
    setYamlContent(example);
    const res = validateComposeYaml(example, availableCollections);
    setValidationResult(res);
    setHasValidated(true);
    setSelectedProductIndex(0);
    setExpandedProductIndices(new Set([0]));
    showToast(`Loaded ${label}`, 'info');
  };

  const handleClear = () => {
    setYamlContent('');
    setValidationResult(null);
    setHasValidated(false);
  };

  const toggleExpandProduct = (index: number) => {
    setExpandedProductIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const handleProceedImport = () => {
    const currentResult =
      !validationResult || !hasValidated
        ? validateComposeYaml(yamlContent, availableCollections)
        : validationResult;

    if (!validationResult || !hasValidated) {
      setValidationResult(currentResult);
      setHasValidated(true);
    }

    const validProducts = currentResult.products.filter((p) => p.isValid);
    if (validProducts.length === 0) {
      showToast('No valid products to import. Please correct YAML errors.', 'error');
      return;
    }

    onConfirmImport(validProducts);
    onClose();
  };

  const lineCount = yamlContent.split('\n').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md overflow-hidden animate-in fade-in duration-200">
      <div className="bg-sawah-bg border border-sawah-border rounded-xl shadow-2xl w-full max-w-6xl h-[92vh] max-h-[850px] flex flex-col overflow-hidden">
        {/* Top Header Bar */}
        <div className="bg-sawah-sidebar/90 border-b border-sawah-border px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sawah-card border border-sawah-border flex items-center justify-center text-sawah-cream">
              <FileCode2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-serif font-medium text-sawah-cream tracking-tight">
                  Product Compose Importer
                </h2>
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-sawah-card border border-sawah-border text-emerald-300">
                  {SUPPORTED_FORMAT_VERSION}
                </span>
              </div>
              <p className="text-[11px] text-sawah-muted">
                Paste structured YAML to validate and stage multiple catalog products.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'editor' ? 'spec' : 'editor')}
              className={`text-xs px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors border ${
                activeTab === 'spec'
                  ? 'bg-sawah-cream text-sawah-bg font-medium border-sawah-cream'
                  : 'bg-sawah-card border-sawah-border text-sawah-cream hover:bg-sawah-sidebar'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{activeTab === 'spec' ? 'Back to Editor' : 'YAML Spec & Docs'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        {activeTab === 'editor' && (
          <div className="bg-sawah-sidebar/50 border-b border-sawah-border px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="btn-secondary py-1.5 px-3 flex items-center gap-1.5"
                title="Paste from system clipboard"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste YAML</span>
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="btn-secondary py-1.5 px-2.5 text-sawah-muted hover:text-red-400"
                title="Clear editor"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              <div className="h-4 w-px bg-sawah-border mx-1" />

              {/* Sample Templates */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-sawah-muted mr-1 font-mono">Presets:</span>
                <button
                  type="button"
                  onClick={() => handleLoadExample(EXAMPLE_YAML_MULTI, 'Diptych Pair Preset')}
                  className="px-2.5 py-1 rounded bg-sawah-card/80 hover:bg-sawah-card border border-sawah-border text-sawah-cream text-[11px] font-mono transition-colors"
                >
                  Diptych Pair
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadExample(EXAMPLE_YAML_SINGLE, 'Single Frame Preset')}
                  className="px-2.5 py-1 rounded bg-sawah-card/80 hover:bg-sawah-card border border-sawah-border text-sawah-cream text-[11px] font-mono transition-colors"
                >
                  Single Frame
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadExample(EXAMPLE_YAML_SPEC_FULL, 'Exhibition Preset')}
                  className="px-2.5 py-1 rounded bg-sawah-card/80 hover:bg-sawah-card border border-sawah-border text-sawah-cream text-[11px] font-mono transition-colors"
                >
                  Full Exhibition
                </button>
              </div>
            </div>

            {/* Validate Button */}
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] text-sawah-muted">
                {lineCount} lines · {yamlContent.length} chars
              </span>
              <button
                type="button"
                onClick={handleValidate}
                className="btn-secondary py-1.5 px-3.5 flex items-center gap-1.5 bg-sawah-card border-sawah-border hover:border-sawah-cream font-medium"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Validate</span>
              </button>
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {activeTab === 'spec' ? (
            /* Spec & Docs Tab */
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-sawah-cream/90 font-sans">
              <div className="card space-y-3">
                <h3 className="text-base font-serif font-medium text-sawah-cream">
                  SAWAH Product Compose Specification (`format: sawah-products/v1`)
                </h3>
                <p className="text-xs text-sawah-muted leading-relaxed">
                  The SAWAH Compose format is designed to allow rapid bulk staging of picture frames into the
                  store catalogue. Each product definition maps directly to SAWAH&apos;s physical frame data model.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="card space-y-3">
                  <h4 className="text-xs font-mono font-semibold text-emerald-400 uppercase tracking-wider">
                    Core Schema Attributes
                  </h4>
                  <ul className="text-xs space-y-2 font-mono divide-y divide-sawah-border/50">
                    <li className="pt-2">
                      <strong className="text-sawah-cream">name</strong>: string (Required)
                      <span className="block text-[11px] text-sawah-muted font-sans">e.g. &quot;A4 Black Frame · Portrait&quot;</span>
                    </li>
                    <li className="pt-2">
                      <strong className="text-sawah-cream">price</strong> / <strong className="text-sawah-cream">base_price</strong>: number
                      <span className="block text-[11px] text-sawah-muted font-sans">Positive integer in BDT (৳). Defaults to 499.</span>
                    </li>
                    <li className="pt-2">
                      <strong className="text-sawah-cream">colour</strong> / <strong className="text-sawah-cream">finish</strong>: enum
                      <span className="block text-[11px] text-sawah-muted font-sans">Allowed: &quot;Black&quot; (Matte Charcoal) or &quot;White&quot; (Studio White).</span>
                    </li>
                    <li className="pt-2">
                      <strong className="text-sawah-cream">orientation</strong>: enum
                      <span className="block text-[11px] text-sawah-muted font-sans">Allowed: &quot;portrait&quot; or &quot;landscape&quot;.</span>
                    </li>
                    <li className="pt-2">
                      <strong className="text-sawah-cream">dimensions</strong>: string or object
                      <span className="block text-[11px] text-sawah-muted font-sans">&quot;210 × 297 mm&quot; or &#123; width: 210, height: 297, unit: &quot;mm&quot; &#125;.</span>
                    </li>
                    <li className="pt-2">
                      <strong className="text-sawah-cream">collection</strong>: string
                      <span className="block text-[11px] text-sawah-muted font-sans">Existing collection title or slug (e.g. &quot;The Black Collection&quot;).</span>
                    </li>
                  </ul>
                </div>

                <div className="card space-y-3">
                  <h4 className="text-xs font-mono font-semibold text-amber-400 uppercase tracking-wider">
                    Hardware & Exclusion Rules
                  </h4>
                  <div className="text-xs space-y-2 text-sawah-muted">
                    <p className="leading-relaxed">
                      <strong className="text-sawah-cream">Single-Colour Integrity:</strong> SAWAH picture frames
                      maintain single-finish integrity. Importing a White product will not expose Black as an
                      unconfigured variant.
                    </p>
                    <p className="leading-relaxed">
                      <strong className="text-sawah-cream">Deliberate Image Exclusion:</strong> In compliance with
                      security and Backblaze B2 policies, image files or base64 blobs are strictly excluded from
                      YAML. Once staged, photographs are uploaded through the product editor&apos;s WebP pipeline.
                    </p>
                    <p className="leading-relaxed">
                      <strong className="text-sawah-cream">Staged Workflow:</strong> Products are staged into the
                      creation interface for manual verification and image attachment before saving to the database.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Split Screen Editor & Preview */
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Left Column: Monospaced YAML Editor (6 cols) */}
              <div className="lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-sawah-border overflow-hidden bg-black/40">
                <div className="bg-sawah-sidebar/40 px-4 py-2 border-b border-sawah-border flex items-center justify-between text-xs">
                  <span className="font-mono text-sawah-muted uppercase text-[10px] tracking-wider">
                    YAML Compose Input
                  </span>
                  <span className="text-[10px] text-sawah-muted font-mono">
                    Monospace text
                  </span>
                </div>

                <div className="flex-1 relative overflow-hidden flex">
                  <textarea
                    value={yamlContent}
                    onChange={(e) => {
                      setYamlContent(e.target.value);
                      setHasValidated(false);
                    }}
                    placeholder={`format: sawah-products/v1\n\nproducts:\n  - name: "Classic White Frame"\n    price: 499\n    colour: "White"\n    dimensions: "210 × 297 mm"`}
                    spellCheck={false}
                    className="w-full h-full p-4 font-mono text-xs text-sawah-cream/90 bg-transparent resize-none focus:outline-none selection:bg-emerald-800/40 leading-relaxed overflow-y-auto no-scrollbar"
                  />
                </div>
              </div>

              {/* Right Column: Validation & Products Preview (6 cols) */}
              <div className="lg:col-span-6 flex flex-col overflow-hidden bg-sawah-sidebar/20">
                <div className="bg-sawah-sidebar/40 px-4 py-2 border-b border-sawah-border flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sawah-muted uppercase text-[10px] tracking-wider">
                      Validation Preview
                    </span>
                    {validationResult && (
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                          validationResult.isValid
                            ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-300'
                            : validationResult.validProductsCount > 0
                            ? 'bg-amber-950/70 border border-amber-800 text-amber-300'
                            : 'bg-red-950/70 border border-red-800 text-red-300'
                        }`}
                      >
                        {validationResult.validProductsCount} of {validationResult.totalProducts} Valid
                      </span>
                    )}
                  </div>

                  {validationResult && (
                    <div className="flex items-center gap-2 text-[10px] font-mono">
                      {validationResult.errorCount > 0 && (
                        <span className="text-red-400 flex items-center gap-1">
                          <XCircle className="w-3 h-3" />
                          {validationResult.errorCount} error(s)
                        </span>
                      )}
                      {validationResult.warningCount > 0 && (
                        <span className="text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {validationResult.warningCount} warning(s)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Preview Content Area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* General / Root issues */}
                  {validationResult?.generalIssues && validationResult.generalIssues.length > 0 && (
                    <div className="space-y-2">
                      {validationResult.generalIssues.map((issue, i) => (
                        <div
                          key={i}
                          className={`p-3 rounded-md text-xs font-mono flex items-start gap-2.5 ${
                            issue.severity === 'error'
                              ? 'bg-red-950/50 border border-red-800/80 text-red-300'
                              : 'bg-amber-950/50 border border-amber-800/80 text-amber-300'
                          }`}
                        >
                          {issue.severity === 'error' ? (
                            <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <span className="font-semibold block">{issue.path}</span>
                            <span className="opacity-90">{issue.message}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Empty state */}
                  {(!validationResult || validationResult.products.length === 0) && (
                    <div className="py-16 text-center text-sawah-muted">
                      <FileCode2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">No products parsed yet.</p>
                      <p className="text-[11px] text-sawah-muted/70 mt-1">
                        Paste YAML or choose a preset and click Validate.
                      </p>
                    </div>
                  )}

                  {/* List of Parsed Products */}
                  {validationResult && validationResult.products.length > 0 && (
                    <div className="space-y-3">
                      {validationResult.products.map((product, idx) => {
                        const isExpanded = expandedProductIndices.has(idx);

                        return (
                          <div
                            key={product.id}
                            className={`border rounded-lg transition-all overflow-hidden ${
                              product.isValid
                                ? 'bg-sawah-card/90 border-sawah-border hover:border-sawah-muted'
                                : 'bg-red-950/20 border-red-800/60'
                            }`}
                          >
                            {/* Product Accordion Header */}
                            <div
                              onClick={() => toggleExpandProduct(idx)}
                              className="p-3.5 flex items-center justify-between cursor-pointer select-none"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {product.isValid ? (
                                  <div className="w-5 h-5 rounded-full bg-emerald-950 flex items-center justify-center border border-emerald-700/80 text-emerald-400 shrink-0">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </div>
                                ) : (
                                  <div className="w-5 h-5 rounded-full bg-red-950 flex items-center justify-center border border-red-700/80 text-red-400 shrink-0">
                                    <XCircle className="w-3.5 h-3.5" />
                                  </div>
                                )}

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-serif text-sm font-medium text-sawah-cream truncate">
                                      {product.name}
                                    </span>
                                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sawah-sidebar border border-sawah-border text-sawah-muted">
                                      #{idx + 1}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-sawah-muted font-mono truncate">
                                    <span>৳{product.base_price.toLocaleString()}</span>
                                    <span>·</span>
                                    <span className="capitalize">{product.finish}</span>
                                    <span>·</span>
                                    <span>{product.dimensions}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {product.hasWarnings && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-800 text-amber-300">
                                    Warnings
                                  </span>
                                )}
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-sawah-muted" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-sawah-muted" />
                                )}
                              </div>
                            </div>

                            {/* Product Issues List (if any) */}
                            {product.issues.length > 0 && (
                              <div className="px-3.5 pb-3 space-y-1.5">
                                {product.issues.map((issue, iIdx) => (
                                  <div
                                    key={iIdx}
                                    className={`p-2 rounded text-[11px] font-mono flex items-start gap-2 ${
                                      issue.severity === 'error'
                                        ? 'bg-red-950/60 border border-red-800/80 text-red-300'
                                        : 'bg-amber-950/60 border border-amber-800/80 text-amber-300'
                                    }`}
                                  >
                                    <span className="font-semibold shrink-0">
                                      {issue.path}:
                                    </span>
                                    <span>{issue.message}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Expanded Details Preview */}
                            {isExpanded && (
                              <div className="px-3.5 py-3 border-t border-sawah-border/50 bg-sawah-sidebar/40 text-xs space-y-2">
                                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                                  <div>
                                    <span className="text-sawah-muted block">URL Slug:</span>
                                    <span className="text-sawah-cream">/products/{product.slug}</span>
                                  </div>
                                  <div>
                                    <span className="text-sawah-muted block">Orientation:</span>
                                    <span className="text-sawah-cream capitalize">{product.orientation}</span>
                                  </div>
                                  <div>
                                    <span className="text-sawah-muted block">Profile:</span>
                                    <span className="text-sawah-cream">
                                      {product.profile_depth} × {product.profile_width}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-sawah-muted block">Glazing:</span>
                                    <span className="text-sawah-cream truncate block">{product.glazing}</span>
                                  </div>
                                </div>

                                {product.collection_names.length > 0 && (
                                  <div className="pt-1">
                                    <span className="text-[11px] text-sawah-muted block font-mono">
                                      Collections:
                                    </span>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {product.collection_names.map((colName, cIdx) => (
                                        <span
                                          key={cIdx}
                                          className="px-2 py-0.5 rounded bg-sawah-sidebar text-[10px] text-sawah-cream border border-sawah-border font-mono"
                                        >
                                          {colName}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {product.tags.length > 0 && (
                                  <div className="pt-1">
                                    <span className="text-[11px] text-sawah-muted block font-mono">
                                      Tags:
                                    </span>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {product.tags.map((tag, tIdx) => (
                                        <span
                                          key={tIdx}
                                          className="px-1.5 py-0.5 rounded bg-black/30 text-[10px] text-sawah-muted font-mono"
                                        >
                                          #{tag}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {product.description && (
                                  <div className="pt-1">
                                    <span className="text-[11px] text-sawah-muted block font-mono">
                                      Description:
                                    </span>
                                    <p className="text-[11px] text-sawah-cream/80 line-clamp-2 mt-0.5 font-sans">
                                      {product.description}
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="bg-sawah-sidebar/90 border-t border-sawah-border px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-sawah-muted">
            <Info className="w-4 h-4 text-sawah-warning shrink-0" />
            <span>
              Products are staged into the creation workflow. You can attach high-resolution WebP
              photographs manually before publishing.
            </span>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleProceedImport}
              disabled={
                !yamlContent.trim() ||
                (hasValidated && (!validationResult || validationResult.validProductsCount === 0))
              }
              className="btn-primary text-xs py-2 px-5 flex items-center gap-2 shadow-lg disabled:opacity-40"
            >
              <Layers className="w-4 h-4" />
              <span>
                {!hasValidated
                  ? 'Validate & Stage Products'
                  : validationResult?.validProductsCount === 1
                    ? 'Populate Product Creation'
                    : `Stage ${validationResult?.validProductsCount || 0} Products into Queue`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
