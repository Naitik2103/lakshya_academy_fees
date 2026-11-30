import dotenv from 'dotenv';
dotenv.config();

const DEV_JWT_FALLBACK = 'lakshya-academy-dev-jwt-secret-change-in-production-2026';

function parseAllowedOrigins(): string[] {
  const raw = [process.env.CLIENT_URL, process.env.FRONTEND_URL, process.env.CORS_ORIGINS]
    .filter(Boolean)
    .join(',');

  const list = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (process.env.NODE_ENV !== 'production') {
    list.push(
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:4173',
      'http://127.0.0.1:4173'
    );
  } else if (list.length === 0) {
    list.push('http://localhost:5173');
  }

  return Array.from(new Set(list));
}

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || DEV_JWT_FALLBACK;

if (nodeEnv === 'production') {
  if (!process.env.DATABASE_URL) {
    throw new Error('Missing required environment variable: DATABASE_URL');
  }
  if (!process.env.JWT_SECRET || jwtSecret === DEV_JWT_FALLBACK) {
    throw new Error('Missing or insecure JWT_SECRET in production environment');
  }
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientUrl: parseAllowedOrigins()[0],
  allowedOrigins: parseAllowedOrigins(),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_lakshya_demo',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || 'lakshya_test_secret_key_2026',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'lakshya_webhook_secret_2026',
  razorpayMode: (process.env.RAZORPAY_MODE || 'test') as 'test' | 'live',
};
