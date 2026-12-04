import React from 'react';
import { Link } from '../context/RouterContext';
import { SEOHead } from '../components/seo/SEOHead';
import { getFramingGuideSchema } from '../data/seo-config';
import { EDITORIAL_GUIDES } from '../data/editorial-guides';
import {
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Camera,
  Layers,
  HelpCircle,
  Upload,
} from 'lucide-react';

export const FramingGuidePage: React.FC = () => {
  return (
    <div className="pb-28">
      <SEOHead
        title="How to Choose, Print & Hang A4 Photo Frames in Dhaka | SAWAH Framing Guide"
        description="A practical guide to contemporary A4 picture framing in Dhaka: exact ISO dimensions, photo print resolution guidance, shatterproof acrylic protection, and wall hanging guidelines."
        canonicalPath="/framing-guide"
        ogType="article"
        ogImage="/images/editorial/atelier-craft-1200.webp"
        ogImageAlt="Handcrafted SAWAH A4 picture frame studio guide in Dhaka"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Framing Guides', path: '/guides' },
          { name: 'Framing & Print Guide', path: '/framing-guide' },
        ]}
        jsonLd={getFramingGuideSchema()}
      />

      {/* Editorial Header */}
      <section className="pt-10 sm:pt-20 pb-10 sm:pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>SAWAH FRAMING GUIDE</span>
            <span className="text-[#F15B3B]">/</span>
            <span>SPECIFICATIONS &amp; DISPLAY</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] leading-[1.06] tracking-tight max-w-3xl">
            How to Choose, Prepare &amp; Hang A4 Photo Frames in Dhaka
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[#1F211D]/80 leading-relaxed max-w-2xl font-normal">
            A practical reference for photographers, homeowners, and gift buyers. Learn exact A4 dimensions, recommended digital resolutions for crisp glossy photo printing, and practical wall-hanging guidelines.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4 text-xs font-mono text-[#77766C]">
            <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] text-[#1F211D]">
              ISO A4 (210 × 297 mm)
            </span>
            <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] text-[#1F211D]">
              Photo Resolution Guidance
            </span>
            <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] text-[#1F211D]">
              Shatterproof Acrylic
            </span>
            <span className="px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] text-[#1F211D]">
              Handcrafted in Dhaka
            </span>
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-14 space-y-16">
        {/* Table of Contents Box */}
        <nav aria-label="Guide Sections" className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-8 rounded-[2px] space-y-4">
          <span className="index-label text-[#77766C] block">
            IN THIS PRACTICAL GUIDE
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <a href="#dimensions" className="text-[#1F211D] hover:text-[#F15B3B] transition-colors flex items-center gap-2">
              <span className="font-mono text-[#77766C]">01.</span>
              <span>A4 Frame Measurements</span>
            </a>
            <a href="#resolution" className="text-[#1F211D] hover:text-[#F15B3B] transition-colors flex items-center gap-2">
              <span className="font-mono text-[#77766C]">02.</span>
              <span>Photo Resolution &amp; DPI Guidance</span>
            </a>
            <a href="#aspect-ratio" className="text-[#1F211D] hover:text-[#F15B3B] transition-colors flex items-center gap-2">
              <span className="font-mono text-[#77766C]">03.</span>
              <span>Aspect Ratios &amp; Interactive Crop</span>
            </a>
            <a href="#acrylic-glazing" className="text-[#1F211D] hover:text-[#F15B3B] transition-colors flex items-center gap-2">
              <span className="font-mono text-[#77766C]">04.</span>
              <span>Shatterproof Acrylic vs Glass</span>
            </a>
            <a href="#hanging-rule" className="text-[#1F211D] hover:text-[#F15B3B] transition-colors flex items-center gap-2">
              <span className="font-mono text-[#77766C]">05.</span>
              <span>Eye-Level Hanging Guidelines</span>
            </a>
            <a href="#interactive-studio" className="text-[#1F211D] hover:text-[#F15B3B] transition-colors flex items-center gap-2">
              <span className="font-mono text-[#77766C]">06.</span>
              <span>Live Custom Preview &amp; Ordering</span>
            </a>
          </div>
        </nav>

        {/* 1. Dimensions & Anatomy */}
        <section id="dimensions" className="space-y-6 scroll-mt-24">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span className="text-[#F15B3B] font-semibold">01 /</span>
            <span>DIMENSIONS</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
            A4 Frame Measurements
          </h2>
          <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
            The ISO 216 standard A4 proportion is a well-balanced display size for home and office interiors in Dhaka. It is large enough to display photographic detail across a room, while compact enough to hang comfortably in apartments, hallways, and study spaces.
          </p>

          <div className="border border-[#DED8CC] bg-white rounded-[2px] overflow-hidden text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#DED8CC] bg-[#FAF8F5] border-b border-[#DED8CC]">
              <div className="p-4">
                <span className="text-[10px] font-mono text-[#77766C] uppercase block">Millimeters</span>
                <span className="font-serif text-lg font-normal text-[#1F211D]">210 × 297 mm</span>
              </div>
              <div className="p-4">
                <span className="text-[10px] font-mono text-[#77766C] uppercase block">Inches</span>
                <span className="font-serif text-lg font-normal text-[#1F211D]">8.27 × 11.69 in</span>
              </div>
              <div className="p-4">
                <span className="text-[10px] font-mono text-[#77766C] uppercase block">Finishes</span>
                <span className="font-serif text-lg font-normal text-[#1F211D]">Black &amp; White</span>
              </div>
              <div className="p-4">
                <span className="text-[10px] font-mono text-[#77766C] uppercase block">Hardware</span>
                <span className="font-serif text-lg font-normal text-[#1F211D]">Hook Included</span>
              </div>
            </div>

            <div className="p-6 space-y-3 text-[#1F211D]/85 leading-relaxed">
              <p>
                <strong>Contemporary Handcrafted Profile:</strong> Handcrafted and assembled with care in Dhaka, each frame is constructed to provide clean visual borders around your photos. Every frame arrives ready to hang with a pre-installed wall-hanging hook.
              </p>
              <p>
                <strong>Finishes &amp; Orientations:</strong> Available in velvety matte charcoal black and studio satin white, in both vertical portrait (210 × 297 mm) and horizontal landscape (297 × 210 mm) orientations.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Photo Resolution & DPI Chart */}
        <section id="resolution" className="border-t border-[#DED8CC] pt-12 space-y-6 scroll-mt-24">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span className="text-[#F15B3B] font-semibold">02 /</span>
            <span>RESOLUTION</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
            Photo Resolution &amp; DPI Guidance for A4 Printing
          </h2>
          <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
            Customers frequently ask how sharp their digital photo will look when printed on glossy photo paper. Digital sharpness depends on the pixel dimensions of your image <em>after cropping</em> relative to the A4 print area.
          </p>

          <div className="overflow-x-auto border border-[#DED8CC] bg-white rounded-[2px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#DED8CC] font-mono text-[11px] text-[#77766C] uppercase">
                  <th className="p-3.5">Clarity Tier</th>
                  <th className="p-3.5">Approximate Pixels (A4)</th>
                  <th className="p-3.5">Density</th>
                  <th className="p-3.5">Practical Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DED8CC] text-[#1F211D]">
                <tr>
                  <td className="p-3.5 font-semibold text-[#1F211D] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-[1px] bg-[#7DAF6E] shrink-0" />
                    <span>High Clarity</span>
                  </td>
                  <td className="p-3.5 font-mono tabular-nums">~2480 × 3508 px</td>
                  <td className="p-3.5 font-mono tabular-nums">~300 DPI</td>
                  <td className="p-3.5 text-[#77766C]">Optimal target for sharp portrait and landscape photo printing</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#1F211D] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-[1px] bg-[#D4AC4E] shrink-0" />
                    <span>Standard Clarity</span>
                  </td>
                  <td className="p-3.5 font-mono tabular-nums">~1650 × 2340 px</td>
                  <td className="p-3.5 font-mono tabular-nums">~200 DPI</td>
                  <td className="p-3.5 text-[#77766C]">Good everyday clarity for personal captures and social exports</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-[#1F211D] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-[1px] bg-[#C0604A] shrink-0" />
                    <span>Acceptable Threshold</span>
                  </td>
                  <td className="p-3.5 font-mono tabular-nums">~1240 × 1754 px</td>
                  <td className="p-3.5 font-mono tabular-nums">~150 DPI</td>
                  <td className="p-3.5 text-[#77766C]">Acceptable for older photographs; fine details may look softer</td>
                </tr>
                <tr className="bg-stone-50 text-stone-700">
                  <td className="p-3.5 font-semibold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-[1px] bg-stone-400 shrink-0" />
                    <span>Low Resolution</span>
                  </td>
                  <td className="p-3.5 font-mono tabular-nums">&lt;1200 px</td>
                  <td className="p-3.5 font-mono tabular-nums">&lt;150 DPI</td>
                  <td className="p-3.5 text-stone-600">Likely to show softness or pixelation when printed at full A4 size</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-5 rounded-[2px] space-y-2">
              <Camera className="w-4 h-4 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D]">Cropping Affects Resolution</h3>
              <p className="text-[#77766C] leading-relaxed">
                While modern smartphone cameras capture high pixel counts, zooming in closely or cropping a small section of a photo significantly reduces the remaining pixels. Always verify effective resolution after applying your crop.
              </p>
            </div>

            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-5 rounded-[2px] space-y-2">
              <HelpCircle className="w-4 h-4 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D]">Avoid Messaging Compression</h3>
              <p className="text-[#77766C] leading-relaxed">
                Images sent via standard messaging apps are frequently compressed. For best results, upload original uncompressed photos directly from your camera roll or send files as uncompressed documents.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Aspect Ratios & Cropping */}
        <section id="aspect-ratio" className="border-t border-[#DED8CC] pt-12 space-y-6 scroll-mt-24">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span className="text-[#F15B3B] font-semibold">03 /</span>
            <span>ASPECT RATIOS</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
            Aspect Ratios &amp; Interactive Cropping
          </h2>
          <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
            Digital camera sensors typically capture images in 4:3 (most smartphones) or 3:2 (DSLR and mirrorless cameras). In comparison, standard ISO A4 has a proportion of 1:1.414. Because sensor aspect ratios differ slightly from paper standards, photographs require an intentional crop to fill an A4 frame.
          </p>

          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 rounded-[2px] space-y-3 text-xs">
            <h3 className="font-serif text-xl font-normal text-[#1F211D]">
              Interactive Crop Control in the SAWAH Studio
            </h3>
            <p className="text-[#77766C] leading-relaxed">
              Rather than leaving image alignment to chance, the SAWAH Custom Frame Studio allows you to position and zoom your photograph interactively. You can drag and adjust the crop in real time so that key subjects, faces, and compositional elements remain perfectly positioned before you place your order.
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[#1F211D]">
              <div className="border border-[#DED8CC] bg-white p-4 rounded-[1px]">
                <strong className="block text-[#1F211D] mb-1">Portrait (210 × 297 mm):</strong>
                <span className="text-[#77766C]">Recommended for individual portraits, standing couples, fashion, and vertical architectural shots.</span>
              </div>
              <div className="border border-[#DED8CC] bg-white p-4 rounded-[1px]">
                <strong className="block text-[#1F211D] mb-1">Landscape (297 × 210 mm):</strong>
                <span className="text-[#77766C]">Recommended for family group photos, horizon landscapes, and wide street photography.</span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Acrylic vs Glass */}
        <section id="acrylic-glazing" className="border-t border-[#DED8CC] pt-12 space-y-6 scroll-mt-24">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span className="text-[#F15B3B] font-semibold">04 /</span>
            <span>GLAZING</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
            Shatterproof Acrylic Front Protection
          </h2>
          <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
            Traditional local frame shops commonly use standard float glass. While conventional, glass is brittle and carries real breakage hazards during courier transit and home hanging.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div className="border border-[#DED8CC] bg-white p-6 rounded-[2px] space-y-3">
              <ShieldCheck className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-sm text-[#1F211D]">Transit Durability</h3>
              <p className="text-[#77766C] leading-relaxed">
                Acrylic is impact-resistant and shatterproof. It safely handles vibration and movement during courier delivery across Dhaka without cracking.
              </p>
            </div>

            <div className="border border-[#DED8CC] bg-white p-6 rounded-[2px] space-y-3">
              <Layers className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-sm text-[#1F211D]">Lightweight Safety</h3>
              <p className="text-[#77766C] leading-relaxed">
                Significantly lighter than float glass, acrylic reduces load on wall hooks, making it safer to hang above desks, headboards, and everyday living spaces.
              </p>
            </div>

            <div className="border border-[#DED8CC] bg-white p-6 rounded-[2px] space-y-3">
              <CheckCircle2 className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-sm text-[#1F211D]">Clean Presentation</h3>
              <p className="text-[#77766C] leading-relaxed">
                Provides clear front protection while shielding your printed photograph from dust and incidental contact.
              </p>
            </div>
          </div>
        </section>

        {/* 5. Eye-Level Hanging Guidelines */}
        <section id="hanging-rule" className="border-t border-[#DED8CC] pt-12 space-y-6 scroll-mt-24">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span className="text-[#F15B3B] font-semibold">05 /</span>
            <span>HANGING</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
            Wall-Hanging Guidelines
          </h2>
          <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
            A common guideline in interior decorating and galleries is hanging artwork so that the center of the frame sits roughly <strong>57 inches (145 cm)</strong> above the finished floor, approximating average standing eye level. This provides a balanced starting reference rather than a mandatory rule.
          </p>

          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-8 rounded-[2px] space-y-4 text-xs text-[#1F211D]">
            <h3 className="font-serif text-xl font-normal text-[#1F211D]">
              Practical Hanging Tips
            </h3>
            <ul className="space-y-2.5 text-[#1F211D]/80 leading-relaxed">
              <li>
                • <strong>Above Furniture:</strong> When hanging above a sofa, console table, or desk, positioning the bottom of the frame approximately <strong>6 to 8 inches (15–20 cm)</strong> above the furniture surface typically looks more grounded than using floor height alone.
              </li>
              <li>
                • <strong>Diptych &amp; Pair Spacing:</strong> When displaying two Sawah frames as a pair (such as The Black Collection or The White Collection), a gap of <strong>2 to 3 inches (5 to 7.5 cm)</strong> between frames maintains visual rhythm without feeling disconnected.
              </li>
              <li>
                • <strong>Wall-Hanging Hook:</strong> Every Sawah frame arrives with a pre-installed wall hook on the back, so you only need a standard picture hook or wall nail.
              </li>
            </ul>
          </div>
        </section>

        {/* 6. Interactive Studio CTA */}
        <section id="interactive-studio" className="border border-[#1F211D] bg-[#1F211D] text-[#F4F0E8] p-8 sm:p-12 rounded-[2px] shadow-sm">
          <div className="max-w-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#F15B3B]">
              <span>06 /</span>
              <span>CUSTOM PHOTO FRAMING</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-white font-normal">
              Preview Your Image Live in Our Custom Studio
            </h2>
            <p className="text-sm text-[#DED8CC] leading-relaxed">
              Upload your digital photograph into the SAWAH Custom Frame Studio to adjust your crop, preview your image inside contemporary matte black or studio white frames, and order online.
            </p>
            <p className="text-xs font-mono text-[#DED8CC]/80">
              Glossy photo paper printing included. Flat ৳70 delivery across Dhaka with Cash on Delivery.
            </p>

            <div className="pt-4 flex flex-wrap gap-4">
              <Link
                href="/custom-frame"
                className="px-6 py-3.5 bg-[#F15B3B] text-white text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#E04F30] transition-colors inline-flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Open Custom Frame Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/shop"
                className="px-6 py-3.5 border border-[#DED8CC]/40 text-[#F4F0E8] hover:border-white text-xs font-semibold tracking-wider uppercase rounded-[2px] transition-colors inline-flex items-center gap-2"
              >
                <span>Browse All Frames</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Related Editorial Framing Guides */}
        <section className="border-t border-[#DED8CC] pt-12 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-mono tracking-[0.16em] uppercase text-[#6B695E] block">
                FURTHER READING · SAWAH JOURNAL
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]">
                More Practical Framing Guides
              </h2>
            </div>
            <Link
              href="/guides"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-mono uppercase tracking-[0.12em] text-[#1F211D] hover:text-[#F15B3B] transition-colors"
            >
              <span>All Guides</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {EDITORIAL_GUIDES.map((guide) => (
              <Link
                key={guide.slug}
                href={guide.path}
                className="group border border-[#DED8CC] bg-[#FAF8F5] hover:border-[#1F211D] p-5 rounded-[2px] flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B695E] block">
                    {guide.category} · {guide.readingTime}
                  </span>
                  <h3 className="font-serif text-lg text-[#1F211D] group-hover:text-[#F15B3B] transition-colors">
                    {guide.title}
                  </h3>
                  <p className="text-xs text-[#6B695E] leading-relaxed">
                    {guide.excerpt}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#1F211D]">
                  <span>Read Guide</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
