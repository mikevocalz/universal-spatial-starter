import { Buffer } from 'node:buffer';

type Sender = { field: 'MessagingServiceSid' | 'From'; value: string };

export function readDemoTwilio(env: Readonly<Record<string, string | undefined>> = process.env) {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const service = env.TWILIO_MESSAGING_SERVICE_SID?.trim();
  const number = env.TWILIO_FROM_NUMBER?.trim();
  const sender: Sender | undefined = service ? { field: 'MessagingServiceSid', value: service }
    : number ? { field: 'From', value: number } : undefined;
  const apiKey = env.TWILIO_API_KEY?.trim();
  const apiSecret = env.TWILIO_API_SECRET?.trim();
  const token = env.TWILIO_AUTH_TOKEN?.trim();
  if (!accountSid || !sender) return undefined;
  const auth = apiKey && apiSecret ? [apiKey, apiSecret] : token ? [accountSid, token] : undefined;
  if (!auth) return undefined;
  return {
    accountSid, sender,
    authorization: 'Basic ' + Buffer.from(auth.join(':')).toString('base64'),
  };
}
