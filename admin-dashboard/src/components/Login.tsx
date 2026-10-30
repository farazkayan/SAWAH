import { useState, FormEvent } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Leaf } from 'lucide-react';
import { motion } from 'motion/react';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError('Error: "Email/Password" provider is not enabled in Firebase Console. Please go to Authentication -> Sign-in method and enable it.');
      } else {
        setError(err.message || 'Authentication failed');
      }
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
          <p className="text-sawah-muted text-sm italic font-serif">Aesthetic Lifestyle & Décor</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="label">Admin Email</label>
            <input 
              type="email" 
              className="input-field" 
              placeholder="admin@sawah.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input 
              type="password" 
              className="input-field" 
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="text-sawah-danger text-xs p-3 bg-sawah-danger/10 border border-sawah-danger/20 rounded-md">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            className="btn-primary w-full py-3 mt-4 text-lg font-serif tracking-wider"
            disabled={loading}
          >
            {loading ? 'Authenticating...' : 'Enter Dashboard'}
          </button>
        </form>

        <div className="mt-8 text-center border-t border-sawah-border pt-6">
          <p className="text-[10px] text-sawah-muted uppercase tracking-tighter">
            Access restricted to authorized owners only.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
