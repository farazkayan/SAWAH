import React, { useState, useEffect } from 'react';
import { useCustomerAuth, AuthModalView } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { X, Eye, EyeOff, Mail, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { validateBangladeshiPhone } from '../../utils/pricing';

export const AuthModal: React.FC = () => {
  const {
    user,
    isEmailVerified,
    isAuthModalOpen,
    authModalView,
    authReturnTo,
    openAuthModal,
    closeAuthModal,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    resendVerificationEmail,
    resetPasswordForEmail,
  } = useCustomerAuth();

  const { navigate } = useRouter();

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Resend cooldown timer
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendCooldown > 0) {
      timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Clear messages when view changes
  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [authModalView]);

  // Reset form fields, lock scroll, and handle Escape key
  useEffect(() => {
    if (!isAuthModalOpen) {
      setEmail('');
      setPassword('');
      setFullName('');
      setPhone('');
      setShowPassword(false);
      setErrorMsg(null);
      setSuccessMsg(null);
      document.body.style.overflow = '';
      return;
    }

    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isAuthModalOpen, closeAuthModal]);

  // When user signs in and is verified, redirect if returnTo exists
  useEffect(() => {
    if (user && isEmailVerified && isAuthModalOpen) {
      closeAuthModal();
      if (authReturnTo) {
        navigate(authReturnTo);
      }
    }
  }, [user, isEmailVerified, isAuthModalOpen, authReturnTo, closeAuthModal, navigate]);

  if (!isAuthModalOpen) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await signInWithEmail(email.trim(), password);
      if (error) {
        setErrorMsg(error.message || 'Failed to sign in. Please check your credentials.');
      } else {
        closeAuthModal();
        if (authReturnTo) {
          navigate(authReturnTo);
        } else {
          navigate('/account');
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    const phoneCheck = validateBangladeshiPhone(phone);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error || 'Please enter a valid 11-digit Bangladeshi mobile number.');
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('Please enter an email and password.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await signUpWithEmail(email.trim(), password, fullName.trim(), phoneCheck.normalized);
      if (error) {
        setErrorMsg(error.message || 'Registration failed. Please try another email.');
      } else {
        openAuthModal('verification-pending');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred during signup.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { error } = await resendVerificationEmail(email.trim());
      if (error) {
        setErrorMsg(error.message || 'Could not resend email at this time.');
      } else {
        setSuccessMsg(`Verification email sent to ${email.trim()}. Please check your inbox.`);
        setResendCooldown(60);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim()) {
      setErrorMsg('Please enter your account email.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await resetPasswordForEmail(email.trim());
      if (error) {
        setErrorMsg(error.message || 'Failed to send password reset link.');
      } else {
        setSuccessMsg(`Password reset instructions sent to ${email.trim()}.`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An error occurred while requesting password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg(error.message || 'Failed to start Google sign-in.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google sign-in error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={closeAuthModal}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1F211D]/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        className="relative w-full max-w-md bg-[#FAF8F5] border border-[#DED8CC] shadow-2xl p-5 sm:p-8 rounded-[2px] max-h-[90dvh] overflow-y-auto pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] transition-colors cursor-pointer"
          aria-label="Close authentication modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* View Header */}
        <div className="mb-5 pr-8">
          <p className="index-label text-[#77766C] mb-1">Customer Account</p>
          <h2 id="auth-modal-title" className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]">
            {authModalView === 'sign-in' && 'Sign in to SAWAH'}
            {authModalView === 'sign-up' && 'Create your account'}
            {authModalView === 'verification-pending' && 'Verify your email'}
            {authModalView === 'forgot-password' && 'Reset your password'}
          </h2>
          <p className="text-xs text-[#77766C] mt-1.5 leading-relaxed">
            {authModalView === 'sign-in' && 'Access your order history, live frame tracking, and saved delivery addresses.'}
            {authModalView === 'sign-up' && 'Sign up to track handcrafted frames and complete your order. Email verification required.'}
            {authModalView === 'verification-pending' && 'We require verified email addresses before orders can be placed.'}
            {authModalView === 'forgot-password' && 'Enter your registered email and we will send you a secure reset link.'}
          </p>
        </div>

        {/* Status Messages */}
        {errorMsg && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-[2px] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p className="leading-snug">{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-[2px] flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-snug">{successMsg}</p>
          </div>
        )}

        {/* VIEW 1: SIGN IN */}
        {authModalView === 'sign-in' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#1F211D]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => openAuthModal('forgot-password')}
                  className="min-h-[36px] px-1 text-[11px] text-[#77766C] hover:text-[#1F211D] underline cursor-pointer"
                >
                  Forgot?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="relative my-4 text-center">
              <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-[#DED8CC]" />
              <span className="relative px-3 bg-[#FAF8F5] text-[10px] font-mono uppercase tracking-widest text-[#77766C]">
                Or
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full min-h-[44px] py-2.5 px-4 bg-white border border-[#DED8CC] text-[#1F211D] text-xs font-medium rounded-[2px] hover:bg-neutral-50 transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="pt-2 text-center text-xs text-[#77766C]">
              New to SAWAH?{' '}
              <button
                type="button"
                onClick={() => openAuthModal('sign-up')}
                className="text-[#1F211D] font-semibold underline cursor-pointer py-1.5"
              >
                Create an account
              </button>
            </div>
          </form>
        )}

        {/* VIEW 2: SIGN UP */}
        {authModalView === 'sign-up' && (
          <form onSubmit={handleSignUp} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Faraz Kayan"
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                Mobile Number (Bangladesh)
              </label>
              <input
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="p-3 bg-[#F4F0E8] border border-[#DED8CC] text-[11px] text-[#77766C] rounded-[2px] leading-relaxed">
              We send an email confirmation link to verify your account before order placement is permitted.
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create Account'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="relative my-3 text-center">
              <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-[#DED8CC]" />
              <span className="relative px-3 bg-[#FAF8F5] text-[10px] font-mono uppercase tracking-widest text-[#77766C]">
                Or
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full min-h-[44px] py-2.5 px-4 bg-white border border-[#DED8CC] text-[#1F211D] text-xs font-medium rounded-[2px] hover:bg-neutral-50 transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              Sign up with Google
            </button>

            <div className="pt-2 text-center text-xs text-[#77766C]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => openAuthModal('sign-in')}
                className="text-[#1F211D] font-semibold underline cursor-pointer py-1.5"
              >
                Sign in
              </button>
            </div>
          </form>
        )}

        {/* VIEW 3: VERIFICATION PENDING */}
        {authModalView === 'verification-pending' && (
          <div className="text-center py-2 space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#1F211D]/5 flex items-center justify-center text-[#1F211D]">
              <Mail className="w-6 h-6 stroke-[1.5]" />
            </div>

            <p className="text-xs text-[#1F211D] leading-relaxed">
              We have dispatched a verification email to{' '}
              <strong className="font-semibold text-[#1F211D]">{email || 'your email address'}</strong>. Please open the link in your email to verify your account and activate checkout.
            </p>

            <button
              type="button"
              onClick={handleResend}
              disabled={loading || resendCooldown > 0}
              className="w-full min-h-[44px] py-2.5 px-4 bg-white border border-[#DED8CC] text-[#1F211D] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-neutral-50 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {resendCooldown > 0
                ? `Resend available in ${resendCooldown}s`
                : loading
                ? 'Sending...'
                : 'Resend Verification Email'}
            </button>

            <button
              type="button"
              onClick={() => openAuthModal('sign-in')}
              className="min-h-[40px] px-3 text-xs text-[#77766C] hover:text-[#1F211D] underline cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        )}

        {/* VIEW 4: FORGOT PASSWORD */}
        {authModalView === 'forgot-password' && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1.5">
                Registered Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#DED8CC] text-[#1F211D] text-base sm:text-xs rounded-[2px] focus:outline-none focus:border-[#1F211D] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Sending link...' : 'Send Password Reset Link'}
            </button>

            <div className="pt-2 text-center text-xs text-[#77766C]">
              Remembered your password?{' '}
              <button
                type="button"
                onClick={() => openAuthModal('sign-in')}
                className="text-[#1F211D] font-semibold underline cursor-pointer py-1.5"
              >
                Sign in
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
