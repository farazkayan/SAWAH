export interface EditorialGuideSection {
  id: string;
  eyebrow: string;
  heading: string;
  paragraphs: string[];
  bullets?: Array<{ label: string; detail: string }>;
  callout?: {
    title: string;
    body: string;
  };
}

export interface EditorialGuideLink {
  label: string;
  href: string;
  note: string;
}

export interface EditorialGuide {
  slug: string;
  path: string;
  category: string;
  readingTime: string;
  title: string;
  seoTitle: string;
  description: string;
  excerpt: string;
  datePublished: string;
  dateModified: string;
  heroImage: string;
  heroImageAlt: string;
  heroCaption: string;
  keywords: string[];
  keySpecs: string[];
  sections: EditorialGuideSection[];
  recommendedLinks: EditorialGuideLink[];
}

export const EDITORIAL_GUIDES: EditorialGuide[] = [
  {
    slug: 'photo-frame-gift-ideas-dhaka',
    path: '/guides/photo-frame-gift-ideas-dhaka',
    category: 'Gifting Guide',
    readingTime: '4 min read',
    title: 'Personalized Photo Frame Gift Ideas in Dhaka',
    seoTitle: 'Personalized Photo Frame Gift Ideas in Dhaka | SAWAH',
    description:
      'Practical ideas for gifting custom A4 photo frames in Dhaka for birthdays, anniversaries, and graduations—covering photo selection, frame finishes, and delivery timing.',
    excerpt:
      'How to choose a photo worth framing, pair Matte Black or Studio White finishes to a recipient’s room, and avoid blurry prints when ordering personalized photo gifts in Dhaka.',
    datePublished: '2026-12-03',
    dateModified: '2026-12-03',
    heroImage: '/images/editorial/custom-studio-900.webp',
    heroImageAlt:
      'Handcrafted SAWAH custom A4 photo frame prepared as a personalized gift in Dhaka with glossy photo print',
    heroCaption:
      'Every SAWAH custom A4 frame includes complimentary glossy photo printing and arrives ready to hang with a pre-installed wall hook.',
    keywords: [
      'personalized photo frame gift Dhaka',
      'custom photo frame gift Bangladesh',
      'birthday photo frame gift Dhaka',
      'anniversary photo frame Bangladesh',
      'custom A4 photo frame online Dhaka',
    ],
    keySpecs: [
      'Single Custom A4 Frame: ৳499 (Print Included)',
      '2-Frame Pair Pricing Available',
      'Dhaka Flat Delivery: ৳70 · 3–5 Days',
      'Cash on Delivery Across Dhaka',
    ],
    sections: [
      {
        id: 'choose-a-moment',
        eyebrow: '01 / PHOTO SELECTION',
        heading: 'Pick a Photo That Belongs on a Wall, Not Just a Phone Screen',
        paragraphs: [
          'The most appreciated personalized photo frame gifts rarely use the stiffest posed portrait. Candid moments—a graduation hug, a quiet tea-table portrait, a trip to Cox’s Bazar or Sylhet, or an old scanned family photo—feel personal every time the recipient walks past the wall.',
          'Because SAWAH frames use the ISO A4 proportion (210 × 297 mm), vertical portraits work naturally for solo or couple photos, while horizontal landscape framing (297 × 210 mm) gives group photos and travel scenes room to breathe.',
        ],
        bullets: [
          {
            label: 'Birthdays & Close Friends',
            detail:
              'Frame a shared candid photograph or pair a personal portrait with a minimal typography edition from the Terms Collection.',
          },
          {
            label: 'Anniversaries & Weddings',
            detail:
              'A coordinated 2-frame pair lets you frame two complementary moments side by side—for example, a warm close-up portrait alongside a wide celebration shot.',
          },
          {
            label: 'Graduations & New Apartments',
            detail:
              'Convocation portraits, studio achievements, or calm architectural wall art in Matte Black suit study desks and living rooms equally well.',
          },
        ],
      },
      {
        id: 'finish-matching',
        eyebrow: '02 / MATCHING THE FINISH',
        heading: 'Matte Black vs. Studio White: Matching the Recipient’s Room',
        paragraphs: [
          'If you are unsure whether to pick Matte Black or Studio White, look at both the lighting in the photograph and the walls of the room where it will hang.',
        ],
        bullets: [
          {
            label: 'Choose Matte Black',
            detail:
              'Best for high-contrast portraits, black-and-white photography, warm golden-hour shots, and white or cream apartment walls where a crisp dark border anchors the artwork.',
          },
          {
            label: 'Choose Studio White',
            detail:
              'Best for soft daylight portraits, pastel interiors, minimalist bedrooms, and warmer accent walls where you want the photograph itself to float cleanly.',
          },
        ],
      },
      {
        id: 'avoid-compression',
        eyebrow: '03 / PRINT SHARPNESS',
        heading: 'Avoid WhatsApp & Messenger Compression Before You Upload',
        paragraphs: [
          'The single biggest difference between a razor-sharp framed gift and a soft print is how the image file was transferred. Standard WhatsApp, Messenger, and Instagram downloads shrink pixel dimensions aggressively.',
          'Before uploading into the SAWAH Custom Frame Studio, ask the photo owner to send the original file as a WhatsApp Document, Google Drive link, or AirDrop/direct export. Aim for at least 1650 × 2340 px (and ideally near 2480 × 3508 px for full 300 DPI clarity at A4).',
        ],
        callout: {
          title: 'Preview the Exact Crop Before Ordering',
          body: 'Inside the Custom Frame Studio, you can upload your photo, switch between Portrait and Landscape, toggle Matte Black or Studio White, and drag or zoom the crop live so faces and horizons stay balanced before printing.',
        },
      },
      {
        id: 'dhaka-delivery-timing',
        eyebrow: '04 / PLANNING DELIVERY IN DHAKA',
        heading: 'Order Timing, Protective Packaging & Cash on Delivery',
        paragraphs: [
          'Each frame is handcrafted and assembled in Dhaka with a 2 mm shatterproof acrylic front rather than fragile float glass—meaning your gift travels safely across Dhaka without cracking in transit.',
          'Standard Dhaka delivery takes 3–5 days at a flat ৳70 courier charge, with Cash on Delivery available. If you are ordering for a specific birthday or anniversary date, placing your order 5–6 days ahead gives comfortable buffer time.',
        ],
      },
    ],
    recommendedLinks: [
      {
        label: 'Open Custom Frame Studio',
        href: '/custom-frame',
        note: 'Upload your photo, adjust crop live, and order an A4 framed print for ৳499.',
      },
      {
        label: 'Browse Curated Collections',
        href: '/collections',
        note: 'Explore ready-to-hang framed art series for home, desk, and gifting.',
      },
      {
        label: 'Read Dhaka Delivery & Care Details',
        href: '/delivery',
        note: 'Check delivery zones, timelines, and our 3-day replacement policy.',
      },
    ],
  },
  {
    slug: 'how-to-build-a-gallery-wall',
    path: '/guides/how-to-build-a-gallery-wall',
    category: 'Interior Styling',
    readingTime: '5 min read',
    title: 'How to Plan & Hang an A4 Gallery Wall at Home',
    seoTitle: 'How to Plan & Hang an A4 Gallery Wall at Home | SAWAH Dhaka',
    description:
      'Step-by-step A4 gallery wall layouts for bedrooms, desks, and living rooms in Dhaka—covering 2-frame pairs, 3-frame triptychs, 4-frame grids, and exact spacing.',
    excerpt:
      'Practical spacing math and repeatable A4 wall layouts—from a calm 2-frame bedroom pair to a 6-frame study grid—built around consistent 210 × 297 mm proportions.',
    datePublished: '2026-12-03',
    dateModified: '2026-12-03',
    heroImage: '/images/editorial/gallery-interior-1200.webp',
    heroImageAlt:
      'Minimalist gallery wall with aligned handcrafted SAWAH A4 picture frames in a contemporary interior',
    heroCaption:
      'Using one consistent ISO A4 frame profile across your wall keeps pairs, triptychs, and grids cleanly aligned even when you add new frames later.',
    keywords: [
      'A4 gallery wall layout',
      'how to arrange wall frames',
      'framed wall art Dhaka',
      'bedroom wall frames Bangladesh',
      'gallery wall spacing guide',
    ],
    keySpecs: [
      'Consistent ISO A4 Size: 210 × 297 mm',
      'Recommended Gap: 50–75 mm (2–3 in)',
      'Eye-Level Centerline: ~145 cm (57 in)',
      'Pre-Installed Wall Hook on Every Frame',
    ],
    sections: [
      {
        id: 'why-a4-grid-works',
        eyebrow: '01 / UNIFIED PROPORTION',
        heading: 'Why Consistent A4 Sizing Makes Apartments Look Intentional',
        paragraphs: [
          'Mixing five unrelated frame sizes and mouldings often makes compact apartment walls feel crowded. Starting with uniform ISO A4 frames (210 × 297 mm) gives every arrangement immediate architectural rhythm—whether you hang two frames above a study desk or six frames across a living room wall.',
          'Because every SAWAH collection and every Custom Studio frame uses the exact same A4 moulding geometry, frames bought months apart still line up cleanly edge to edge.',
        ],
      },
      {
        id: 'three-proven-layouts',
        eyebrow: '02 / PROVEN LAYOUTS',
        heading: 'Three Reliable A4 Layouts for Dhaka Homes & Desks',
        paragraphs: [
          'Measure the width of the furniture beneath your wall first. As a visual rule, your finished frame group should span roughly 60% to 75% of the width of the desk, headboard, or sofa below it.',
        ],
        bullets: [
          {
            label: '2-Frame Diptych (Study Desk or Bedside)',
            detail:
              'Hang two Portrait A4 frames side by side with a 50–65 mm (2–2.5 inch) gap. Total span is ~47–49 cm—compact, balanced, and ideal above a 90–120 cm desk.',
          },
          {
            label: '3-Frame Triptych (Above a Sofa or Single Bed)',
            detail:
              'Three A4 frames in a single horizontal row with 60–75 mm gaps span ~75–78 cm. Works effortlessly with automotive sets, planetary spec sheets, or three family travel photos.',
          },
          {
            label: '4-Frame or 6-Frame Symmetrical Grid (Living Room Feature Wall)',
            detail:
              'A 2×2 or 3×2 grid with equal 60 mm horizontal and vertical spacing turns an empty concrete wall into a calm studio gallery without overwhelming the room.',
          },
        ],
      },
      {
        id: 'mixing-custom-and-art',
        eyebrow: '03 / CURATION',
        heading: 'Mixing Personal Photographs with Curated Wall Art',
        paragraphs: [
          'A gallery wall does not have to be exclusively personal photos or exclusively art prints. Combining one or two custom-framed memories with structured editorial series keeps a room feeling both personal and composed.',
          'Keep one unifying element across the whole wall—either match all frames in Matte Black, match all frames in Studio White, or stick to one consistent visual palette across the prints.',
        ],
        bullets: [
          {
            label: 'Science & Minimal Desks',
            detail:
              'Pair prints from the Solar System Collection or Terms Collection in Matte Black above a workspace.',
          },
          {
            label: 'Calm Living Spaces',
            detail:
              'Combine Remembrance Collection or Fragments Collection pieces with a personal black-and-white photograph in Studio White.',
          },
          {
            label: 'Motorsport & Automotive Walls',
            detail:
              'Group three coordinated editions from the Apex Collection or Drift Collection in a crisp horizontal triptych.',
          },
        ],
      },
      {
        id: 'hanging-without-guesswork',
        eyebrow: '04 / INSTALLATION',
        heading: 'Hanging Straight Without Extra Holes in the Wall',
        paragraphs: [
          'Before driving a single nail, cut scrap A4 paper sheets to match your frames and tape them to the wall with painter’s tape. Step back three meters and adjust the spacing until the composition feels natural.',
          'Aim to place the vertical centerline of the overall arrangement around 145 cm (57 inches) from the floor on open walls, or keep the bottom edge 15–20 cm (6–8 inches) above a sofa, console, or desk. Every SAWAH frame includes a pre-installed back hook ready for standard wall hooks or nails.',
        ],
      },
    ],
    recommendedLinks: [
      {
        label: 'Explore Solar System Collection',
        href: '/collections/solar-system-collection',
        note: 'Coordinated planetary spec-sheet A4 editions built for multi-frame walls.',
      },
      {
        label: 'Explore Remembrance Collection',
        href: '/collections/remembrance-collection',
        note: 'Minimalist Sabr, Shukr, and Tawakkul framed A4 editions.',
      },
      {
        label: 'Add a Custom Personal Photo',
        href: '/custom-frame',
        note: 'Match your own photographs to the exact same A4 SAWAH moulding.',
      },
    ],
  },
  {
    slug: 'acrylic-vs-glass-picture-frames',
    path: '/guides/acrylic-vs-glass-picture-frames',
    category: 'Materials & Care',
    readingTime: '4 min read',
    title: 'Shatterproof Acrylic vs. Glass Picture Frames: Materials & Care',
    seoTitle: 'Shatterproof Acrylic vs Glass Picture Frames | SAWAH Dhaka',
    description:
      'An honest comparison of 2mm shatterproof acrylic vs float glass picture frames for Dhaka homes—covering optical clarity, safe courier delivery, weight, and cleaning care.',
    excerpt:
      'Why SAWAH builds every A4 frame with 2 mm shatterproof acrylic instead of brittle float glass—and the exact cleaning habits that keep acrylic clear for years.',
    datePublished: '2026-12-03',
    dateModified: '2026-12-03',
    heroImage: '/images/editorial/care-guide-960.webp',
    heroImageAlt:
      'Close-up of SAWAH handcrafted A4 picture frame with clear 2mm shatterproof acrylic front and clean border profile',
    heroCaption:
      '2 mm clear shatterproof acrylic delivers crisp photographic presentation at a fraction of the weight and breakage risk of float glass.',
    keywords: [
      'acrylic vs glass picture frames',
      'shatterproof photo frame Dhaka',
      'how to clean acrylic picture frame',
      'A4 picture frame materials Bangladesh',
      'lightweight wall frame Bangladesh',
    ],
    keySpecs: [
      '2 mm Clear Shatterproof Acrylic Front',
      'Significantly Lighter Than Float Glass',
      'Safe for Courier Transit Across Dhaka',
      'Clean With Soft Dry Microfiber Cloth Only',
    ],
    sections: [
      {
        id: 'why-glazing-matters',
        eyebrow: '01 / MATERIAL CHOICE',
        heading: 'Why Front Glazing Matters More Than Most Buyers Realize',
        paragraphs: [
          'When buying a photo frame in Dhaka, most people focus only on border colour and price. Yet the front glazing sheet determines how safely the frame survives courier delivery, how heavy it sits on a plaster wall nail, and how clearly your print reads across the room.',
          'Traditional roadside frame shops typically fit thin float glass because it is widely stocked locally. For online delivery and everyday living spaces, however, shatterproof acrylic solves several practical problems.',
        ],
      },
      {
        id: 'honest-comparison',
        eyebrow: '02 / SIDE-BY-SIDE COMPARISON',
        heading: '2 mm Shatterproof Acrylic vs. Standard Float Glass',
        paragraphs: [
          'Both materials have real physical characteristics worth understanding before you buy:',
        ],
        bullets: [
          {
            label: 'Impact & Transit Safety',
            detail:
              'Acrylic is shatterproof and absorbs knocks during courier handling across Dhaka without cracking into sharp shards. Float glass breaks easily if bumped in transit or dropped during hanging.',
          },
          {
            label: 'Weight on Apartment Walls',
            detail:
              'Acrylic is roughly half the weight of glass of the same thickness, putting less strain on wall hooks and making frames safer above beds, desks, and hallways.',
          },
          {
            label: 'Optical Clarity',
            detail:
              'Clear acrylic transmits light cleanly without the subtle greenish tint found in inexpensive standard float glass—keeping Studio White borders and skin tones neutral.',
          },
          {
            label: 'Surface Scratch Sensitivity (Honest Trade-Off)',
            detail:
              'Glass is harder against abrasive wiping, whereas acrylic can develop fine micro-scratches if rubbed with rough tissue paper or harsh glass cleaner. Proper microfiber care easily prevents this.',
          },
        ],
      },
      {
        id: 'peel-and-clean',
        eyebrow: '03 / CARE ROUTINE',
        heading: 'How to Clean & Maintain Your SAWAH Acrylic Frame',
        paragraphs: [
          'Caring for acrylic takes less than thirty seconds once you follow SAWAH’s care routine: use a clean, soft, dry microfiber cloth only, and keep liquids and household sprays away from the glazing.',
        ],
        bullets: [
          {
            label: '1. Wipe Gently With a Dry Microfiber Cloth Only',
            detail:
              'Use a clean, soft, dry microfiber cloth (like an eyeglass cleaning cloth) with light pressure so surface dust is lifted cleanly without scratching.',
          },
          {
            label: '2. Avoid Water, Alcohol & Ammonia-Based Cleaners',
            detail:
              'Do not use water, alcohol, or ammonia-based glass sprays on acrylic. Household window sprays and solvents can cloud or craze the surface over time.',
          },
          {
            label: '3. Skip Tissue Paper & Rough Fabrics',
            detail:
              'Paper towels and rough cotton cloths contain abrasive fibers that can leave faint swirl marks on clear acrylic.',
          },
          {
            label: '4. Hang Away From Moisture, Heat & Direct Harsh Sunlight',
            detail:
              'Keep frames away from damp monsoon walls, excessive heat, and prolonged direct afternoon sun so both the frame and glossy photo print stay crisp for years.',
          },
        ],
        callout: {
          title: 'Protected Every Step to Your Door',
          body: 'If any SAWAH frame ever arrives damaged in transit or with a printing error, contact us within 3 days of delivery and we replace it in full.',
        },
      },
    ],
    recommendedLinks: [
      {
        label: 'Read Technical Print & DPI Guide',
        href: '/framing-guide',
        note: 'Full ISO A4 dimensions, photo resolution chart, and aspect-ratio reference.',
      },
      {
        label: 'Shop All Ready-to-Hang A4 Frames',
        href: '/shop',
        note: 'Browse every handcrafted Matte Black and Studio White edition.',
      },
      {
        label: 'Create Your Own Custom Frame',
        href: '/custom-frame',
        note: 'Upload a personal photo and preview it live in our studio.',
      },
    ],
  },
];

export function getEditorialGuideBySlug(slug: string): EditorialGuide | undefined {
  const normalized = slug.trim().toLowerCase();
  return EDITORIAL_GUIDES.find((guide) => guide.slug === normalized);
}
