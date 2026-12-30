import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  appUrl: (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  tz: process.env.TZ || 'Asia/Jakarta',

  r2: {
    accountId: process.env.R2_ACCOUNT_ID || '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucketName: process.env.R2_BUCKET_NAME || 'nara-receipts',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  },

  fonnte: {
    token: process.env.FONNTE_TOKEN || '',
    url: process.env.FONNTE_URL || 'https://api.fonnte.com/send',
    allowedGroupId: process.env.FONNTE_ALLOWED_GROUP_ID || '',
    dailyCommandLimit: Number(process.env.WHATSAPP_COMMAND_DAILY_LIMIT || 10),
  },

  kasSpreadsheet: {
    webhookUrl: process.env.KAS_SPREADSHEET_WEBHOOK_URL || '',
    publicUrl: process.env.KAS_SPREADSHEET_PUBLIC_URL || '',
    autoSync: (process.env.KAS_SPREADSHEET_AUTO_SYNC ?? 'true').toLowerCase() !== 'false',
    secret: process.env.KAS_SPREADSHEET_SECRET || '',
  },

  swagger: {
    user: process.env.SWAGGER_USER || 'admin',
    password: process.env.SWAGGER_PASSWORD || 'secret',
  },

  cronSecret: process.env.CRON_SECRET || '',
} as const;
