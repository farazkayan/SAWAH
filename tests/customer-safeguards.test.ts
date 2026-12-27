import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createRequestKey } from '../src/utils/request-key';
import { buildContactLinks } from '../src/utils/contact-message';
import { clearUploadSession, readUploadSession, saveUploadSession } from '../src/utils/upload-session';
import { SITE_CONFIG } from '../src/data/site-config';

describe('Checkout request key', () => {
  it('is different every time and carries enough randomness', () => {
    const keys = new Set(Array.from({ length: 500 }, () => createRequestKey('sw_checkout')));
    assert.equal(keys.size, 500);
    for (const key of keys) assert.match(key, /^sw_checkout_[0-9a-f-]{32,36}$/);
  });
});

describe('Contact form links', () => {
  it('carry the whole message, including characters that would break a URL', () => {
    const message = 'Is ৳499 for 1 & free over ৳5,000?\nAsk me #1 + more';
    const links = buildContactLinks({ name: ' Rahim ', message });

    const whatsapp = new URL(links.whatsapp);
    assert.ok(links.whatsapp.startsWith(SITE_CONFIG.whatsappUrl));
    assert.equal(whatsapp.searchParams.get('text'), `Hi SAWAH, this is Rahim.\n\n${message}`);

    const email = new URL(links.email);
    assert.equal(email.pathname, SITE_CONFIG.email);
    assert.equal(decodeURIComponent(email.search.split('&body=')[1]), `Hi SAWAH, this is Rahim.\n\n${message}`);
  });

  it('cannot be used to add recipients or headers to the email', () => {
    const { email } = buildContactLinks({ name: 'x&bcc=evil@example.com', message: 'hi\r\nBcc: evil@example.com' });
    const params = email.split('?')[1].split('&').map((p) => p.split('=')[0]);
    assert.deepEqual(params, ['subject', 'body']);
  });
});

describe('Photo upload session', () => {
  beforeEach(() => clearUploadSession());

  it('is reused while valid', () => {
    saveUploadSession('token-a', new Date(Date.now() + 30 * 60_000).toISOString());
    assert.equal(readUploadSession(), 'token-a');
  });

  it('is not reused once it has expired or is about to', () => {
    saveUploadSession('token-b', new Date(Date.now() + 20_000).toISOString());
    assert.equal(readUploadSession(), null);
  });

  it('is forgotten on sign-out', () => {
    saveUploadSession('token-c');
    clearUploadSession();
    assert.equal(readUploadSession(), null);
  });
});
