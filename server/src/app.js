import express from 'express';
import cors from 'cors';
import { z } from 'zod';

const paymentSchema = z.object({
    customer_name: z.string().trim().min(2).max(100),
    customer_email: z.string().trim().email(),
    description: z.string().trim().min(3).max(255),
    amount: z.coerce.number().positive(),
    method: z.enum(['PIX', 'CARD'])
});

export function createApp({ supabase }) {
    if (!supabase) throw new Error('A Supabase client is required');

    const app = express();

    app.use(cors({ origin: 'http://localhost:5173' }));
    app.use(express.json());

    app.get('/api/health', (req, res) => {
        return res.status(200).json({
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
            return res.status(500).json({ error: 'Could not fetch payments' });
        }

        return res.status(200).json({ payments: data });
    });

    app.post('/api/payments', async (req, res) => {
        const validation = paymentSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                error: 'Invalid payment data',
                details: validation.error.flatten().fieldErrors
            });
        }

        const { data, error } = await supabase
            .from('payments')
            .insert([validation.data])
            .select()
            .single();

        if (error) {
            console.error('Supabase insert error:', error.message);
            return res.status(500).json({ error: 'Could not create payment' });
        }

        return res.status(201).json({
            message: 'Payment created successfully',
            payment: data
        });
    });

    return app;
}
