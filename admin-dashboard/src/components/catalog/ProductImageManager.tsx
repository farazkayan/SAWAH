import React, { useState, useRef, useEffect } from 'react';
import {
  AdminProductImage,
  uploadMediaAsset,
  setPrimaryImage,
  reorderImages,
  deleteProductImage,
  getMediaUrl,
} from '../../lib/catalog';
import {
  detectFileSignature,
  isAllowedArtworkFile,
  inspectPdfDocument,
  renderPdfPageToWebp,
  convertImageToWebp,
  ConvertedWebpItem,
  SupportedArtworkFormat,
} from '../../lib/media-converter';
import { showToast } from '../../lib/toast';
import {
  Upload,
  Star,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

interface ProductImageManagerProps {
  productId?: string;
  images: AdminProductImage[];
  onImagesChange: (images: AdminProductImage[]) => void;
  onRequestSaveProduct?: () => Promise<string | null>;
}

interface PendingPdfDocument {
  id: string;
  file: File;
  numPages: number;
  selectedPages: number[];
  converting: boolean;
  firstPagePreviewUrl?: string;
}

export const ProductImageManager: React.FC<ProductImageManagerProps> = ({
  productId,
  images,
  onImagesChange,
  onRequestSaveProduct,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [processingStage, setProcessingStage] = useState<string | null>(null);
  const [stagedWebpItems, setStagedWebpItems] = useState<ConvertedWebpItem[]>([]);
  const [pendingPdfs, setPendingPdfs] = useState<PendingPdfDocument[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [confirmDeleteImageId, setConfirmDeleteImageId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const stagedRef = useRef<ConvertedWebpItem[]>([]);
  const pendingPdfsRef = useRef<PendingPdfDocument[]>([]);

  useEffect(() => {
    stagedRef.current = stagedWebpItems;
  }, [stagedWebpItems]);

  useEffect(() => {
    pendingPdfsRef.current = pendingPdfs;
  }, [pendingPdfs]);

  // Revoke all remaining object URLs on unmount to prevent browser memory leaks
  useEffect(() => {
    return () => {
      stagedRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      pendingPdfsRef.current.forEach((p) => {
        if (p.firstPagePreviewUrl) URL.revokeObjectURL(p.firstPagePreviewUrl);
      });
    };
  }, []);

  /**
   * Main File Handler: Intercepts selected files, detects signatures,
   * routes to PDF page selection or direct image-to-WebP conversion.
   */
  const handleSelectedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setProcessingStage('Validating file formats and signatures...');

    const newStaged: ConvertedWebpItem[] = [];
    const newPendingPdfs: PendingPdfDocument[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setProcessingStage(`Inspecting (${i + 1}/${files.length}): ${file.name}`);

      // 1. Initial format verification at file-selection and drag-and-drop entry points
      if (!isAllowedArtworkFile(file)) {
        showToast(
          `Unsupported file format: "${file.name}". Please provide a PDF (.pdf) or JPEG/PNG/WebP image.`,
          'error'
        );
        continue;
      }

      try {
        // 2. Strict Magic-Byte Security Validation (%PDF for PDFs, 0xFF 0xD8 0xFF for JPEG, etc.)
        const format: SupportedArtworkFormat | 'unsupported' = await detectFileSignature(file);

        if (format === 'unsupported') {
          showToast(
            `Unsupported file format or corrupted binary: "${file.name}". Only valid PDF, JPEG, PNG, and WebP files are accepted.`,
            'error'
          );
          continue;
        }

        if (format === 'pdf') {
          setProcessingStage(`Reading PDF document: ${file.name}...`);
          const info = await inspectPdfDocument(file);

          if (info.numPages <= 0) {
            showToast(`PDF document "${file.name}" has 0 pages or is corrupted.`, 'error');
            continue;
          }

          // Always display the PDF page-count tray and allow page selection and conversion
          let previewUrl: string | undefined;
          try {
            const p1 = await renderPdfPageToWebp(file, 1, { quality: 0.75, targetDpi: 150 });
            previewUrl = p1.previewUrl;
          } catch (prevErr) {
            console.warn(`Could not render first page preview for ${file.name}:`, prevErr);
          }

          newPendingPdfs.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            file,
            numPages: info.numPages,
            selectedPages: [1], // Default select page 1
            converting: false,
            firstPagePreviewUrl: previewUrl,
          });
        } else {
          // Conventional Image: Convert directly to WebP
          setProcessingStage(`Optimizing image to WebP: ${file.name}...`);
          const converted = await convertImageToWebp(file, { quality: 0.92 });

          newStaged.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            originalFile: file,
            originalFormat: format,
            sourceType: 'image',
            webpFile: converted.webpFile,
            previewUrl: converted.previewUrl,
            width: converted.width,
            height: converted.height,
            fileSizeBytes: converted.fileSizeBytes,
            status: 'ready',
          });
        }
      } catch (err: any) {
        console.error('File conversion error:', err);
        showToast(`Failed to process "${file.name}": ${err.message}`, 'error');
      }
    }

    setProcessingStage(null);

    if (newStaged.length > 0) {
      setStagedWebpItems((prev) => [...prev, ...newStaged]);
      showToast(
        `Converted ${newStaged.length} artwork(s) to optimized WebP. Ready for upload.`,
        'success'
      );
    }

    if (newPendingPdfs.length > 0) {
      setPendingPdfs((prev) => [...prev, ...newPendingPdfs]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  /**
   * PDF Multi-Page Selection: Toggle a page for import.
   */
  const handleTogglePdfPage = (pdfId: string, pageNum: number) => {
    setPendingPdfs((prev) =>
      prev.map((pdf) => {
        if (pdf.id !== pdfId) return pdf;
        const exists = pdf.selectedPages.includes(pageNum);
        const updated = exists
          ? pdf.selectedPages.filter((p) => p !== pageNum)
          : [...pdf.selectedPages, pageNum].sort((a, b) => a - b);
        return { ...pdf, selectedPages: updated };
      })
    );
  };

  /**
   * PDF Multi-Page Selection: Select All or First Page.
   */
  const handleSelectAllPdfPages = (pdfId: string, selectAll: boolean) => {
    setPendingPdfs((prev) =>
      prev.map((pdf) => {
        if (pdf.id !== pdfId) return pdf;
        return {
          ...pdf,
          selectedPages: selectAll
            ? Array.from({ length: pdf.numPages }, (_, i) => i + 1)
            : [1],
        };
      })
    );
  };

  /**
   * Convert Selected PDF Pages into Staged WebP Items.
   */
  const handleConvertPdfPages = async (pdfDoc: PendingPdfDocument) => {
    if (pdfDoc.selectedPages.length === 0) {
      showToast('Please select at least one page to import from this PDF.', 'info');
      return;
    }

    setPendingPdfs((prev) =>
      prev.map((p) => (p.id === pdfDoc.id ? { ...p, converting: true } : p))
    );

    const convertedList: ConvertedWebpItem[] = [];

    for (let i = 0; i < pdfDoc.selectedPages.length; i++) {
      const pageNum = pdfDoc.selectedPages[i];
      setProcessingStage(
        `Rendering ${pdfDoc.file.name} (page ${pageNum} of ${pdfDoc.numPages}) to WebP...`
      );

      try {
        const converted = await renderPdfPageToWebp(pdfDoc.file, pageNum, {
          quality: 0.92,
          targetDpi: 300,
        });

        convertedList.push({
          id: `${pdfDoc.file.name}-p${pageNum}-${Date.now()}-${Math.random()}`,
          originalFile: pdfDoc.file,
          originalFormat: 'pdf',
          sourceType: 'pdf-page',
          pageNumber: pageNum,
          totalPages: pdfDoc.numPages,
          webpFile: converted.webpFile,
          previewUrl: converted.previewUrl,
          width: converted.width,
          height: converted.height,
          fileSizeBytes: converted.fileSizeBytes,
          status: 'ready',
        });
      } catch (err: any) {
        showToast(
          `Failed rendering page ${pageNum} of ${pdfDoc.file.name}: ${err.message}`,
          'error'
        );
      }
    }

    setProcessingStage(null);

    // Remove from pending PDFs and revoke temporary preview URL
    if (pdfDoc.firstPagePreviewUrl) {
      URL.revokeObjectURL(pdfDoc.firstPagePreviewUrl);
    }
    setPendingPdfs((prev) => prev.filter((p) => p.id !== pdfDoc.id));
    if (convertedList.length > 0) {
      setStagedWebpItems((prev) => [...prev, ...convertedList]);
      showToast(
        `Imported ${convertedList.length} page(s) from PDF as WebP images. Ready for upload.`,
        'success'
      );
    }
  };

  /**
   * Remove a staged WebP item before uploading.
   */
  const handleRemoveStagedItem = (id: string) => {
    setStagedWebpItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  /**
   * Final Upload to Backblaze B2 (with local preview resilience):
   * Only converted WebP files are uploaded. Original PDFs or images never reach B2.
   */
  const handleConfirmUpload = async () => {
    if (stagedWebpItems.length === 0) {
      showToast('No converted artwork files ready for upload.', 'info');
      return;
    }

    let targetProductId = productId;

    // If product is not yet created, trigger auto-creation if callback is available
    if (!targetProductId) {
      if (onRequestSaveProduct) {
        setUploadProgress('Saving product details before uploading artwork...');
        targetProductId = (await onRequestSaveProduct()) || undefined;
      }

      if (!targetProductId) {
        showToast(
          'Please enter a Product Title and save the product first to enable artwork upload.',
          'error'
        );
        setUploadProgress(null);
        return;
      }
    }

    setUploading(true);
    let successCount = 0;
    let fallbackCount = 0;
    let lastError: string | null = null;
    const newlyUploadedImages: AdminProductImage[] = [];

    // Filter items to upload (only 'ready' or 'error' items)
    const itemsToUpload = stagedWebpItems.filter(
      (item) => item.status === 'ready' || item.status === 'error'
    );

    for (let i = 0; i < itemsToUpload.length; i++) {
      const item = itemsToUpload[i];
      setUploadProgress(
        `Uploading (${i + 1}/${itemsToUpload.length}): ${item.webpFile.name} (image/webp)...`
      );

      // Mark as uploading in UI
      setStagedWebpItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: 'uploading' } : it))
      );

      try {
        // Enforce WebP binary upload
        const result = await uploadMediaAsset(
          item.webpFile,
          'product',
          targetProductId,
          item.webpFile.name.replace(/\.webp$/i, '')
        );

        if (result.image) {
          successCount++;
          if ((result as any).isFallback) {
            fallbackCount++;
          }
          newlyUploadedImages.push(result.image);
          setStagedWebpItems((prev) =>
            prev.map((it) => (it.id === item.id ? { ...it, status: 'success' } : it))
          );
        }
      } catch (err: any) {
        console.error('Upload failed:', err);
        lastError = err.message || 'Upload failed';
        setStagedWebpItems((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, status: 'error', errorMessage: lastError || 'Upload failed' }
              : it
          )
        );
      }
    }

    setUploading(false);
    setUploadProgress(null);

    if (newlyUploadedImages.length > 0) {
      // Append new images and sync
      const updatedList = [...images, ...newlyUploadedImages];
      onImagesChange(updatedList);

      // Remove successful items from staging and revoke temporary ObjectURLs
      setStagedWebpItems((prev) => {
        prev.forEach((it) => {
          if (it.status === 'success' && it.previewUrl) {
            URL.revokeObjectURL(it.previewUrl);
          }
        });
        return prev.filter((it) => it.status !== 'success');
      });

      if (fallbackCount > 0) {
        showToast(
          `Added ${successCount} WebP artwork(s) to product gallery (Local preview mode).`,
          'info'
        );
      } else {
        showToast(
          `Successfully uploaded ${successCount} WebP artwork(s) to Backblaze B2.`,
          'success'
        );
      }
    } else if (lastError) {
      showToast(`Upload failed: ${lastError}`, 'error');
    }
  };

  // Gallery ordering & cover designation handlers
  const handleSetPrimary = async (imageId: string) => {
    if (!productId) return;
    const previousImages = images;
    try {
      const targetIndex = images.findIndex((img) => img.id === imageId);
      if (targetIndex === -1) return;

      const newOrder = [...images];
      const [chosen] = newOrder.splice(targetIndex, 1);
      newOrder.unshift(chosen);

      const finalSequence = newOrder.map((img, idx) => ({
        ...img,
        display_order: idx,
        is_primary: idx === 0,
      }));

      onImagesChange(finalSequence);

      await reorderImages(productId, finalSequence.map((img) => img.id));
      await setPrimaryImage(productId, imageId);

      showToast('Cover image updated and moved to first position', 'success');
    } catch (err: any) {
      onImagesChange(previousImages);
      showToast(`Failed to set cover image: ${err.message}`, 'error');
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    if (!productId) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    const previousImages = images;
    const newOrder = [...images];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);

    const finalSequence = newOrder.map((img, idx) => ({
      ...img,
      display_order: idx,
      is_primary: idx === 0,
    }));
    onImagesChange(finalSequence);

    try {
      await reorderImages(productId, finalSequence.map((img) => img.id));
      if (finalSequence[0]?.id !== previousImages[0]?.id) {
        await setPrimaryImage(productId, finalSequence[0].id);
      }
    } catch (err: any) {
      onImagesChange(previousImages);
      showToast(`Failed to save image order: ${err.message}`, 'error');
    }
  };

  const handleDelete = async (imageId: string) => {
    try {
      await deleteProductImage(imageId);
    } catch (err: any) {
      showToast(`Failed to delete image: ${err.message}`, 'error');
      return;
    }

    const filtered = images.filter((img) => img.id !== imageId);
    const finalSequence = filtered.map((img, idx) => ({
      ...img,
      display_order: idx,
      is_primary: idx === 0,
    }));

    onImagesChange(finalSequence);
    setConfirmDeleteImageId(null);

    if (finalSequence.length > 0 && productId) {
      try {
        await reorderImages(productId, finalSequence.map((img) => img.id));
        await setPrimaryImage(productId, finalSequence[0].id);
      } catch (reorderErr: any) {
        onImagesChange(filtered);
        showToast(
          `Image deleted, but reordering remaining images failed: ${reorderErr.message}`,
          'error'
        );
        return;
      }
    }
    showToast('Image removed', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header and Quick Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-medium text-sawah-cream">Product Artwork &amp; Photographs</h4>
        </div>

        <label className="btn-primary flex items-center gap-2 cursor-pointer text-xs py-2 px-3 self-start sm:self-auto">
          {uploading || processingStage ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span>
            {uploading
              ? 'Uploading to B2...'
              : processingStage
              ? 'Converting...'
              : 'Select Artwork (PDF / Image)'}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,application/pdf,.jpg,.jpeg,image/jpeg,.png,image/png,.webp,image/webp"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handleSelectedFiles(e.target.files);
              }
              e.target.value = '';
            }}
            disabled={uploading || Boolean(processingStage)}
            className="hidden"
          />
        </label>
      </div>

      {/* Drag & Drop Target Zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload artwork PDF documents or images"
        onClick={() => {
          if (!uploading && !processingStage) {
            fileInputRef.current?.click();
          }
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading && !processingStage) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const droppedFiles = e.dataTransfer.files;
          if (droppedFiles && droppedFiles.length > 0) {
            handleSelectedFiles(droppedFiles);
          }
        }}
        className={`border-2 border-dashed rounded-lg p-6 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-sawah-cream bg-sawah-sidebar/80 scale-[1.01]'
            : 'border-sawah-border bg-sawah-sidebar/20 hover:border-sawah-border/80'
        }`}
      >
          <div className="flex items-center justify-center gap-3 text-sawah-muted mb-2">
            <FileText className="w-6 h-6 text-sawah-warning" />
            <span className="text-xs font-mono font-bold">+</span>
            <ImageIcon className="w-6 h-6 text-sawah-success" />
          </div>
          <p className="text-xs text-sawah-cream font-medium">
            Drag and drop artwork PDF documents or images here, or click to browse
          </p>
        </div>

      {/* Live Processing Indicator */}
      {processingStage && (
        <div className="p-3 bg-sawah-sidebar/80 border border-sawah-warning/40 rounded text-xs font-mono text-sawah-cream flex items-center gap-2 animate-pulse">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sawah-warning" />
          <span>{processingStage}</span>
        </div>
      )}

      {/* Upload Progress Indicator */}
      {uploadProgress && (
        <div className="p-3 bg-sawah-sidebar/80 border border-sawah-success/40 rounded text-xs font-mono text-sawah-cream flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sawah-success" />
          <span>{uploadProgress}</span>
        </div>
      )}

      {/* PDF DOCUMENT SELECTION SECTION */}
      {pendingPdfs.length > 0 && (
        <div className="p-4 bg-sawah-card border border-sawah-warning/50 rounded-lg space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sawah-warning" />
              <h5 className="text-xs font-semibold uppercase tracking-wider text-sawah-cream">
                PDF Document Detected: Select Pages to Import
              </h5>
            </div>
            <span className="text-[11px] font-mono text-sawah-muted">
              {pendingPdfs.length} document(s) pending
            </span>
          </div>

          <div className="space-y-4">
            {pendingPdfs.map((pdfDoc) => (
              <div
                key={pdfDoc.id}
                className="p-3 bg-sawah-sidebar/60 border border-sawah-border rounded flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
              >
                {/* PDF Details & Thumbnail */}
                <div className="flex items-center gap-3">
                  {pdfDoc.firstPagePreviewUrl ? (
                    <img
                      src={pdfDoc.firstPagePreviewUrl}
                      alt="PDF Page 1"
                      className="w-12 h-16 object-cover rounded border border-sawah-border bg-white"
                    />
                  ) : (
                    <div className="w-12 h-16 rounded border border-sawah-border bg-sawah-sidebar flex items-center justify-center">
                      <FileText className="w-6 h-6 text-sawah-muted" />
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-medium text-sawah-cream break-all">{pdfDoc.file.name}</p>
                    <p className="text-[11px] font-mono text-sawah-muted mt-0.5">
                      {pdfDoc.numPages} page(s) · {Math.round(pdfDoc.file.size / 1024)} KB · Original PDF
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => handleSelectAllPdfPages(pdfDoc.id, true)}
                        className="text-[10px] font-mono underline hover:text-sawah-cream text-sawah-muted"
                      >
                        Select All Pages
                      </button>
                      <span className="text-sawah-border text-[10px]">|</span>
                      <button
                        type="button"
                        onClick={() => handleSelectAllPdfPages(pdfDoc.id, false)}
                        className="text-[10px] font-mono underline hover:text-sawah-cream text-sawah-muted"
                      >
                        First Page Only
                      </button>
                    </div>
                  </div>
                </div>

                {/* Page Selection Pills */}
                <div className="flex-1 w-full md:w-auto">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-sawah-muted mb-1.5">
                    Select pages to convert:
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1).map((pNum) => {
                      const isSelected = pdfDoc.selectedPages.includes(pNum);
                      return (
                        <button
                          key={pNum}
                          type="button"
                          onClick={() => handleTogglePdfPage(pdfDoc.id, pNum)}
                          className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                            isSelected
                              ? 'bg-sawah-cream text-sawah-bg font-bold'
                              : 'bg-sawah-card border border-sawah-border text-sawah-muted hover:text-sawah-cream'
                          }`}
                        >
                          Page {pNum}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => handleConvertPdfPages(pdfDoc)}
                    disabled={pdfDoc.converting || pdfDoc.selectedPages.length === 0}
                    className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    {pdfDoc.converting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Convert {pdfDoc.selectedPages.length} Page(s)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (pdfDoc.firstPagePreviewUrl) {
                        URL.revokeObjectURL(pdfDoc.firstPagePreviewUrl);
                      }
                      setPendingPdfs((prev) => prev.filter((p) => p.id !== pdfDoc.id));
                    }}
                    className="p-1.5 hover:text-sawah-danger text-sawah-muted"
                    title="Dismiss PDF"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGED CONVERTED WEBP PREVIEW TRAY */}
      {stagedWebpItems.length > 0 && (
        <div className="p-4 bg-sawah-sidebar/40 border border-sawah-success/50 rounded-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-sawah-success" />
                <h5 className="text-xs font-semibold uppercase tracking-wider text-sawah-cream">
                  Converted WebP Artworks Ready for Upload ({stagedWebpItems.length})
                </h5>
              </div>
              <p className="text-[11px] text-sawah-muted mt-0.5">
                Review converted WebP previews below. Clicking confirm will upload strictly these optimized WebP files to Backblaze B2.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stagedWebpItems.forEach((it) => URL.revokeObjectURL(it.previewUrl));
                  setStagedWebpItems([]);
                }}
                disabled={uploading}
                className="text-xs text-sawah-muted hover:text-sawah-cream px-2 py-1"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={uploading}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-2 font-semibold shadow cursor-pointer disabled:cursor-not-allowed"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {uploading
                    ? 'Uploading WebP...'
                    : !productId
                    ? `Save & Upload ${stagedWebpItems.length} WebP`
                    : `Confirm & Upload ${stagedWebpItems.length} WebP to B2`}
                </span>
              </button>
            </div>
          </div>

          {/* Staged Items Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {stagedWebpItems.map((item) => (
              <div
                key={item.id}
                className="relative bg-sawah-card border border-sawah-border rounded overflow-hidden flex flex-col group"
              >
                {/* Thumbnail Preview */}
                <div className="aspect-square bg-black/30 relative flex items-center justify-center overflow-hidden">
                  <img
                    src={item.previewUrl}
                    alt={item.webpFile.name}
                    className="w-full h-full object-cover"
                  />

                  {/* Format & Source Tag */}
                  <span className="absolute top-1.5 left-1.5 bg-[#1F211D]/90 text-sawah-cream text-[9px] font-mono px-1.5 py-0.5 rounded border border-sawah-border">
                    {item.sourceType === 'pdf-page'
                      ? `PDF p.${item.pageNumber}`
                      : item.originalFormat.toUpperCase()}
                  </span>

                  {/* Status Indicator */}
                  {item.status === 'uploading' && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-sawah-cream" />
                    </div>
                  )}

                  {item.status === 'error' && (
                    <div className="absolute inset-0 bg-red-950/80 p-2 flex flex-col items-center justify-center text-center">
                      <AlertCircle className="w-4 h-4 text-sawah-danger mb-1" />
                      <span className="text-[10px] text-white font-mono line-clamp-2">
                        {item.errorMessage || 'Failed'}
                      </span>
                    </div>
                  )}

                  {/* Quick Remove Action */}
                  {item.status !== 'uploading' && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStagedItem(item.id)}
                      className="absolute top-1.5 right-1.5 p-1 bg-black/60 rounded-full hover:bg-sawah-danger text-white transition-colors"
                      title="Discard this WebP"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Metadata Details */}
                <div className="p-2 border-t border-sawah-border text-[10px] font-mono text-sawah-muted space-y-0.5">
                  <p className="text-sawah-cream truncate font-sans font-medium">
                    {item.webpFile.name}
                  </p>
                  <p className="text-[9px]">
                    {item.width} × {item.height} px · {Math.round(item.fileSizeBytes / 1024)} KB
                  </p>
                  <span className="inline-block text-[9px] text-sawah-success">
                    ✓ Valid WebP format
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SAVED PRODUCT GALLERY DISPLAY */}
      {!productId ? (
        <div className="border border-dashed border-sawah-border p-6 rounded text-center text-xs text-sawah-muted bg-sawah-sidebar/30">
          Save this product first to enable multiple artwork uploads to Backblaze B2.
        </div>
      ) : images.length === 0 && stagedWebpItems.length === 0 && pendingPdfs.length === 0 ? (
        <div className="border border-dashed border-sawah-border p-8 rounded text-center bg-sawah-sidebar/20">
          <ImageIcon className="w-8 h-8 text-sawah-muted mx-auto mb-2 opacity-50" />
          <p className="text-xs text-sawah-cream font-medium">No artwork photographs uploaded yet</p>
          <p className="text-[11px] text-sawah-muted mt-1">
            Upload PDF print masters or JPEG/PNG/WebP images. The first image in the sequence is always the product cover.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-sawah-muted">
            <span>Published Gallery ({images.length} images in Backblaze B2)</span>
            <span className="text-[11px] font-mono">Drag order or use arrows to rearrange</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className={`group relative bg-sawah-sidebar border rounded overflow-hidden flex flex-col ${
                  idx === 0 ? 'border-sawah-cream ring-1 ring-sawah-cream' : 'border-sawah-border'
                }`}
              >
                {/* Thumbnail Display */}
                <div className="aspect-square bg-black/20 relative overflow-hidden flex items-center justify-center">
                  <img
                    src={getMediaUrl(img.storage_key)}
                    alt={img.alt_text || 'Product image'}
                    className="w-full h-full object-cover"
                  />

                  {idx === 0 && (
                    <span className="absolute top-2 left-2 bg-[#1F211D] text-sawah-cream text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-[1px] border border-sawah-cream/30 shadow">
                      COVER
                    </span>
                  )}

                  {/* WebP Format Badge */}
                  <span className="absolute bottom-2 right-2 bg-black/70 text-sawah-cream text-[8.5px] font-mono px-1.5 py-0.5 rounded border border-sawah-border/50">
                    WEBP
                  </span>

                  {/* Hover Quick Actions (always accessible on touch devices) */}
                  <div
                    className={`absolute inset-0 transition-opacity flex items-center justify-center gap-2 p-2 ${
                      confirmDeleteImageId === img.id
                        ? 'bg-black/85 opacity-100'
                        : 'bg-black/60 opacity-100 md:opacity-0 md:group-hover:opacity-100'
                    }`}
                  >
                    {confirmDeleteImageId === img.id ? (
                      <div className="flex flex-col items-center gap-2 text-center">
                        <span className="text-[11px] font-medium text-white">Remove image?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(img.id)}
                            className="px-2 py-1 text-[10px] font-bold bg-sawah-danger text-white rounded hover:bg-red-700 transition-colors"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteImageId(null)}
                            className="px-2 py-1 text-[10px] font-medium bg-sawah-card text-sawah-cream border border-sawah-border rounded hover:bg-sawah-sidebar transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(img.id)}
                            title="Make Cover (Move to First)"
                            className="p-1.5 bg-sawah-cream text-sawah-bg rounded hover:bg-sawah-cream-hover transition-colors"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteImageId(img.id)}
                          title="Remove Image"
                          className="p-1.5 bg-sawah-danger text-white rounded hover:bg-red-700 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Order and Details Bar */}
                <div className="p-2 border-t border-sawah-border flex items-center justify-between text-[11px] text-sawah-muted font-mono">
                  <span>#{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 'up')}
                      disabled={idx === 0}
                      className="p-1 hover:text-sawah-cream disabled:opacity-20"
                      title="Move earlier"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 'down')}
                      disabled={idx === images.length - 1}
                      className="p-1 hover:text-sawah-cream disabled:opacity-20"
                      title="Move later"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductImageManager;
