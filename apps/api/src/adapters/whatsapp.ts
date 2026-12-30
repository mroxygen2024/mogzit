import type { OtpSender } from './ports.js';

export interface WhatsAppConfig {
  accessToken: string;
  phoneNumberId: string;
  templateName: string;
  templateLanguage: string;
  apiVersion: string;
}

const TIMEOUT_MS = 10_000;

/**
 * WhatsApp Business Cloud API with an approved authentication template (copy-code button).
 * Errors carry only status codes: never the code, the number, the token or the response body.
 */
export function whatsAppOtpSender(config: WhatsAppConfig): OtpSender {
  const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;
  return {
    async send({ phone, code }) {
      const parameters = [{ type: 'text', text: code }];
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'template',
          template: {
            name: config.templateName,
            language: { code: config.templateLanguage },
            components: [
              { type: 'body', parameters },
              // Meta names the copy-code button "url" when sending.
              { type: 'button', sub_type: 'url', index: '0', parameters },
            ],
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return;
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: unknown };
      } | null;
      const reason = typeof body?.error?.code === 'number' ? body.error.code : 'unknown';
      throw new Error(`WhatsApp send failed (http ${response.status}, code ${reason})`);
    },
  };
}
