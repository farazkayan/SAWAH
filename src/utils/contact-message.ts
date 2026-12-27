import { SITE_CONFIG } from '../data/site-config';

/** Links that open WhatsApp or an email app with the customer's message already written. */
export function buildContactLinks(input: { name: string; message: string }): { whatsapp: string; email: string } {
  const name = input.name.trim();
  const message = input.message.trim();
  const body = name ? `Hi SAWAH, this is ${name}.\n\n${message}` : message;
  const subject = name ? `Message from ${name}` : 'Message for SAWAH';
  return {
    whatsapp: `${SITE_CONFIG.whatsappUrl}?text=${encodeURIComponent(body)}`,
    email: `mailto:${SITE_CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}
