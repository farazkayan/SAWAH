import React, { useState } from 'react';
import { SITE_CONFIG } from '../data/site-config';
import { AlertCircle, ArrowUpRight, Mail, MessageCircle, Phone } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getOrganizationSchema } from '../data/seo-config';
import { buildContactLinks } from '../utils/contact-message';

const FIELD_CLASS =
  'w-full min-h-[48px] bg-white border border-[#DED8CC] px-3.5 py-3 text-base text-[#1F211D] placeholder:text-[#6B695E] rounded-[2px] focus:outline-hidden focus:border-[#1F211D]';

type Channel = 'whatsapp' | 'email';

export const ContactPage: React.FC = () => {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ name?: string; message?: string }>({});
  const [openedChannel, setOpenedChannel] = useState<Channel | null>(null);

  const links = buildContactLinks({ name, message });

  const send = (channel: Channel) => {
    const nextErrors = {
      name: name.trim() ? undefined : 'Please add your name.',
      message: message.trim() ? undefined : 'Please write your question.',
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.message) {
      document.getElementById(nextErrors.name ? 'contact-name' : 'contact-message')?.focus();
      return;
    }

    if (channel === 'whatsapp') {
      window.open(links.whatsapp, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = links.email;
    }
    setOpenedChannel(channel);
  };

  return (
    <div className="pb-20 sm:pb-28">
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

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 sm:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Who you reach, and the fastest ways to reach them */}
          <div className="lg:col-span-5">
            <h1 className="font-serif text-4xl sm:text-6xl font-normal text-[#1F211D] tracking-tight leading-[1.04]">
              Talk to the founders.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#1F211D]/80 leading-relaxed">
              Ask about an order, a photo or a frame. The two of us answer every message.
            </p>

            <ul className="mt-8 border-t border-[#DED8CC]">
              {[
                { icon: MessageCircle, label: 'WhatsApp', value: SITE_CONFIG.phone, href: SITE_CONFIG.whatsappUrl, external: true },
                { icon: Phone, label: 'Call', value: SITE_CONFIG.phone, href: `tel:${SITE_CONFIG.phoneTel}`, external: false },
                { icon: Mail, label: 'Email', value: SITE_CONFIG.email, href: `mailto:${SITE_CONFIG.email}`, external: false },
              ].map(({ icon: Icon, label, value, href, external }) => (
                <li key={label} className="border-b border-[#DED8CC]">
                  <a
                    href={href}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="group flex items-center gap-4 min-h-[64px] py-3 text-[#1F211D] hover:text-[#B93A1F] transition-colors"
                  >
                    <Icon className="w-5 h-5 shrink-0 stroke-[1.5]" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm text-[#6B695E]">{label}</span>
                      <span className="block text-base font-semibold break-words">{value}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-sm text-[#6B695E] leading-relaxed">
              We work online and deliver across Dhaka, so there is no showroom to visit. You can also find us on{' '}
              <a
                href={SITE_CONFIG.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1F211D] underline underline-offset-4 hover:text-[#B93A1F]"
              >
                Instagram
              </a>{' '}
              and{' '}
              <a
                href={SITE_CONFIG.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1F211D] underline underline-offset-4 hover:text-[#B93A1F]"
              >
                Facebook
              </a>
              .
            </p>
          </div>

          {/* Message composer: hands the text to WhatsApp or the customer's email app */}
          <div className="lg:col-span-7">
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                send('whatsapp');
              }}
              className="border border-[#DED8CC] bg-[#FAF8F5] p-5 sm:p-9 rounded-[2px] space-y-5"
            >
              <div>
                <h2 className="font-serif text-3xl font-normal text-[#1F211D]">Write your message</h2>
                <p className="mt-1.5 text-sm text-[#6B695E] leading-relaxed">
                  We open WhatsApp or your email app with the message filled in. You press send there.
                </p>
              </div>

              <div>
                <label htmlFor="contact-name" className="block text-sm font-medium text-[#1F211D] mb-1.5">
                  Your name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  className={FIELD_CLASS}
                />
                {errors.name && <FieldError id="contact-name-error">{errors.name}</FieldError>}
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-[#1F211D] mb-1.5">
                  How can we help?
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                  }}
                  placeholder="If it is about an order, include the number, such as SW-0042."
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  className={`${FIELD_CLASS} resize-y`}
                />
                {errors.message && <FieldError id="contact-message-error">{errors.message}</FieldError>}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  className="flex-1 min-h-[52px] px-5 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] hover:bg-[#1F211D]/90 active:translate-y-[1px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Continue in WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => send('email')}
                  className="flex-1 min-h-[52px] px-5 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-sm font-semibold rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] active:translate-y-[1px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Use email instead</span>
                </button>
              </div>

              <div aria-live="polite">
                {openedChannel && (
                  <p className="border-t border-[#DED8CC] pt-4 text-sm text-[#1F211D] leading-relaxed">
                    Your message is ready in {openedChannel === 'whatsapp' ? 'WhatsApp' : 'your email app'}. Press send there to reach us. Nothing opened?{' '}
                    <a
                      href={openedChannel === 'whatsapp' ? links.whatsapp : links.email}
                      {...(openedChannel === 'whatsapp' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="font-semibold underline underline-offset-4 hover:text-[#B93A1F] inline-flex items-center gap-0.5"
                    >
                      Open it again
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </p>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

const FieldError: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <p id={id} className="mt-1.5 text-sm text-red-700 flex items-center gap-1.5">
    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
    {children}
  </p>
);
