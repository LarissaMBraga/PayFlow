import express from 'express';
import cors from 'cors';
import { z } from 'zod';

const paymentSchema = z.object({
    customer_name: z.string().trim().min(2).max(100),
    customer_email: z.string().trim().email(),
    cpf: z.string().regex(/^\d{11}$/, 'Informe 11 números para o CPF fictício'),
    description: z.string().trim().min(3).max(255),
    amount: z.coerce.number().positive(),
    method: z.enum(['PIX', 'CARD'])
});

export function createApp({ supabase, asaas }) {
    if (!supabase) throw new Error('A Supabase client is required');
    if (!asaas) throw new Error('An Asaas service is required');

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

    app.delete('/api/payments', async (req, res) => {
        const { data, error } = await supabase
            .from('payments')
            .delete()
            .not('id', 'is', null)
            .select();

        if (error) {
            console.error('Supabase delete all error:', error.message);
            return res.status(500).json({ error: 'Could not clear payment history' });
        }

        return res.status(200).json({
            message: 'Payment history cleared successfully',
            deletedCount: data?.length ?? 0
        });
    });

    app.delete('/api/payments/:id', async (req, res) => {
        const { data, error } = await supabase
            .from('payments')
            .delete()
            .eq('id', req.params.id)
            .select()
            .maybeSingle();

        if (error) {
            console.error('Supabase delete payment error:', error.message);
            return res.status(500).json({ error: 'Could not delete payment' });
        }

        if (!data) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        return res.status(200).json({
            message: 'Payment deleted successfully',
            payment: data
        });
    });

    app.post('/api/payments', async (req, res) => {
        const validation = paymentSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                error: 'Invalid payment data',
                details: validation.error.flatten().fieldErrors
            });
        }

        const {
            customer_name,
            customer_email,
            cpf,
            description,
            amount,
            method
        } = validation.data;

        if (method !== 'PIX') {
            return res.status(400).json({
                error: 'Cartão de crédito ainda não está disponível. Utilize PIX.'
            });
        }

        let gatewayResult;

        try {
            gatewayResult = await asaas.createPixCharge({
                customerName: customer_name,
                customerEmail: customer_email,
                cpf,
                description,
                amount
            });
        } catch (error) {
            console.error('Asaas Sandbox error:', error.message);

            return res.status(502).json({
                error: 'Não foi possível criar a cobrança no Asaas Sandbox. Confira os dados fictícios e tente novamente.'
            });
        }

        const paymentRecord = {
            customer_name,
            customer_email,
            description,
            amount,
            method: 'PIX',
            status: 'pending',
            gateway: 'asaas',
            gateway_payment_id: gatewayResult.gatewayPaymentId
        };

        const { data, error } = await supabase
            .from('payments')
            .insert([paymentRecord])
            .select()
            .single();

        if (error) {
            console.error(
                'Supabase insert error after gateway creation:',
                error.message,
                'Gateway payment:',
                gatewayResult.gatewayPaymentId
            );

            return res.status(500).json({
                error: 'A cobrança foi criada no Sandbox, mas não foi possível salvar o registro.'
            });
        }

        return res.status(201).json({
            message: 'Sandbox PIX payment created successfully',
            payment: data,
            pix: {
                encodedImage: gatewayResult.pix.encodedImage,
                payload: gatewayResult.pix.payload,
                expirationDate: gatewayResult.pix.expirationDate
            }
        });
    });

    return app;
}
