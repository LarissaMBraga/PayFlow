import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { createApp } from './app.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    throw new Error('Supabase credentials are missing from .env');
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

const app = createApp({ supabase });

app.listen(PORT, () => {
    console.log(`PayFlow API running at http://localhost:${PORT}`);
});
