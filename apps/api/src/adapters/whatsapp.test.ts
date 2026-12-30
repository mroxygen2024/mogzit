import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../config/env.js';
import { testEnv } from '../test-env.js';
import { whatsAppOtpSender } from './whatsapp.js';

const config = {
  accessToken: 'synthetic-token',
  phoneNumberId: '100000000000000',
  templateName: 'synthetic_otp',
  templateLanguage: 'en',
  apiVersion: 'v27.0',
};
const message = { phone: '+251911000000', code: '042317' };

afterEach(() => vi.unstubAllGlobals());

describe('WhatsApp OTP sender (AUTH-02)', () => {
  it('sends the approved authentication template', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await whatsAppOtpSender(config).send(message);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://graph.facebook.com/v27.0/100000000000000/messages');
    expect(init.headers.authorization).toBe('Bearer synthetic-token');
    const parameters = [{ type: 'text', text: '042317' }];
    expect(JSON.parse(init.body)).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '+251911000000',
      type: 'template',
      template: {
        name: 'synthetic_otp',
        language: { code: 'en' },
        components: [
          { type: 'body', parameters },
          { type: 'button', sub_type: 'url', index: '0', parameters },
        ],
      },
    });
  });

  it('reports a rejection without the code, number, token or provider text', async () => {
    const body = { error: { code: 132001, message: 'to +251911000000 code 042317' } };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 404 })),
    );
    await expect(whatsAppOtpSender(config).send(message)).rejects.toThrow(
      /^WhatsApp send failed \(http 404, code 132001\)$/,
    );
  });
});

describe('WhatsApp configuration', () => {
  const credentials = {
    WHATSAPP_ACCESS_TOKEN: 'synthetic-token',
    WHATSAPP_PHONE_NUMBER_ID: '100000000000000',
    WHATSAPP_TEMPLATE_NAME: 'synthetic_otp',
  };

  it('lets the mock run with empty credentials', () => {
    expect(() => loadEnv({ ...testEnv, WHATSAPP_ACCESS_TOKEN: '' })).not.toThrow();
  });

  it('requires every credential once WhatsApp is selected', () => {
    const source = { ...testEnv, OTP_PROVIDER: 'whatsapp' };
    for (const name of Object.keys(credentials)) {
      expect(() => loadEnv(source)).toThrow(name);
    }
    expect(loadEnv({ ...source, ...credentials })).toMatchObject({
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
      WHATSAPP_API_VERSION: 'v27.0',
    });
  });
});
