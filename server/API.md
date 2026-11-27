# PayFlow API Documentation

## Overview

The PayFlow API is a REST API built with Node.js and Express. It manages payment records and uses Supabase as its database.

Current functionality:
- Check API availability.
- List registered payments.
- Create payment records.
- Validate payment data using Zod.
- Handle database errors.

Note: The payment gateway integration is not implemented yet. Creating a payment currently stores a record with pending status; it does not process an actual payment.

## Base URL

Local development:

http://localhost:3000

## Endpoints

### GET /api/health

Checks whether the API is running.

Successful response: 200 OK

    {
      "status": "ok",
      "message": "PayFlow API is running"
    }

### GET /api/payments

Returns all payment records, ordered by creation date, newest first.

Successful response: 200 OK

    {
      "payments": [
        {
          "id": "00000000-0000-4000-8000-000000000001",
          "customer_name": "Maria Silva",
          "customer_email": "maria@example.com",
          "description": "Website development",
          "amount": 250,
          "currency": "BRL",
          "method": "PIX",
          "status": "pending",
          "gateway": null,
          "gateway_payment_id": null,
          "created_at": "2026-11-27T12:00:00.000Z",
          "updated_at": "2026-11-27T12:00:00.000Z"
        }
      ]
    }

Error response: 500 Internal Server Error

    {
      "error": "Could not fetch payments"
    }

### POST /api/payments

Creates a payment record in the database.

Request headers:

    Content-Type: application/json

Request body:

    {
      "customer_name": "Maria Silva",
      "customer_email": "maria@example.com",
      "description": "Website development",
      "amount": 250,
      "method": "PIX"
    }

#### Request fields

| Field | Type | Required | Validation |
|---|---|---|---|
| customer_name | string | Yes | 2 to 100 characters |
| customer_email | string | Yes | Valid email |
| description | string | Yes | 3 to 255 characters |
| amount | number | Yes | Must be positive |
| method | string | Yes | PIX or CARD |

Successful response: 201 Created

    {
      "message": "Payment created successfully",
      "payment": {
        "id": "00000000-0000-4000-8000-000000000001",
        "customer_name": "Maria Silva",
        "customer_email": "maria@example.com",
        "description": "Website development",
        "amount": 250,
        "currency": "BRL",
        "method": "PIX",
        "status": "pending"
      }
    }

Validation error: 400 Bad Request

    {
      "error": "Invalid payment data",
      "details": {
        "customer_email": [
          "Invalid email"
        ]
      }
    }

Database error: 500 Internal Server Error

    {
      "error": "Could not create payment"
    }

## HTTP Status Codes

| Status | Description |
|---|---|
| 200 | Request completed successfully |
| 201 | Payment record created |
| 400 | Invalid request data |
| 500 | Internal server or database error |

## Validation and Error Handling

Payment data is validated using Zod before database operations.

The API rejects invalid requests with status 400 and returns field-specific validation details.

Database errors are logged on the server. The API returns a generic error message to the client.

## Environment Variables

Create a .env file inside the server directory:

    SUPABASE_URL=your_supabase_project_url
    SUPABASE_SECRET_KEY=your_supabase_secret_key
    PORT=3000

Never expose the Supabase secret key in frontend code or commit it to Git.

## Local Setup

Install dependencies:

    cd server
    npm install

Start the development server:

    npm run dev

Run automated tests:

    npm test

The API will be available at:

    http://localhost:3000

## Current Limitations

- Authentication is not implemented.
- Payment records are persisted in Supabase.
- No external payment gateway is connected yet.
- PIX and CARD are payment method selections, not completed transactions.
- Payment confirmation and webhook handling are not implemented.

## Technologies

- Node.js
- Express
- Supabase
- PostgreSQL
- Zod
- Node.js built-in test runner

---

PayFlow API Documentation
