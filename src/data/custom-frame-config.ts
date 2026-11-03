export interface FrameFinishOption {
  id: 'black' | 'white';
  label: string;
  sublabel: string;
  description: string;
  frameColor: string;
  mouldingClass: string;
  cornerHighlight: string;
  innerRebateShadow: string;
  swatchBg: string;
}

export const CUSTOM_FRAME_CONFIG = {
  productId: 'custom-a4-frame',
  name: 'Custom A4 Frame',
  sizeName: 'A4 · 21×29.7 cm',
  dimensions: '21×29.7 cm (Standard A4 Format)',
  // Sawah official A4 base pricing in Bangladeshi Taka (1 piece = ৳499; bundle pricing applies in cart)
  price: 499,
  finishes: [
    {
      id: 'black',
      label: 'Black',
      sublabel: 'Matte Charcoal Black',
      description: 'Velvety matte charcoal finish with clean architectural edge',
      frameColor: '#191A18',
      mouldingClass: 'bg-[#191A18] border-[#22211E]',
      cornerHighlight: 'rgba(255, 255, 255, 0.05)',
      innerRebateShadow: 'inset 0 1px 2px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.24)',
      swatchBg: 'bg-[#191A18]',
    },
    {
      id: 'white',
      label: 'White',
      sublabel: 'Gallery Studio White',
      description: 'Understated satin white finish that allows artwork to breathe',
      frameColor: '#FAF8F5',
      mouldingClass: 'bg-[#FAF8F5] border-[#E2DCD2]',
      cornerHighlight: 'rgba(0, 0, 0, 0.04)',
      innerRebateShadow: 'inset 0 1px 1.5px rgba(0,0,0,0.04), inset 0 0 0 1px #E8E3DA',
      swatchBg: 'bg-[#FAF8F5] border border-stone-300',
    },
  ] as FrameFinishOption[],
  // Maximum allowed upload size (25MB)
  maxUploadSizeBytes: 25 * 1024 * 1024,
  // Resolution thresholds for A4 print quality (A4 at 300 DPI is approx 2480x3508 px)
  resolutionThresholds: {
    // If long edge >= 2000px: crisp print
    good: 2000,
    // If long edge >= 1200px: standard acceptable
    acceptable: 1200,
  },
} as const;
