import express from 'express';
import cors from 'cors';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const paymentSchema = z.object({
    customer_name: z.string().trim().min(2).max(100),
    customer_email: z.string().trim().email(),
    cpf: z.string().regex(/^\d{11}$/, 'Informe 11 números para o CPF fictício'),
    description: z.string().trim().min(3).max(255),
    amount: z.coerce.number().positive(),
    method: z.enum(['PIX', 'CARD'])
});

function isValidWebhookToken(receivedToken, expectedToken) {
    if (!receivedToken || !expectedToken) return false;

    const received = Buffer.from(receivedToken);
    const expected = Buffer.from(expectedToken);

    return received.length === expected.length &&
        timingSafeEqual(received, expected);
}

export function createApp({ supabase, asaas, webhookToken }) {
    if (!supabase) throw new Error('A Supabase client is required');
    if (!asaas) throw new Error('An Asaas service is required');

    const app = express();

    const allowedOrigins = new Set([
        'http://localhost:5173',
        'https://larissambraga.github.io'
    ]);

    app.use(cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.has(origin)) {
                return callback(null, true);
            }

            return callback(null, false);
        }
    }));
    app.use(express.json());

    app.get('/api/health', (req, res) => {
        return res.status(200).json({
            status: 'ok',
            message: 'PayFlow API is running'
        });
    });

    app.get('/api/gateway/status', async (req, res) => {
        try {
            await asaas.checkConnection();

            return res.status(200).json({
                connected: true,
                provider: 'Asaas Sandbox',
                message: 'Asaas Sandbox conectado'
            });
        } catch (error) {
            console.error('Asaas connection check failed:', error.message);

            return res.status(503).json({
                connected: false,
                provider: 'Asaas Sandbox',
                message: 'Não foi possível conectar ao Asaas Sandbox.'
            });
        }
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

    app.post('/api/webhooks/asaas', async (req, res) => {
        if (!webhookToken) {
            return res.status(503).json({
                error: 'Asaas webhook is not configured'
            });
        }

        const receivedToken = req.get('asaas-access-token');

        if (!isValidWebhookToken(receivedToken, webhookToken)) {
            return res.status(401).json({ error: 'Invalid webhook token' });
        }

        const { event, checkout } = req.body || {};

        const statusByEvent = {
            CHECKOUT_PAID: 'approved',
            CHECKOUT_CANCELED: 'cancelled',
            CHECKOUT_EXPIRED: 'failed'
        };

        const nextStatus = statusByEvent[event];

        if (!nextStatus) {
            return res.status(200).json({
                received: true,
                ignored: true
            });
        }

        if (!checkout?.id) {
            return res.status(400).json({
                error: 'Checkout ID is required'
            });
        }

        const { data, error } = await supabase
            .from('payments')
            .update({ status: nextStatus })
            .eq('gateway_payment_id', checkout.id)
            .eq('method', 'CARD')
            .eq('status', 'pending')
            .select()
            .maybeSingle();

        if (error) {
            console.error('Asaas webhook database error:', error.message);
            return res.status(500).json({
                error: 'Could not update payment status'
            });
        }

        return res.status(200).json({
            received: true,
            updated: Boolean(data)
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

        let gatewayResult;

        try {
            if (method === 'PIX') {
                gatewayResult = await asaas.createPixCharge({
                    customerName: customer_name,
                    customerEmail: customer_email,
                    cpf,
                    description,
                    amount
                });
            } else {
                gatewayResult = await asaas.createCardCheckout({
                    customerName: customer_name,
                    customerEmail: customer_email,
                    cpf,
                    description,
                    amount
                });
            }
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
            method,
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

        if (method === 'CARD') {
            return res.status(201).json({
                message: 'Sandbox card checkout created successfully',
                payment: data,
                checkoutUrl: gatewayResult.checkoutUrl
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