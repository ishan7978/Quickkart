import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../middleware/errorHandler';

export type SmsMode = 'disabled' | 'demo' | 'twilio';

/** The mode actually in effect (demo is refused in production unless explicitly allowed). */
export function getSmsMode(): SmsMode {
  if (env.SMS_PROVIDER === 'demo' && env.NODE_ENV === 'production' && !env.SMS_DEMO_ALLOW_IN_PRODUCTION) {
    return 'disabled';
  }
  if (env.SMS_PROVIDER === 'twilio' && !(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER)) {
    return 'disabled';
  }
  return env.SMS_PROVIDER;
}

/**
 * Sends the OTP text message. Returns true if a real SMS went out.
 * In demo mode nothing is sent (the caller hands the code to the app instead).
 */
export async function sendOtpSms(phone: string, code: string): Promise<boolean> {
  const mode = getSmsMode();
  if (mode === 'disabled') {
    throw new AppError(
      'Mobile-number login is not available: no SMS provider is configured on this server.',
      503,
      'SMS_NOT_CONFIGURED'
    );
  }
  if (mode === 'demo') {
    logger.warn({ phone }, 'SMS demo mode: OTP NOT sent by SMS (returned to the app instead)');
    return false;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);
  try {
    const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        To: phone,
        From: env.TWILIO_FROM_NUMBER,
        Body: `${code} is your QuickKart verification code. It expires in ${env.OTP_TTL_MINUTES} minutes. Do not share it.`
      }).toString(),
      signal: controller.signal
    });
    if (!res.ok) {
      logger.error({ status: res.status, body: (await res.text().catch(() => '')).slice(0, 300) }, 'Twilio SMS failed');
      throw new AppError('Could not send the SMS code. Please try again.', 502, 'SMS_SEND_FAILED');
    }
    return true;
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error({ err }, 'Twilio request failed');
    throw new AppError('Could not send the SMS code. Please try again.', 502, 'SMS_SEND_FAILED');
  } finally {
    clearTimeout(timeoutId);
  }
}
