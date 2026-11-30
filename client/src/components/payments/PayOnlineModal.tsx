import { useState } from 'react';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone, Landmark } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { cn, formatInr } from '../../lib/utils';
import { Button, FieldLabel, Input, Modal } from '../ui/Primitives';
import { useToast } from '../ui/Toast';

interface PayOnlineModalProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  feeAssignmentId: string;
  feeTitle: string;
  remainingAmount: number;
  onSuccess: (receiptId?: string) => void;
}

interface OrderResponse {
  transactionId: string;
  orderId: string;
  amountPaise: number;
  amountInr: number;
  currency: string;
  keyId: string;
  mode: 'test' | 'live';
  testSimulation?: {
    simulatedPaymentId: string;
    simulatedSignature: string;
  };
}

export function PayOnlineModal({
  open,
  onClose,
  studentId,
  studentName,
  feeAssignmentId,
  feeTitle,
  remainingAmount,
  onSuccess,
}: PayOnlineModalProps) {
  const [amount, setAmount] = useState(String(remainingAmount));
  const [channel, setChannel] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [step, setStep] = useState<'amount' | 'checkout' | 'done'>('amount');
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [receiptNo, setReceiptNo] = useState<string>('');
  const [receiptId, setReceiptId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const numericAmount = Number(amount || 0);

  const handleCreateOrder = async () => {
    if (numericAmount <= 0 || numericAmount > remainingAmount) {
      toast({
        title: 'Invalid payment amount',
        description: `Enter an amount between ₹1 and ${formatInr(remainingAmount)}.`,
        variant: 'error',
      });
      return;
    }

    setBusy(true);
    try {
      const created = await apiRequest<OrderResponse>('/payments/razorpay/order', {
        method: 'POST',
        body: JSON.stringify({
          studentId,
          feeAssignmentId,
          amount: numericAmount,
        }),
      });
      setOrder(created);
      setStep('checkout');
    } catch (err) {
      toast({
        title: 'Could not initialize payment order',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCompletePayment = async () => {
    if (!order) return;
    setBusy(true);
    try {
      if (order.mode === 'test' && order.testSimulation) {
        // Test mode still executes genuine backend HMAC-SHA256 verification before marking paid
        const res = await apiRequest<{
          verified: boolean;
          receipt?: { id: string; receiptNumber: string };
        }>('/payments/razorpay/verify', {
          method: 'POST',
          body: JSON.stringify({
            orderId: order.orderId,
            paymentId: order.testSimulation.simulatedPaymentId,
            signature: order.testSimulation.simulatedSignature,
            methodDetail: channel,
          }),
        });
        setReceiptNo(res.receipt?.receiptNumber || '');
        setReceiptId(res.receipt?.id);
        setStep('done');
        toast({
          title: 'Payment verified & receipt generated',
          description: res.receipt ? `Receipt ${res.receipt.receiptNumber} issued.` : undefined,
          variant: 'success',
        });
      } else {
        toast({
          title: 'Live Razorpay script required in production',
          description: 'Configure Razorpay Checkout script with live key.',
          variant: 'info',
        });
      }
    } catch (err) {
      toast({
        title: 'Payment verification failed',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const resetAndClose = () => {
    setStep('amount');
    setOrder(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Pay Fees Online — Razorpay Secure Checkout"
      description={`${studentName} • ${feeTitle}`}
      size="md"
    >
      {step === 'amount' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E5E9F0] bg-[#FAFBFD] p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#64748B]">Outstanding Balance</p>
              <p className="font-display text-xl font-bold text-[#142B4A] tabular-nums mt-0.5">
                {formatInr(remainingAmount)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAmount(String(remainingAmount))}
              className="text-xs font-semibold text-[#3157C8] hover:underline cursor-pointer"
            >
              Pay Full Balance
            </button>
          </div>

          <div>
            <FieldLabel required>Payment Amount (INR)</FieldLabel>
            <Input
              type="number"
              min={1}
              max={remainingAmount}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <p className="text-[11px] text-[#64748B] mt-1.5">
              Partial payments are supported. Receipt will reflect updated balance automatically.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-[#EEF3FF] px-3.5 py-2.5 text-xs text-[#3157C8]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Protected by backend Razorpay HMAC-SHA256 verification.</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={resetAndClose}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={handleCreateOrder} disabled={busy}>
              {busy ? 'Creating Order...' : `Proceed to Pay ${formatInr(numericAmount)}`}
            </Button>
          </div>
        </div>
      )}

      {step === 'checkout' && order && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#142B4A] text-white p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-blue-200/80">
                Razorpay {order.mode === 'test' ? 'Test Mode' : 'Live'} • Order {order.orderId}
              </p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">
                {formatInr(order.amountInr)}
              </p>
            </div>
            <Lock className="h-5 w-5 text-blue-200" />
          </div>

          <div>
            <FieldLabel>Select Payment Method</FieldLabel>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'UPI' as const, label: 'UPI / QR', icon: Smartphone },
                { id: 'Card' as const, label: 'Card', icon: CreditCard },
                { id: 'NetBanking' as const, label: 'Net Banking', icon: Landmark },
              ].map((m) => {
                const Icon = m.icon;
                const active = channel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChannel(m.id)}
                    className={cn(
                      'flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all cursor-pointer',
                      active
                        ? 'border-[#3157C8] bg-[#EEF3FF] text-[#3157C8]'
                        : 'border-[#E5E9F0] bg-white text-[#64748B] hover:border-[#CBD5E1]'
                    )}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setStep('amount')} disabled={busy}>
              Back
            </Button>
            <Button variant="primary" onClick={handleCompletePayment} disabled={busy}>
              {busy ? 'Verifying Signature...' : `Authorize & Verify ${formatInr(order.amountInr)}`}
            </Button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="text-center py-4 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h4 className="font-display text-lg font-bold text-[#142B4A]">Payment Verified</h4>
            <p className="text-sm text-[#64748B] mt-1">
              {formatInr(order?.amountInr)} received. Official receipt{' '}
              <strong className="text-[#142B4A]">{receiptNo}</strong> has been generated.
            </p>
          </div>
          <div className="flex justify-center gap-2 pt-2">
            <Button
              variant="primary"
              onClick={() => {
                onSuccess(receiptId);
                resetAndClose();
              }}
            >
              Done &amp; Refresh Ledger
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
