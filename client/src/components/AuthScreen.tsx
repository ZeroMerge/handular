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
}

type AuthMode = 'login' | 'register' | 'verify-signup' | 'forgot-email' | 'forgot-reset';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  apiBaseUrl,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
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
    <div className="min-h-screen bg-[#f5f4ef] flex flex-col items-center justify-center p-4 sm:p-6 font-sans selection:bg-[#10393b] selection:text-white">
      <div className="flex justify-center mb-6">
        <img
          src="/handular_icon.png"
          alt="Handular"
          className="w-14 h-14 max-w-[56px] rounded-[10px] object-contain mx-auto"
        />
      </div>

      <div className="w-full max-w-[400px] bg-white rounded-[18px] p-6 sm:p-8">
        <div className="text-center mb-5">
          <h1 className="text-2xl sm:text-3xl font-normal tracking-tight text-[#10393b]">
            {getTitle()}
          </h1>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-[10px] bg-red-50 text-red-600 text-xs flex items-center gap-2 font-normal">
            <ExclamationCircleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 p-3 rounded-[10px] bg-emerald-50 text-emerald-700 text-xs flex items-center gap-2 font-normal">
            <CheckCircleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-normal text-[#555555] mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Babatunde Fashola"
                    className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] placeholder:text-[#999999] outline-none transition-all focus:ring-2 focus:ring-[#30c5ce]/30 font-normal"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-normal text-[#555555] mb-1">
                  WhatsApp Phone Number
                </label>
                <div className="relative">
                  <DevicePhoneMobileIcon className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08012345678"
                    className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] placeholder:text-[#999999] outline-none transition-all focus:ring-2 focus:ring-[#30c5ce]/30 font-normal"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-normal text-[#555555] mb-1">
                  Campus Pickup Hub
                </label>
                <CustomDropdown
                  options={campusOptions}
                  value={campus}
                  onChange={setCampus}
                  icon={<MapPinIcon className="w-4 h-4" />}
                />
              </div>
            </>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot-email') && (
            <div>
              <label className="block text-xs font-normal text-[#555555] mb-1">
                Email Address
              </label>
              <div className="relative">
                <EnvelopeIcon className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@unilag.edu.ng"
                  className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] placeholder:text-[#999999] outline-none transition-all focus:ring-2 focus:ring-[#30c5ce]/30 font-normal"
                  required
                />
              </div>
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-normal text-[#555555]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot-email');
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-xs text-[#10393b] hover:underline cursor-pointer font-normal"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <LockClosedIcon className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pl-10 pr-10 rounded-[10px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] placeholder:text-[#999999] outline-none transition-all focus:ring-2 focus:ring-[#30c5ce]/30 font-normal"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#888888] hover:text-[#10393b]"
                >
                  {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {(mode === 'verify-signup' || mode === 'forgot-reset') && (
            <>
              <div>
                <label className="block text-xs font-normal text-[#555555] mb-1">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-12 px-4 rounded-[10px] bg-[#eceae2] focus:bg-white text-center text-lg tracking-[0.35em] font-mono text-[#10393b] placeholder:text-[#aaaaaa] outline-none transition-all focus:ring-2 focus:ring-[#30c5ce]/30"
                  required
                />
              </div>

              {mode === 'forgot-reset' && (
                <div>
                  <label className="block text-xs font-normal text-[#555555] mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <LockClosedIcon className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full h-11 pl-10 pr-10 rounded-[10px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] placeholder:text-[#999999] outline-none transition-all focus:ring-2 focus:ring-[#30c5ce]/30 font-normal"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#888888] hover:text-[#10393b]"
                    >
                      {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-xs pt-0.5">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || loading}
                  className={`font-normal ${
                    cooldown > 0 ? 'text-[#888888]' : 'text-[#10393b] hover:underline cursor-pointer'
                  }`}
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'verify-signup' ? 'register' : 'forgot-email');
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

          <div className="pt-1.5">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full h-11 text-sm font-normal"
              disabled={loading}
            >
              {loading ? (
                <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
              ) : mode === 'login' ? (
                'Sign In'
              ) : mode === 'register' ? (
                'Continue'
              ) : mode === 'verify-signup' ? (
                'Verify & Create Account'
              ) : mode === 'forgot-email' ? (
                'Send Reset Code'
              ) : (
                'Update Password'
              )}
            </Button>
          </div>
        </form>

        <div className="mt-5 text-center">
          {mode === 'login' ? (
            <p className="text-xs text-[#666666]">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setNotice(null);
                }}
                className="font-normal text-[#10393b] hover:underline cursor-pointer"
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
                  setError(null);
                  setNotice(null);
                }}
                className="font-normal text-[#10393b] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 text-center text-xs text-[#888888] flex items-center gap-2 font-normal">
        <span>Safe Campus Purchases</span>
        <span>•</span>
        <span>Verified Working Devices</span>
      </div>
    </div>
  );
};
