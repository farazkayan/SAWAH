import React, { useState } from 'react';
import { Link } from '../context/RouterContext';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getFaqPageSchema } from '../data/seo-config';

interface FaqItem {
  q: string;
  a: string;
}

interface FaqCategory {
  category: string;
  items: FaqItem[];
}

const FAQ_DATA: FaqCategory[] = [
  {
    category: 'Frames & Catalogue',
    items: [
      {
        q: 'What frame sizes and finishes do you offer?',
        a: 'We currently specialize in standard A4 picture frames (210 × 297 mm), available in velvety matte charcoal black and gallery studio satin white finishes, in both portrait and landscape orientations.',
      },
      {
        q: 'Can I frame my own pictures?',
        a: 'Yes. In our Create a Frame Studio, you can upload any digital photograph, adjust the crop and alignment, preview it live inside our black or white frame, and have it printed and mounted with no additional customization fee.',
      },
      {
        q: 'How are Sawah frames constructed?',
        a: 'Every Sawah frame features a 20mm face and 24mm profile depth with mitered 45° corner joins, lightweight shatterproof optical acrylic glazing, a clean white mat border, and pre-installed dual brass D-ring hanging hardware.',
      },
    ],
  },
  {
    category: 'Pricing & Bundles',
    items: [
      {
        q: 'How does Sawah bundle pricing work?',
        a: 'Our pricing is simple and transparent: ৳499 for your first frame, and ৳400 for every additional frame (automatically saving ৳99 on each extra piece). For example: 1 frame is ৳499, 2 frames are ৳899, 3 frames are ৳1,299, 4 frames are ৳1,699, 5 frames are ৳2,099, and 10 frames are ৳4,099. There is no maximum limit of four frames.',
      },
      {
        q: 'Is there an extra fee for custom photo printing?',
        a: 'No. Photo printing and hand-mounting are completely included. You pay the exact same bundle price whether you order a standard frame or upload your own personal photograph.',
      },
      {
        q: 'Can I mix different finishes and orientations in one bundle?',
        a: 'Yes. You can freely combine black, white, portrait, landscape, and custom uploaded photographs. The bundle discount applies across all physical frames in your cart automatically.',
      },
    ],
  },
  {
    category: 'Materials & Glazing',
    items: [
      {
        q: 'Why do you use optical acrylic instead of glass?',
        a: 'Optical acrylic is shatterproof, lightweight, and provides crystal-clear optical clarity without the greenish tint of standard glass. It ensures your frame arrives safely during courier transit across Bangladesh and is much safer to hang on domestic walls.',
      },
      {
        q: 'How should I clean my frame?',
        a: 'Gently wipe the optical acrylic glazing and wood moulding with a dry, clean microfiber cloth. Never use ammonia-based household window cleaners or abrasive scouring sponges.',
      },
    ],
  },
  {
    category: 'Orders & Delivery',
    items: [
      {
        q: 'What are the delivery rates and timelines?',
        a: 'Within Dhaka: ৳120 standard (3–5 working days) or ৳250 express (priority courier). Orders over ৳5,000 receive complimentary standard delivery in Dhaka. Outside Dhaka: ৳220 standard or ৳380 express across Bangladesh.',
      },
      {
        q: 'What payment methods do you accept?',
        a: 'We accept Cash on Delivery (COD) across Bangladesh as well as direct transfer / bKash.',
      },
    ],
  },
];

export const FaqPage: React.FC = () => {
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({
    'Frames & Catalogue-0': true,
    'Pricing & Bundles-0': true,
  });

  const toggleItem = (key: string) => {
    setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="pb-28">
      <SEOHead
        title="Frequently Asked Questions · Frames & Delivery | SAWAH"
        description="Answers to common questions about frame sizes, optical acrylic glazing, custom photo printing, bundle pricing, and delivery across Dhaka."
        canonicalPath="/faq"
        ogType="website"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Frequently Asked Questions', path: '/faq' },
        ]}
        jsonLd={getFaqPageSchema(FAQ_DATA.flatMap((c) => c.items))}
      />

      {/* Editorial Header */}
      <section className="pt-16 sm:pt-24 pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>QUESTIONS &amp; ANSWERS</span>
            <span>/</span>
            <span>FAQ</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-6xl font-normal text-[#1F211D] tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#1F211D]/80 max-w-2xl leading-relaxed">
            Everything you need to know about our A4 frames, bundle pricing, photo customization, and delivery standards.
          </p>
        </div>
      </section>

      {/* Accordions */}
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-16 space-y-14">
        {FAQ_DATA.map((cat) => (
          <div key={cat.category} className="space-y-4">
            <h2 className="index-label text-[#77766C] pb-2 border-b border-[#DED8CC]">
              {cat.category}
            </h2>

            <div className="divide-y divide-[#DED8CC] border-b border-[#DED8CC]">
              {cat.items.map((item, idx) => {
                const key = `${cat.category}-${idx}`;
                const isOpen = !!openItems[key];

                return (
                  <div key={key} className="py-4">
                    <button
                      onClick={() => toggleItem(key)}
                      className="w-full flex items-center justify-between text-left cursor-pointer group"
                      aria-expanded={isOpen}
                    >
                      <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors pr-4">
                        {item.q}
                      </h3>
                      <ChevronDown
                        className={`w-4 h-4 text-[#77766C] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#F15B3B]' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <p className="mt-3 text-xs sm:text-sm text-[#77766C] leading-relaxed max-w-2xl animate-in fade-in duration-150">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Quiet Contact Box */}
        <div className="border border-[#DED8CC] bg-[#FAF8F5] p-8 sm:p-10 flex flex-col sm:flex-row items-baseline justify-between gap-6 rounded-[2px]">
          <div className="space-y-1">
            <h3 className="font-serif text-2xl font-normal text-[#1F211D]">
              Have a question that isn&rsquo;t answered here?
            </h3>
            <p className="text-xs text-[#77766C] max-w-md">
              We are two founders running this business directly. Send us a message and we will respond promptly.
            </p>
          </div>

          <Link
            href="/contact"
            className="px-6 py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors inline-flex items-center gap-2 shrink-0"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
