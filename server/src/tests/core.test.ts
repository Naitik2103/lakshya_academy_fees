import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { FeeStatus } from '@prisma/client';
import { computeFeeLedger } from '../services/feeCalculator.js';
import {
  generateRazorpaySignature,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpayService.js';
import { env } from '../config/env.js';

describe('Fee Ledger Calculator', () => {
  it('computes Remaining Fees = Total + Additional - Discounts - Verified Payments', () => {
    const res = computeFeeLedger({
      baseAmount: 145000,
      additionalCharges: 1500,
      discountAmount: 10000,
      scholarshipAmount: 5000,
      lateFeeAmount: 0,
      verifiedPaymentsTotal: 70000,
      dueDate: new Date('2026-12-25'),
      now: new Date('2026-11-29'),
    });

    expect(res.totalPayable).toBe(131500);
    expect(res.paidAmount).toBe(70000);
    expect(res.remainingAmount).toBe(61500);
    expect(res.status).toBe(FeeStatus.PARTIAL);
  });

  it('marks fee PAID when remaining reaches 0', () => {
    const res = computeFeeLedger({
      baseAmount: 68000,
      additionalCharges: 0,
      discountAmount: 5000,
      verifiedPaymentsTotal: 63000,
      dueDate: new Date('2026-11-01'),
      now: new Date('2026-11-29'),
    });

    expect(res.remainingAmount).toBe(0);
    expect(res.status).toBe(FeeStatus.PAID);
  });

  it('marks fee OVERDUE when past due date with positive balance', () => {
    const res = computeFeeLedger({
      baseAmount: 76000,
      additionalCharges: 500,
      discountAmount: 0,
      verifiedPaymentsTotal: 25000,
      dueDate: new Date('2026-11-10'),
      now: new Date('2026-11-29'),
    });

    expect(res.remainingAmount).toBe(51500);
    expect(res.status).toBe(FeeStatus.OVERDUE);
  });

  it('marks fee PENDING when no payments made and due date is in future', () => {
    const res = computeFeeLedger({
      baseAmount: 50000,
      additionalCharges: 0,
      discountAmount: 0,
      verifiedPaymentsTotal: 0,
      dueDate: new Date('2026-12-20'),
      now: new Date('2026-11-29'),
    });

    expect(res.status).toBe(FeeStatus.PENDING);
  });
});

describe('Razorpay HMAC Signature & Webhook Verification', () => {
  it('accepts valid HMAC-SHA256 signature and rejects tampered signatures', () => {
    const orderId = 'order_test_123456';
    const paymentId = 'pay_test_abcdef';
    const validSig = generateRazorpaySignature(orderId, paymentId);

    expect(verifyRazorpaySignature({ orderId, paymentId, signature: validSig })).toBe(true);
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: 'tampered_sig' })).toBe(false);
    expect(verifyRazorpaySignature({ orderId: 'order_other', paymentId, signature: validSig })).toBe(false);
  });

  it('verifies webhook payload HMAC signature', () => {
    const rawBody = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1' } } } });
    const sig = crypto.createHmac('sha256', env.razorpayWebhookSecret).update(rawBody).digest('hex');

    expect(verifyRazorpayWebhookSignature(rawBody, sig)).toBe(true);
    expect(verifyRazorpayWebhookSignature(rawBody, 'invalid_webhook_sig')).toBe(false);
  });
});
