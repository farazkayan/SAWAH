import React, { useState } from 'react';
import { Link } from '../context/RouterContext';
import { SITE_CONFIG } from '../data/site-config';
import { ChevronDown, ArrowRight, Phone, MessageCircle } from 'lucide-react';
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
    category: 'Frames & Customization',
    items: [
      {
        q: 'What frame sizes and finishes do you offer?',
        a: 'We currently specialize in standard A4 picture frames (210 × 297 mm), available in velvety matte charcoal black and gallery studio satin white finishes, in both portrait and landscape orientations.',
      },
      {
        q: 'Can I frame my own pictures?',
        a: 'Yes. In our Create a Frame Studio, you can choose your frame colour and upload your own digital photograph. SAWAH prints your uploaded picture on glossy photo paper and places it inside the frame, mounted with no extra customization fee.',
      },
      {
        q: 'What photo resolution is recommended for A4 photo printing?',
        a: 'For sharp, gallery-grade A4 photo printing (210 × 297 mm), we recommend an image of at least 2480 × 3508 pixels at 300 DPI. Standard smartphone cameras (12MP or higher) produce files that print crisply at A4 size. You can preview your photo in real time in our Custom Studio.',
      },
      {
        q: 'How are Sawah frames constructed?',
        a: 'Every Sawah frame is handcrafted and assembled with care in Dhaka, featuring shatterproof acrylic front protection as a standard feature at no extra charge, clean contemporary lines, and a pre-installed wall-hanging hook.',
      },
      {
        q: 'Does each frame come with hanging hardware?',
        a: 'Yes. Every frame comes with a pre-installed wall-hanging hook so your frame arrives ready to hang.',
      },
    ],
  },
  {
    category: 'Pricing & Bundles',
    items: [
      {
        q: 'How does Sawah bundle pricing work?',
        a: 'Our pricing model is transparent and simple: your first frame is ৳499, and every additional frame is ৳400. For example: 1 frame is ৳499, 2 frames are ৳899, 3 frames are ৳1,299, 4 frames are ৳1,699, and 5 frames are ৳2,099. The formula is ৳499 + ৳400 for every additional frame. This pricing applies regardless of frame colour or orientation.',
      },
      {
        q: 'Is there an extra fee for custom photo printing?',
        a: 'No. Photo printing on glossy photo paper and placing it inside the frame is completely included. You pay the exact same price whether you order a standard frame or upload your personal photograph.',
      },
      {
        q: 'Can I mix different finishes and orientations in one bundle?',
        a: 'Yes. You can freely combine black, white, portrait, landscape, and custom uploaded photographs. The bundle pricing applies across all frames in your order automatically.',
      },
    ],
  },
  {
    category: 'Delivery & Service Area',
    items: [
      {
        q: 'Where do you deliver and what are the charges?',
        a: 'SAWAH is an online-only contemporary picture framing business serving Dhaka, Bangladesh only. We deliver throughout Dhaka for a flat delivery charge of ৳70. Delivery is charged separately from the product price.',
      },
      {
        q: 'How long does delivery take?',
        a: 'Standard estimated delivery time is 3–5 days (calendar days, not working days). This is an estimate, not a guaranteed deadline. Larger orders or unavoidable circumstances may take longer.',
      },
      {
        q: 'What payment methods do you accept?',
        a: 'We accept Cash on Delivery (COD) only throughout Dhaka. You pay in cash to the courier upon receiving and inspecting your package.',
      },
      {
        q: 'Do you have a physical showroom or shop in Dhaka?',
        a: 'No. SAWAH is an online-only contemporary picture framing business. We do not have a physical shop or showroom. Customers can order easily through our website, WhatsApp, Messenger, and Instagram.',
      },
    ],
  },
  {
    category: 'Replacement Policy & Care',
    items: [
      {
        q: 'What is your replacement policy?',
        a: 'SAWAH offers a full replacement if a frame arrives damaged or if the photo printing is incorrect. Customers must request the replacement within 3 days of receiving the frame.',
      },
      {
        q: 'Why do you use shatterproof acrylic front protection instead of glass?',
        a: 'Every frame includes shatterproof acrylic front protection as a standard feature, at no extra charge. Shatterproof acrylic is impact-resistant, lightweight, and crystal clear. It ensures your frame arrives safely during courier transit across Dhaka and is much safer to hang in your home.',
      },
      {
        q: 'How should I clean and care for my frame?',
        a: 'Gently wipe the acrylic front protection with a dry, clean microfiber cloth. Never use paper towels, coarse cloths, or ammonia-based window cleaners, as these can haze acrylic surfaces. For best longevity, hang away from areas with active humidity or continuous harsh direct sunlight.',
      },
    ],
  },
];

export const FaqPage: React.FC = () => {
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({
    'Frames & Customization-0': true,
    'Pricing & Bundles-0': true,
    'Delivery & Service Area-0': true,
    'Replacement Policy & Care-0': true,
  });

  const toggleItem = (key: string) => {
    setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="pb-28">
      <SEOHead
        title="Frequently Asked Questions · Framing, Delivery & Policy | SAWAH"
        description="Clear answers about SAWAH A4 frames, ৳499 + ৳400 bundle pricing, glossy photo printing, ৳70 Dhaka delivery, Cash on Delivery, and our 3-day replacement policy."
        canonicalPath="/faq"
        ogType="website"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Frequently Asked Questions', path: '/faq' },
        ]}
        jsonLd={getFaqPageSchema(FAQ_DATA.flatMap((c) => c.items))}
      />

      {/* Editorial Header */}
      <section className="pt-10 sm:pt-20 pb-10 sm:pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>QUESTIONS &amp; ANSWERS</span>
            <span className="text-[#F15B3B]">/</span>
            <span>FAQ</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] tracking-tight leading-[1.06]">
            Frequently Asked Questions
          </h1>
          <p className="mt-4 text-sm sm:text-lg text-[#1F211D]/80 max-w-2xl leading-relaxed">
            Everything you need to know about our handcrafted A4 frames, bundle pricing, photo customization, delivery in Dhaka, and 3-day replacement policy.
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
        <div className="border border-[#DED8CC] bg-sage/50 p-5 sm:p-10 flex flex-col sm:flex-row sm:items-baseline justify-between gap-5 sm:gap-6 rounded-[2px]">
          <div className="space-y-1">
            <h3 className="font-serif text-2xl font-normal text-[#1F211D]">
              Have a question that isn&rsquo;t answered here?
            </h3>
            <p className="text-xs text-[#1F211D]/75 max-w-md">
              We are two founders running this business directly. Call or message us at <strong>{SITE_CONFIG.phone}</strong> and we will respond promptly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto sm:shrink-0">
            <a
              href={SITE_CONFIG.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-initial min-h-[44px] px-4 sm:px-5 py-3 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] hover:bg-[#1F211D] hover:text-white rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#F15B3B]" />
              <span>WhatsApp</span>
            </a>

            <Link
              href="/contact"
              className="flex-1 sm:flex-initial min-h-[44px] px-5 sm:px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Contact Page</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
