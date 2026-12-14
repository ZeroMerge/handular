import React, { useState, useEffect } from 'react';
import {
  EnvelopeIcon,
  LockClosedIcon,
  UserIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationCircleIcon,
  ArrowPathIcon,
} from './ui/icons';
import { Button } from './ui/button';

interface AdminLoginProps {
  apiBaseUrl: string;
  onLoginSuccess: (user: any, token: string) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  apiBaseUrl,
  onLoginSuccess,
}) => {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${apiBaseUrl}/api/v1/admin/setup-status`)
      .then((res) => (res.ok ? res.json() : { needsSetup: false }))
      .then((data) => setNeedsSetup(Boolean(data?.needsSetup)))
      .catch(() => setNeedsSetup(false))
      .finally(() => setCheckingSetup(false));
  }, [apiBaseUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = needsSetup
        ? `${apiBaseUrl}/api/v1/admin/setup`
        : `${apiBaseUrl}/api/v1/admin/login`;
      const payload = needsSetup
        ? { email: email.trim(), fullName: fullName.trim(), password }
        : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials');
      }
      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || 'Error connecting to admin server');
    } finally {
      setLoading(false);
    }
  };

  if (checkingSetup) {
    return (
      <div className="min-h-screen bg-[#f5f4ef] flex items-center justify-center">
        <ArrowPathIcon className="w-6 h-6 text-[#10393b] animate-spin-smooth" />
      </div>
    );
  }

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
            {needsSetup ? 'Create Admin' : 'Admin Portal'}
          </h1>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-[12px] bg-red-500/10 text-red-700 text-xs flex items-center gap-2 font-normal">
            <ExclamationCircleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {needsSetup && (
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
          )}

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

          <div className="relative">
            <LockClosedIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={needsSetup ? 'Password (min 8 characters)' : 'Password'}
              className="w-full h-12 pl-10 pr-10 rounded-[12px] bg-white border border-[#e3e0d7] focus:border-[#10393b]/30 text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
              required
              minLength={needsSetup ? 8 : 1}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e8e93] hover:text-[#10393b] transition-colors cursor-pointer"
            >
              {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
            </button>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full h-12 rounded-[12px] text-[15px] font-medium"
              disabled={loading}
            >
              {loading ? (
                <ArrowPathIcon className="w-4 h-4 animate-spin-smooth text-white" />
              ) : needsSetup ? (
                'Create Admin Account'
              ) : (
                'Sign In'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
