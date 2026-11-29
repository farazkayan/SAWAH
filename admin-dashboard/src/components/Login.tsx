import { useState, FormEvent } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import { Leaf, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';

export function Login() {
  const { authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const displayError = error || authError || '';

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!isSupabaseConfigured()) {
      // Development mode before external Supabase project credentials are provided
      if (email.trim() && password) {
        localStorage.setItem(
          'sawah_admin_session',
          JSON.stringify({
            id: 'dev-admin-id',
            uid: 'dev-admin-id',
            email: email.trim(),
            role: 'owner',
          })
        );
        window.location.reload();
        return;
      }
      setError('Email and password are required.');
      setLoading(false);
      return;
    }

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        throw signInError;
      }

      if (data?.user) {
        // Enforce server-side authorization check against admin_users table
        const { data: adminRecord, error: adminCheckError } = await supabase
          .from('admin_users')
          .select('id, role')
          .eq('user_id', data.user.id)
          .maybeSingle();

        if (adminCheckError || !adminRecord) {
          await supabase.auth.signOut();
          setError('Access restricted: This account is not listed in authorized admin records.');
          return;
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-sawah-bg p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md card bg-sawah-sidebar"
      >
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-sawah-card rounded-full flex items-center justify-center border border-sawah-border">
              <Leaf className="w-8 h-8 text-sawah-cream" />
            </div>
          </div>
          <h1 className="text-4xl text-sawah-cream mb-2 font-serif tracking-widest uppercase">Sawah</h1>
          <p className="text-sawah-muted text-sm italic font-serif">Aesthetic Lifestyle & Décor · Admin</p>
        </div>

        {!isSupabaseConfigured() && (
          <div className="mb-6 p-3.5 bg-sawah-warning/10 border border-sawah-warning/30 rounded-md text-xs text-sawah-warning flex items-start gap-2.5">
            <ShieldAlert size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Supabase Project Connection Pending</p>
              <p className="text-[11px] opacity-90 mt-0.5">
                Configure <code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>. In the meantime, you can enter your credentials to test dashboard UI locally.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="label">Admin Email</label>
            <input 
              id="admin-email"
              type="email" 
              className="input-field" 
              placeholder="sawah.life@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="label">Password</label>
            <input 
              id="admin-password"
              type="password" 
              className="input-field" 
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {displayError && (
            <div className="text-sawah-danger text-xs p-3 bg-sawah-danger/10 border border-sawah-danger/20 rounded-md">
              {displayError}
            </div>
          )}

          <button 
            type="submit" 
            className="btn-primary w-full py-3 mt-4 text-lg font-serif tracking-wider cursor-pointer"
            disabled={loading}
          >
            {loading ? 'Authenticating...' : 'Enter Dashboard'}
          </button>
        </form>

        <div className="mt-8 text-center border-t border-sawah-border pt-6">
          <p className="text-[10px] text-sawah-muted uppercase tracking-tighter">
            Access restricted to authorized owners only. Enforced by Supabase RLS.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
