import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { createApp } from './app.js';
import { createAsaasService } from './asaas.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    throw new Error('Supabase credentials are missing from .env');
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

const asaas = createAsaasService({
    apiKey: process.env.ASAAS_API_KEY,
    baseUrl: process.env.ASAAS_BASE_URL
});

const app = createApp({ supabase, asaas });

app.listen(PORT, () => {
    console.log(`PayFlow API running at http://localhost:${PORT}`);
    console.log('Payment gateway: Asaas Sandbox');
});
