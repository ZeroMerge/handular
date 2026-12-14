import React, { useState, useEffect } from 'react';
import {
  EnvelopeIcon,
  LockClosedIcon,
  UserIcon,
  DevicePhoneMobileIcon,
  MapPinIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
} from './ui/icons';
import { StudentUser } from '../types';
import { Button } from './ui/button';
import { CustomDropdown } from './ui/CustomDropdown';

interface AuthScreenProps {
  apiBaseUrl: string;
  onAuthSuccess: (user: StudentUser, token: string, refreshToken?: string) => void;
  onBack?: () => void;
  onVendorApply?: () => void;
}

type AuthMode = 'login' | 'register' | 'verify-signup' | 'forgot-email' | 'forgot-reset';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  apiBaseUrl,
  onAuthSuccess,
  onBack,
  onVendorApply,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [registerStep, setRegisterStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [campus, setCampus] = useState('UNILAG');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const campusOptions = [
    { value: 'UNILAG', label: 'University of Lagos (UNILAG)' },
    { value: 'UI', label: 'University of Ibadan (UI)' },
    { value: 'OAU', label: 'Obafemi Awolowo University (OAU)' },
    { value: 'FUTA', label: 'Fed. Univ. of Tech. Akure (FUTA)' },
    { value: 'UNIBEN', label: 'University of Benin (UNIBEN)' },
    { value: 'LASU', label: 'Lagos State University (LASU)' },
    { value: 'COVENANT', label: 'Covenant University' },
    { value: 'OTHER', label: 'Other Campus' },
  ];

  const handleSendSignupOtp = async () => {
    if (!fullName.trim() || !phone.trim()) {
      throw new Error('Please enter your full name and WhatsApp phone number');
    }
    const res = await fetch(`${apiBaseUrl}/api/v1/auth/otp/send-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        campus,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not send verification code.');
    }
    setCooldown(data.cooldownSeconds || 60);
    setOtpCode('');
    setNotice(`We sent a 6-digit code to ${email.trim()}.`);
    setMode('verify-signup');
  };

  const handleSendResetOtp = async () => {
    const res = await fetch(`${apiBaseUrl}/api/v1/auth/otp/send-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not send reset code.');
    }
    setCooldown(data.cooldownSeconds || 60);
    setOtpCode('');
    setNotice(`If an account exists for ${email.trim()}, a 6-digit reset code was sent.`);
    setMode('forgot-reset');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await fetch(`${apiBaseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to sign in. Please verify your credentials.');
        }
        onAuthSuccess(data.user, data.token, data.refreshToken);
      } else if (mode === 'register') {
        if (registerStep === 1) {
          if (!email.trim()) {
            throw new Error('Please enter your email address.');
          }
          if (password.length < 6) {
            throw new Error('Password must be at least 6 characters.');
          }
          setRegisterStep(2);
          return;
        }
        await handleSendSignupOtp();
      } else if (mode === 'verify-signup') {
        const res = await fetch(`${apiBaseUrl}/api/v1/auth/otp/verify-signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), code: otpCode.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Invalid verification code.');
        }
        onAuthSuccess(data.user, data.token, data.refreshToken);
      } else if (mode === 'forgot-email') {
        await handleSendResetOtp();
      } else if (mode === 'forgot-reset') {
        const res = await fetch(`${apiBaseUrl}/api/v1/auth/otp/verify-reset`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            code: otpCode.trim(),
            newPassword,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to reset password.');
        }
        onAuthSuccess(data.user, data.token, data.refreshToken);
      }
    } catch (err: any) {
      setError(err.message || 'Network error connecting to Handular server');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      if (mode === 'verify-signup') {
        await handleSendSignupOtp();
      } else if (mode === 'forgot-reset') {
        await handleSendResetOtp();
      }
    } catch (err: any) {
      setError(err.message || 'Could not resend code.');
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    switch (mode) {
      case 'login':
        return 'Sign In';
      case 'register':
        return 'Create Account';
      case 'verify-signup':
        return 'Verify Email';
      case 'forgot-email':
      case 'forgot-reset':
        return 'Reset Password';
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f4ef] flex flex-col items-center justify-center px-5 py-10 font-sans selection:bg-[#10393b] selection:text-white">
      <div className="w-full max-w-[360px]">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src="/handular_icon.png"
            alt="Handular"
            className="w-12 h-12 rounded-[12px] object-contain mb-4"
          />
          <h1 className="text-[28px] font-medium tracking-[-0.025em] text-[#10393b]">
            {getTitle()}
          </h1>
          {mode === 'register' && (
            <div className="flex items-center gap-1.5 mt-3" aria-label={`Step ${registerStep} of 2`}>
              <span
                className={`h-1 w-8 rounded-full transition-colors ${
                  registerStep === 1 ? 'bg-[#10393b]' : 'bg-[#10393b]/25'
                }`}
              />
              <span
                className={`h-1 w-8 rounded-full transition-colors ${
                  registerStep === 2 ? 'bg-[#10393b]' : 'bg-[#10393b]/15'
                }`}
              />
            </div>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-[12px] bg-red-500/10 text-red-700 text-xs flex items-center gap-2 font-normal">
            <ExclamationCircleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 p-3 rounded-[12px] bg-emerald-500/10 text-emerald-800 text-xs flex items-center gap-2 font-normal">
            <CheckCircleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && registerStep === 2 && (
            <>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="name"
                  aria-label="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full h-12 pl-10 pr-4 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
                  required
                />
              </div>

              <div className="relative">
                <DevicePhoneMobileIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  autoComplete="tel"
                  aria-label="WhatsApp Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="WhatsApp Phone Number"
                  className="w-full h-12 pl-10 pr-4 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
                  required
                />
              </div>

              <div>
                <CustomDropdown
                  options={campusOptions}
                  value={campus}
                  onChange={setCampus}
                  roundedClass="rounded-[12px]"
                  triggerClassName="!h-12 !bg-white hover:!bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 !text-[15px] focus:ring-4 focus:ring-[#30c5ce]/15"
                  icon={<MapPinIcon className="w-4 h-4 text-[#8e8e93]" />}
                />
              </div>
            </>
          )}

          {(mode === 'login' || (mode === 'register' && registerStep === 1) || mode === 'forgot-email') && (
            <div className="relative">
              <EnvelopeIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                autoComplete="email"
                aria-label="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full h-12 pl-10 pr-4 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
                required
              />
            </div>
          )}

          {(mode === 'login' || (mode === 'register' && registerStep === 1)) && (
            <div>
              <div className="relative">
                <LockClosedIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  aria-label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full h-12 pl-10 pr-10 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e8e93] hover:text-[#10393b] transition-colors"
                >
                  {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'login' && (
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot-email');
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-xs text-[#10393b]/75 hover:text-[#10393b] hover:underline cursor-pointer font-normal"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>
          )}

          {(mode === 'verify-signup' || mode === 'forgot-reset') && (
            <>
              <div>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-label="6-Digit Verification Code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-Digit Code"
                  className="w-full h-12 px-4 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-center text-lg tracking-[0.35em] font-mono text-[#10393b] placeholder:text-[#8e8e93] placeholder:tracking-normal placeholder:font-sans placeholder:text-[15px] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15"
                  required
                />
              </div>

              {mode === 'forgot-reset' && (
                <div className="relative">
                  <LockClosedIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-label="New Password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password"
                    className="w-full h-12 pl-10 pr-10 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e8e93] hover:text-[#10393b] transition-colors"
                  >
                    {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-xs pt-0.5">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || loading}
                  className={`font-normal ${
                    cooldown > 0 ? 'text-[#8e8e93]' : 'text-[#10393b] hover:underline cursor-pointer'
                  }`}
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'verify-signup' ? 'register' : 'forgot-email');
                    setRegisterStep(1);
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-[#666666] hover:text-[#10393b] cursor-pointer"
                >
                  Change email
                </button>
              </div>
            </>
          )}

          <div className="pt-2 space-y-2.5">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full h-12 rounded-[12px] text-[15px] font-medium"
              disabled={loading}
            >
              {loading ? (
                <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
              ) : mode === 'login' ? (
                'Sign In'
              ) : mode === 'register' ? (
                registerStep === 1 ? 'Continue' : 'Create Account'
              ) : mode === 'verify-signup' ? (
                'Verify & Create Account'
              ) : mode === 'forgot-email' ? (
                'Send Reset Code'
              ) : (
                'Update Password'
              )}
            </Button>

            {mode === 'register' && registerStep === 2 && (
              <button
                type="button"
                onClick={() => {
                  setRegisterStep(1);
                  setError(null);
                }}
                className="w-full text-center text-xs text-[#666666] hover:text-[#10393b] py-1 cursor-pointer"
              >
                Back to email & password
              </button>
            )}
          </div>
        </form>

        <div className="mt-6 text-center">
          {mode === 'login' ? (
            <p className="text-xs text-[#666666]">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRegisterStep(1);
                  setError(null);
                  setNotice(null);
                }}
                className="font-medium text-[#10393b] hover:underline cursor-pointer"
              >
                Create one
              </button>
            </p>
          ) : (
            <p className="text-xs text-[#666666]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setRegisterStep(1);
                  setError(null);
                  setNotice(null);
                }}
                className="font-medium text-[#10393b] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </p>
          )}
        </div>
      </div>

      <div className="mt-8 text-center text-xs text-[#8e8e93] flex flex-wrap items-center justify-center gap-4 font-normal">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-[#10393b] hover:underline cursor-pointer"
          >
            Back to Request
          </button>
        )}
        {onVendorApply && (
          <button
            type="button"
            onClick={onVendorApply}
            className="text-[#666666] hover:text-[#10393b] hover:underline cursor-pointer"
          >
            Become a Campus Vendor
          </button>
        )}
      </div>
    </div>
  );
};
