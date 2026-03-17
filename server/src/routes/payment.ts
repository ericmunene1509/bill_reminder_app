import { Router, Request, Response } from "express";

const router = Router();

// M-Pesa API credentials
const MPESA_CONFIG = {
    consumerKey: process.env.MPESA_CONSUMER_KEY || "your_consumer_key",
    consumerSecret: process.env.MPESA_CONSUMER_SECRET || "your_consumer_secret",
    shortcode: process.env.MPESA_SHORTCODE || "174379",
    passkey: process.env.MPESA_PASSKEY || "your_passkey",
    callbackUrl: process.env.MPESA_CALLBACK_URL || "https://your-domain.com/api/payment/callback",
    environment: process.env.MPESA_ENVIRONMENT || "sandbox",
    demoMode: process.env.MPESA_DEMO_MODE !== "false"
};

// Generate M-Pesa password
function generateMpesaPassword(shortcode: string, passkey: string, timestamp: string): string {
    const data = shortcode + passkey + timestamp;
    return Buffer.from(data).toString('base64');
}

// Get access token from M-Pesa
async function getMpesaAccessToken(): Promise<string> {
    const auth = Buffer.from(`${MPESA_CONFIG.consumerKey}:${MPESA_CONFIG.consumerSecret}`).toString('base64');

    try {
        const response = await fetch('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
            method: 'GET',
            headers: {
                'Authorization': `Basic ${auth}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json() as { access_token: string };
        return data.access_token;
    } catch (error) {
        console.error('Error getting M-Pesa access token:', error);
        throw new Error('Failed to authenticate with M-Pesa');
    }
}

// Initiate STK Push (for Send Money - user confirms with PIN)
async function initiateStkPush(phoneNumber: string, amount: number, accountReference: string, transactionDesc: string) {
    const formattedPhone = phoneNumber.startsWith('0')
        ? '254' + phoneNumber.substring(1)
        : phoneNumber;

    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').substring(0, 14);
    const password = generateMpesaPassword(MPESA_CONFIG.shortcode, MPESA_CONFIG.passkey, timestamp);

    const accessToken = await getMpesaAccessToken();

    const stkPushRequest = {
        BusinessShortCode: MPESA_CONFIG.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline", // For paybill
        Amount: Math.ceil(amount),
        PartyA: formattedPhone,
        PartyB: MPESA_CONFIG.shortcode,
        PhoneNumber: formattedPhone,
        CallBackURL: MPESA_CONFIG.callbackUrl,
        AccountReference: accountReference,
        TransactionDesc: transactionDesc
    };

    const response = await fetch('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(stkPushRequest)
    });

    return response.json();
}

// Process direct payment (for Paybill/Buy Goods - deduct from M-Pesa)
async function processDirectPayment(phoneNumber: string, amount: number, accountReference: string, transactionDesc: string, transactionType: string) {
    const formattedPhone = phoneNumber.startsWith('0')
        ? '254' + phoneNumber.substring(1)
        : phoneNumber;

    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').substring(0, 14);
    const password = generateMpesaPassword(MPESA_CONFIG.shortcode, MPESA_CONFIG.passkey, timestamp);

    const accessToken = await getMpesaAccessToken();

    // Use STK Push for direct payment - user enters PIN to confirm
    const stkPushRequest = {
        BusinessShortCode: MPESA_CONFIG.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: transactionType, // CustomerPayBillOnline or CustomerBuyGoodsOnline
        Amount: Math.ceil(amount),
        PartyA: formattedPhone,
        PartyB: MPESA_CONFIG.shortcode,
        PhoneNumber: formattedPhone,
        CallBackURL: MPESA_CONFIG.callbackUrl,
        AccountReference: accountReference,
        TransactionDesc: transactionDesc
    };

    const response = await fetch('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(stkPushRequest)
    });

    return response.json();
}

// Main payment endpoint
router.post('/stkpush', async (req: Request, res: Response) => {
    try {
        const { phoneNumber, amount, accountReference, transactionDesc, paymentMethod } = req.body;

        if (!phoneNumber || !amount) {
            return res.status(400).json({ error: "Phone number and amount are required" });
        }

        // Demo mode - simulate payment based on method
        if (MPESA_CONFIG.demoMode) {
            console.log(`[DEMO MODE] Processing ${paymentMethod} for ${phoneNumber}, amount: ${amount}`);

            await new Promise(resolve => setTimeout(resolve, 1500));

            let message = "";
            if (paymentMethod === "sendmoney") {
                message = "STK Push sent! Confirm sending money on your phone.";
            } else if (paymentMethod === "paybill") {
                message = "Payment request sent! Confirm payment to business on your phone.";
            } else if (paymentMethod === "buygoods") {
                message = "Payment request sent! Confirm payment to till on your phone.";
            }

            return res.json({
                success: true,
                message: message,
                checkoutRequestId: "demo_" + Date.now(),
                customerMessage: message,
                demoMode: true,
                paymentMethod: paymentMethod
            });
        }

        // Real M-Pesa implementation
        let result: any;

        if (paymentMethod === "sendmoney") {
            // Send Money - STK Push for user to confirm
            result = await initiateStkPush(phoneNumber, amount, accountReference || "SEND_MONEY", transactionDesc || "Send Money");
        } else if (paymentMethod === "paybill") {
            // Paybill - Direct payment (STK Push)
            result = await processDirectPayment(phoneNumber, amount, accountReference || "BILL_PAYMENT", transactionDesc || "Paybill Payment", "CustomerPayBillOnline");
        } else if (paymentMethod === "buygoods") {
            // Buy Goods - Direct payment (STK Push)
            result = await processDirectPayment(phoneNumber, amount, accountReference || "GOODS_PAYMENT", transactionDesc || "Buy Goods Payment", "CustomerBuyGoodsOnline");
        } else {
            // Default to STK Push
            result = await initiateStkPush(phoneNumber, amount, accountReference || "PAYMENT", transactionDesc || "Payment");
        }

        if (result.ResponseCode === "0") {
            res.json({
                success: true,
                message: "Payment initiated successfully",
                checkoutRequestId: result.CheckoutRequestID,
                customerMessage: result.CustomerMessage
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.errorMessage || "Payment failed",
                ResponseCode: result.ResponseCode
            });
        }
    } catch (error) {
        console.error("M-Pesa payment error:", error);
        res.status(500).json({
            success: false,
            error: "Failed to process payment. Please try again."
        });
    }
});

// M-Pesa callback endpoint
router.post('/callback', async (req: Request, res: Response) => {
    try {
        const callbackData = req.body;
        console.log("M-Pesa callback received:", JSON.stringify(callbackData));
        res.json({ success: true });
    } catch (error) {
        console.error("Error processing M-Pesa callback:", error);
        res.status(500).json({ success: false });
    }
});

export default router;
