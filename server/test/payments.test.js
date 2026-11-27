import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

const samplePayment = {
    id: 'payment_test_123',
    customer_name: 'Maria Silva',
    customer_email: 'maria@example.com',
    cpf: '24971563792',
    description: 'Teste de cobrança',
    amount: 49.90,
    method: 'PIX'
};

function createSupabaseMock({
    selectResult = { data: [], error: null },
    insertResult = { data: samplePayment, error: null },
    deleteOneResult = { data: samplePayment, error: null },
    deleteAllResult = { data: [samplePayment], error: null }
} = {}) {
    return {
        from(table) {
            assert.equal(table, 'payments');

            return {
                select() {
                    return {
                        order: async () => selectResult
                    };
                },
                insert() {
                    return {
                        select() {
                            return {
                                single: async () => insertResult
                            };
                        }
                    };
                },
                delete() {
                    return {
                        eq() {
                            return {
                                select() {
                                    return {
                                        maybeSingle: async () => deleteOneResult
                                    };
                                }
                            };
                        },
                        not() {
                            return {
                                select: async () => deleteAllResult
                            };
                        }
                    };
                }
            };
        }
    };
}

async function startTestServer(supabase) {
    const asaas = {
        createPixCharge: async () => ({
            gatewayPaymentId: 'pay_test_123',
            status: 'PENDING',
            pix: {
                encodedImage: 'test-image',
                payload: 'test-payload',
                expirationDate: '2026-12-01T23:59:59Z'
            }
        })
    };

    const app = createApp({ supabase, asaas });
    const server = app.listen(0);

    await once(server, 'listening');

    return {
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        })
    };
}

test('GET /api/health returns API status', async () => {
    const api = await startTestServer(createSupabaseMock());

    try {
        const response = await fetch(`${api.url}/api/health`);
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.status, 'ok');
    } finally {
        await api.close();
    }
});

test('GET /api/payments returns payment list', async () => {
    const payments = [samplePayment];
    const api = await startTestServer(createSupabaseMock({
        selectResult: { data: payments, error: null }
    }));

    try {
        const response = await fetch(`${api.url}/api/payments`);
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.deepEqual(body.payments, payments);
    } finally {
        await api.close();
    }
});

test('POST /api/payments creates a valid payment', async () => {
    const api = await startTestServer(createSupabaseMock());

    try {
        const response = await fetch(`${api.url}/api/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(samplePayment)
        });

        const body = await response.json();

        assert.equal(response.status, 201);
        assert.equal(body.message, 'Sandbox PIX payment created successfully');
    } finally {
        await api.close();
    }
});

test('POST /api/payments rejects invalid email', async () => {
    const api = await startTestServer(createSupabaseMock());

    try {
        const response = await fetch(`${api.url}/api/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...samplePayment,
                customer_email: 'email-invalido'
            })
        });

        const body = await response.json();

        assert.equal(response.status, 400);
        assert.equal(body.error, 'Invalid payment data');
        assert.ok(body.details.customer_email);
    } finally {
        await api.close();
    }
});

test('POST /api/payments rejects zero and negative amounts', async (t) => {
    for (const amount of [0, -10]) {
        await t.test(`rejects amount ${amount}`, async () => {
            const api = await startTestServer(createSupabaseMock());

            try {
                const response = await fetch(`${api.url}/api/payments`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...samplePayment, amount })
                });

                assert.equal(response.status, 400);
            } finally {
                await api.close();
            }
        });
    }
});

test('GET /api/payments returns 500 when database query fails', async () => {
    const api = await startTestServer(createSupabaseMock({
        selectResult: {
            data: null,
            error: { message: 'Database unavailable' }
        }
    }));

    try {
        const response = await fetch(`${api.url}/api/payments`);
        const body = await response.json();

        assert.equal(response.status, 500);
        assert.equal(body.error, 'Could not fetch payments');
    } finally {
        await api.close();
    }
});

test('POST /api/payments returns 500 when database insert fails', async () => {
    const api = await startTestServer(createSupabaseMock({
        insertResult: {
            data: null,
            error: { message: 'Database unavailable' }
        }
    }));

    try {
        const response = await fetch(`${api.url}/api/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(samplePayment)
        });

        const body = await response.json();

        assert.equal(response.status, 500);
        assert.equal(body.error, 'A cobrança foi criada no Sandbox, mas não foi possível salvar o registro.');
    } finally {
        await api.close();
    }
});

test('POST /api/payments rejects CPF with a format other than 11 digits', async () => {
    const api = await startTestServer(createSupabaseMock());

    try {
        const response = await fetch(`${api.url}/api/payments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...samplePayment,
                cpf: '123456789'
            })
        });

        const body = await response.json();

        assert.equal(response.status, 400);
        assert.ok(body.details.cpf);
    } finally {
        await api.close();
    }
});

test('DELETE /api/payments/:id deletes one transaction', async () => {
    const api = await startTestServer(createSupabaseMock());

    try {
        const response = await fetch(
            `${api.url}/api/payments/${samplePayment.id}`,
            { method: 'DELETE' }
        );
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.message, 'Payment deleted successfully');
        assert.equal(body.payment.id, samplePayment.id);
    } finally {
        await api.close();
    }
});

test('DELETE /api/payments/:id returns 404 when transaction does not exist', async () => {
    const api = await startTestServer(createSupabaseMock({
        deleteOneResult: { data: null, error: null }
    }));

    try {
        const response = await fetch(
            `${api.url}/api/payments/unknown_id`,
            { method: 'DELETE' }
        );
        const body = await response.json();

        assert.equal(response.status, 404);
        assert.equal(body.error, 'Payment not found');
    } finally {
        await api.close();
    }
});

test('DELETE /api/payments clears transaction history', async () => {
    const api = await startTestServer(createSupabaseMock({
        deleteAllResult: {
            data: [samplePayment, { ...samplePayment, id: 'payment_test_456' }],
            error: null
        }
    }));

    try {
        const response = await fetch(`${api.url}/api/payments`, {
            method: 'DELETE'
        });
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.message, 'Payment history cleared successfully');
        assert.equal(body.deletedCount, 2);
    } finally {
        await api.close();
    }
});
