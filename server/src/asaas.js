export function createAsaasService({
    apiKey,
    baseUrl,
    clientUrl = 'http://localhost:5173',
    fetchImpl = fetch
}) {
    if (!apiKey || !apiKey.startsWith('$aact_hmlg_')) {
        throw new Error('A valid Asaas Sandbox API key is required');
    }

    if (!baseUrl || !baseUrl.startsWith('https://api-sandbox.asaas.com/')) {
        throw new Error('Only the Asaas Sandbox API is allowed');
    }

    const frontendUrl = clientUrl.replace(/\/+$/, '');

    async function request(path, options = {}) {
        const response = await fetchImpl(`${baseUrl}${path}`, {
            ...options,
            headers: {
                access_token: apiKey,
                'Content-Type': 'application/json',
                'User-Agent': 'PayFlow-Sandbox',
                ...options.headers
            }
        });

        const body = await response.json();

        if (!response.ok) {
            const message = body.errors?.[0]?.description ||
                'Asaas Sandbox request failed';

            throw new Error(message);
        }

        return body;
    }

    async function createPixCharge({
        customerName,
        customerEmail,
        cpf,
        description,
        amount
    }) {
        const customer = await request('/customers', {
            method: 'POST',
            body: JSON.stringify({
                name: customerName,
                email: customerEmail,
                cpfCnpj: cpf,
                notificationDisabled: true
            })
        });

        const dueDate = new Date(Date.now() + 86400000)
            .toISOString()
            .slice(0, 10);

        const payment = await request('/payments', {
            method: 'POST',
            body: JSON.stringify({
                customer: customer.id,
                billingType: 'PIX',
                value: amount,
                dueDate,
                description
            })
        });

        const pix = await request(
            `/payments/${encodeURIComponent(payment.id)}/pixQrCode`
        );

        return {
            gatewayPaymentId: payment.id,
            status: payment.status,
            pix
        };
    }

    async function createCardCheckout({
        customerName,
        customerEmail,
        cpf,
        description,
        amount
    }) {
        const checkout = await request('/checkouts', {
            method: 'POST',
            body: JSON.stringify({
                billingTypes: ['CREDIT_CARD'],
                chargeTypes: ['DETACHED'],
                minutesToExpire: 60,
                callback: {
                    successUrl: `${frontendUrl}/?payment=success`,
                    cancelUrl: `${frontendUrl}/?payment=cancelled`,
                    expiredUrl: `${frontendUrl}/?payment=expired`
                },
                items: [{
                    name: description,
                    quantity: 1,
                    value: amount
                }],
                customerData: {
                    name: customerName,
                    email: customerEmail,
                    cpfCnpj: cpf
                }
            })
        });

        return {
            gatewayPaymentId: checkout.id,
            checkoutUrl: `https://asaas.com/checkoutSession/show?id=${encodeURIComponent(checkout.id)}`
        };
    }

    async function checkConnection() {
        return request('/myAccount/accountNumber');
    }

    return {
        createPixCharge,
        createCardCheckout,
        checkConnection
    };
}