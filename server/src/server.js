import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    throw new Error('Supabase credentials are missing from .env');
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

app.use(cors({
    origin: 'http://localhost:5173'
}));

app.use(express.json());

app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        message: 'PayFlow API is running'
    });
});

app.get('/api/payments', async (req, res) => {
    const { data, error } = await supabase
        .from('payments')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Supabase query error:', error.message);

        return res.status(500).json({
            error: 'Could not fetch payments'
        });
    }

    return res.status(200).json({
        payments: data
    });
});

app.listen(PORT, () => {
    console.log(`PayFlow API running at http://localhost:${PORT}`);
});
