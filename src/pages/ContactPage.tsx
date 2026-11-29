import React, { useState } from 'react';
import { SITE_CONFIG } from '../data/site-config';
import { validateBangladeshiPhone } from '../utils/pricing';
import { CheckCircle2, MessageCircle, Mail, Phone, AlertCircle } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getOrganizationSchema } from '../data/seo-config';

export const ContactPage: React.FC = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Please enter your name.');
      return;
    }

    const phoneCheck = validateBangladeshiPhone(phone);
    if (!phoneCheck.valid) {
      setFormError(phoneCheck.error || 'Please enter a valid 11-digit Bangladeshi mobile number.');
      return;
    }

    setPhone(phoneCheck.normalized);
    setSubmitted(true);
  };

  return (
    <div className="pb-28">
      <SEOHead
        title="Contact SAWAH · Direct Inquiries & Framing Support"
        description="Get in touch with SAWAH founders for framing inquiries, custom orders, or photo assistance via WhatsApp, email, or direct message in Dhaka."
        canonicalPath="/contact"
        ogType="website"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Contact Us', path: '/contact' },
        ]}
        jsonLd={getOrganizationSchema()}
      />

      {/* Editorial Header */}
      <section className="pt-10 sm:pt-20 pb-10 sm:pb-14 border-b border-[#DED8CC]">
        <div className="max-w-5xl mx-auto px-4 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>DIRECT INQUIRIES</span>
            <span className="text-[#F15B3B]">/</span>
            <span>CONTACT</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] tracking-tight leading-[1.06]">
            Contact Us Directly
          </h1>
          <p className="mt-4 text-sm sm:text-lg text-[#1F211D]/80 max-w-xl leading-relaxed">
            Handcrafted with care in Dhaka. As an independent founder-led business, we are always available directly to answer questions, discuss custom orders, or assist with your photo uploads.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-9 rounded-[2px] shadow-xs">
              {submitted ? (
                <div className="py-12 text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-[#F15B3B] mx-auto" />
                  <h3 className="font-serif text-2xl font-normal text-[#1F211D]">
                    Message Received
                  </h3>
                  <p className="text-xs text-[#77766C] max-w-sm mx-auto leading-relaxed">
                    Thank you, <strong>{name}</strong>. We will get back to you at <strong>{phone}</strong> promptly.
                  </p>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setFormError(null);
                      setName('');
                      setPhone('');
                      setDimensions('');
                      setMessage('');
                    }}
                    className="mt-4 px-5 py-2.5 bg-[#1F211D] text-white text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4 text-xs" noValidate>
                  <h3 className="font-serif text-2xl font-normal text-[#1F211D] mb-4">
                    Send Us a Message
                  </h3>

                  {formError && (
                    <div
                      role="alert"
                      className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-[2px] flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[#1F211D] font-medium mb-1.5">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Your name"
                        className="w-full bg-white border border-[#DED8CC] px-3.5 py-2.5 text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D]"
                      />
                    </div>

                    <div>
                      <label className="block text-[#1F211D] font-medium mb-1.5">
                        Mobile Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="01712-345678"
                        className="w-full bg-white border border-[#DED8CC] px-3.5 py-2.5 text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#1F211D] font-medium mb-1.5">
                      Subject or Frame Configuration (Optional)
                    </label>
                    <input
                      type="text"
                      value={dimensions}
                      onChange={(e) => setDimensions(e.target.value)}
                      placeholder="e.g. A4 black frame, personal photo query..."
                      className="w-full bg-white border border-[#DED8CC] px-3.5 py-2.5 text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D]"
                    />
                  </div>

                  <div>
                    <label className="block text-[#1F211D] font-medium mb-1.5">
                      Notes or Questions
                    </label>
                    <textarea
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="How can we help with your framing?"
                      className="w-full bg-white border border-[#DED8CC] px-3.5 py-2.5 text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D] resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[48px] py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all cursor-pointer shadow-xs"
                  >
                    Send Message
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Founder Contact Details */}
          <div className="lg:col-span-5 space-y-6 text-xs text-[#77766C]">
            <div>
              <span className="index-label text-[#77766C] block mb-1">
                LOCATION &amp; SERVICE AREA
              </span>
              <h3 className="font-serif text-2xl font-normal text-[#1F211D] mb-2">
                Online-Only in Dhaka
              </h3>
              <p className="leading-relaxed">
                SAWAH is an online-only contemporary picture framing business serving <strong>Dhaka, Bangladesh only</strong>. We do not have a physical shop or showroom.
              </p>
            </div>

            <div className="pt-2 border-t border-[#DED8CC]">
              <span className="index-label text-[#77766C] block mb-1">
                WAYS TO ORDER
              </span>
              <h3 className="font-serif text-2xl font-normal text-[#1F211D] mb-2">
                Order Channels
              </h3>
              <p className="leading-relaxed text-[#1F211D] mb-3">
                Customers can order directly through our website, WhatsApp, Messenger, and Instagram.
              </p>
              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                <a
                  href={SITE_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 bg-white border border-[#DED8CC] hover:border-[#1F211D] text-[#1F211D] transition-colors"
                >
                  Instagram: @sawah.bd ↗
                </a>
                <a
                  href={SITE_CONFIG.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 bg-white border border-[#DED8CC] hover:border-[#1F211D] text-[#1F211D] transition-colors"
                >
                  Facebook Page ↗
                </a>
              </div>
            </div>

            <div className="pt-2 border-t border-[#DED8CC] space-y-2.5">
              <span className="index-label text-[#77766C] block mb-1">
                DIRECT CONTACT
              </span>
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#77766C]" />
                <span className="font-medium text-[#1F211D]">Phone:</span>
                <a href={`tel:${SITE_CONFIG.phoneTel}`} className="text-[#1F211D] font-mono underline underline-offset-2 hover:text-[#F15B3B]">
                  {SITE_CONFIG.phone}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <MessageCircle className="w-3.5 h-3.5 text-[#77766C]" />
                <span className="font-medium text-[#1F211D]">WhatsApp:</span>
                <a href={SITE_CONFIG.whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-[#1F211D] font-mono underline underline-offset-2 hover:text-[#F15B3B]">
                  {SITE_CONFIG.phone}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#77766C]" />
                <span className="font-medium text-[#1F211D]">Email:</span>
                <a href={`mailto:${SITE_CONFIG.email}`} className="text-[#1F211D] underline underline-offset-2 hover:text-[#F15B3B]">
                  {SITE_CONFIG.email}
                </a>
              </p>
            </div>

            <div className="pt-3 flex flex-wrap gap-3">
              <a
                href={SITE_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] hover:bg-[#1F211D] hover:text-white rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-all"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#F15B3B]" />
                <span>Message on WhatsApp</span>
              </a>
              <a
                href={`tel:${SITE_CONFIG.phoneTel}`}
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#DED8CC] bg-white text-[#1F211D] hover:border-[#1F211D] rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-all"
              >
                <Phone className="w-3.5 h-3.5 text-[#77766C]" />
                <span>Call {SITE_CONFIG.phone}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
