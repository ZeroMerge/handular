import React, { useState } from 'react';
import {
  EnvelopeIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationCircleIcon,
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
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
            Admin Portal
          </h1>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-[12px] bg-red-500/10 text-red-700 text-xs flex items-center gap-2 font-normal">
            <ExclamationCircleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <EnvelopeIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              autoComplete="email"
              aria-label="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full h-12 pl-10 pr-4 rounded-[12px] bg-[#eceae2] focus:bg-white text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
              required
            />
          </div>

          <div className="relative">
            <LockClosedIcon className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full h-12 pl-10 pr-10 rounded-[12px] bg-[#eceae2] focus:bg-white text-[15px] text-[#10393b] placeholder:text-[#8e8e93] outline-none transition-all focus:ring-4 focus:ring-[#30c5ce]/15 font-normal"
              required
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
              disabled={loading}
              className="w-full h-12 rounded-[12px] text-[15px] font-medium"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
