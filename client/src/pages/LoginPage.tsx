import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { getHomeRouteForRole } from '../lib/utils';
import { LakshyaLogo } from '../components/brand/LakshyaLogo';
import { Button, FieldLabel, Input, Modal } from '../components/ui/Primitives';
import { useToast } from '../components/ui/Toast';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'arjun.mehta@lakshyaacademy.edu.in' },
  { label: 'Branch Admin', email: 'priya.deshmukh@lakshyaacademy.edu.in' },
  { label: 'Teacher', email: 'rohit.sharma@lakshyaacademy.edu.in' },
  { label: 'Student', email: 'aarav.kulkarni@student.lakshya.edu.in' },
  { label: 'Parent', email: 'rajesh.kulkarni@gmail.com' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot / Reset password modal
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      toast({ title: `Welcome back, ${user.fullName}`, variant: 'success' });
      navigate(getHomeRouteForRole(user.roleType), { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Invalid login credentials');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      const res = await apiRequest<{ message: string; previewResetCode?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: resetIdentifier }),
        }
      );
      setPreviewCode(res.previewResetCode || null);
      setResetStep('verify');
      toast({ title: 'Reset code generated', description: res.message, variant: 'info' });
    } catch (err) {
      toast({ title: 'Reset failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          identifier: resetIdentifier,
          token: resetToken,
          newPassword,
        }),
      });
      toast({ title: 'Password updated', description: 'Sign in with your new password.', variant: 'success' });
      setResetOpen(false);
      setResetStep('request');
      setResetToken('');
      setNewPassword('');
      setPreviewCode(null);
    } catch (err) {
      toast({ title: 'Verification failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FAFBFD]">
      {/* Left Architectural Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between bg-[#142B4A] text-white p-10 xl:p-14 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #FFFFFF 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10">
          <LakshyaLogo tone="light" />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs font-medium text-blue-100">
            <ShieldCheck className="h-3.5 w-3.5 text-[#93B4FF]" />
            Unified Campus Governance &amp; Fee Ledger
          </div>
          <h1 className="font-display text-3xl xl:text-4xl font-bold leading-[1.15] tracking-tight text-white">
            Precision academic operations across every campus.
          </h1>
          <p className="text-sm text-blue-100/75 leading-relaxed">
            Manage multi-branch admissions, batch allocations, fee schedules, verified Razorpay
            collections, and instant PDF receipts from one cohesive workspace.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div>
              <p className="font-display text-xl font-bold text-white">5 Portals</p>
              <p className="text-xs text-blue-200/70 mt-0.5">
                Admin, Branch, Faculty, Student &amp; Parent
              </p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-white">Audit-Safe</p>
              <p className="text-xs text-blue-200/70 mt-0.5">
                Immutable transactions &amp; PDF receipts
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-blue-200/60">
          © {new Date().getFullYear()} Lakshya Academy. All rights reserved.
        </p>
      </div>

      {/* Right Sign-In Surface */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md space-y-7"
        >
          <div className="lg:hidden">
            <LakshyaLogo />
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-[#142B4A]">
              Sign in to Lakshya Academy
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Enter your registered email or mobile number to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div>
              <FieldLabel required>Email or Mobile Number</FieldLabel>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@lakshyaacademy.edu.in or 98XXXXXXXX"
                  className="pl-9.5"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#334155]">
                  Password <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="text-xs font-semibold text-[#3157C8] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="pl-9.5 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#142B4A] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Role Access Quick Fill (local development only; never rendered in production builds) */}
          {import.meta.env.DEV && (
            <div className="rounded-xl border border-[#E5E9F0] bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Campus Role Credentials
                </p>
                <span className="text-[11px] font-mono text-[#64748B]">Dev Seed Only</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => {
                      setIdentifier(acc.email);
                      setPassword('Password@123');
                    }}
                    className="rounded-md border border-[#E2E8F0] bg-[#FAFBFD] px-2.5 py-1 text-xs font-medium text-[#142B4A] hover:border-[#3157C8] hover:bg-[#EEF3FF] hover:text-[#3157C8] transition-colors cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Password Reset Modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Your Password"
        description="Verify your account with a 6-digit reset code"
        size="sm"
      >
        {resetStep === 'request' ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <FieldLabel required>Registered Email or Mobile</FieldLabel>
              <Input
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                placeholder="Enter email or mobile"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary" disabled={resetBusy}>
                {resetBusy ? 'Generating...' : 'Send Verification Code'}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            {previewCode && (
              <div className="rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] p-3 text-xs text-[#142B4A] flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#3157C8] shrink-0" />
                <span>
                  Verification code (dev preview): <strong className="font-mono">{previewCode}</strong>
                </span>
              </div>
            )}
            <div>
              <FieldLabel required>6-Digit Verification Code</FieldLabel>
              <Input
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Enter 6-digit code"
                required
              />
            </div>
            <div>
              <FieldLabel required>New Password (min 8 chars)</FieldLabel>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a strong password"
                minLength={8}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetStep('request')}>
                Back
              </Button>
              <Button type="submit" variant="primary" disabled={resetBusy}>
                {resetBusy ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
