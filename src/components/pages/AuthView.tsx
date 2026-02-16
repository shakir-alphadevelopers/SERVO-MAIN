
import React, { useState } from 'react';
import { auth, googleProvider, facebookProvider } from '@/services/core/firebase';
import { signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { createUserProfile } from '@/services/core/dbService';
import { Lock, Mail, Chrome, ArrowRight, Loader2, AlertCircle, Facebook, UserX, Rocket, ArrowLeft, User } from 'lucide-react';
import "@/styles/liquid-glass.css";

interface AuthViewProps {
  onGuestLogin: () => void;
  onBack?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onGuestLogin, onBack }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getErrorMessage = (err: any) => {
    console.error("Auth Error:", err);
    if (err.code === 'auth/invalid-credential') return "Incorrect email or password.";
    if (err.code === 'auth/email-already-in-use') return "Email already in use. Please Log In.";
    if (err.code === 'auth/weak-password') return "Password should be at least 6 characters.";
    return `Authentication failed: ${err.message}`;
  };

  const handleAuthSuccess = async (user: any, additionalData?: { fullName?: string }) => {
    // Create/Update profile in Firestore whenever user logs in
    try {
      await createUserProfile(user, additionalData);
    } catch (e) {
      // If DB fails (permissions), we still allow login to proceed
      console.warn("Profile sync skipped due to permissions.");
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client-side validation
    if (!isLogin && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!isLogin && !fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      let userCredential;
      if (isLogin) {
        userCredential = await signInWithEmailAndPassword(auth, email, password);
        await handleAuthSuccess(userCredential.user);
      } else {
        userCredential = await createUserWithEmailAndPassword(auth, email, password);
        // Specifically for registration: Update Auth Profile and DB
        await updateProfile(userCredential.user, { displayName: fullName });
        await handleAuthSuccess(userCredential.user, { fullName });
      }
    } catch (err: any) {
      // Auto-switch to login if email exists
      if (err.code === 'auth/email-already-in-use') {
        setIsLogin(true);
        setError("Email already registered. Please Log In.");
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      await handleAuthSuccess(res.user);
    } catch (err: any) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFacebook = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await signInWithPopup(auth, facebookProvider);
      await handleAuthSuccess(res.user);
    } catch (err: any) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col relative overflow-hidden font-sans">

      {/* --- STICKY NAV --- */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#020617]/80 backdrop-blur-xl border-b border-white/5 py-4">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={onBack}>
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 border border-white/10">
              <Rocket className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-black tracking-tight text-white">Servo</span>
          </div>
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors">
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </button>
          )}
        </div>
      </nav>

      {/* --- BACKGROUND FX --- */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-indigo-600/20 rounded-full blur-[120px]"></div>
        <div className="absolute -bottom-[20%] -right-[10%] w-[50%] h-[50%] bg-purple-600/20 rounded-full blur-[120px]"></div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10 animate-in fade-in zoom-in-95 duration-500 pt-24">
        <div className="max-w-md w-full">
          <div className="text-center mb-10">
            <div className="w-20 h-20 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-[2rem] flex items-center justify-center mx-auto shadow-2xl shadow-indigo-500/30 mb-6">
              <Lock className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-4xl font-black tracking-tighter text-white mb-2">Servo <span className="text-indigo-500">Pro</span></h1>
            <p className="text-slate-400 text-sm font-medium">Enterprise Advertising Intelligence</p>
          </div>

          <div className="liquid-glass-premium rounded-[2.5rem] p-8 shadow-2xl border border-white/20">
            <div className="flex bg-black/20 p-1 rounded-xl mb-8">
              <button onClick={() => setIsLogin(true)} className={`flex-1 py-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${isLogin ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}>Log In</button>
              <button onClick={() => setIsLogin(false)} className={`flex-1 py-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${!isLogin ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}>Register</button>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              {!isLogin && (
                <div className="space-y-1 animate-in slide-in-from-top-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-black/30 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white text-sm outline-none focus:border-indigo-500 transition-all placeholder-slate-600"
                      placeholder="John Doe"
                      required={!isLogin}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Email</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white text-sm outline-none focus:border-indigo-500 transition-all placeholder-slate-600"
                    placeholder="name@company.com"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white text-sm outline-none focus:border-indigo-500 transition-all placeholder-slate-600"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex items-center gap-2 text-xs font-bold text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0" /> <span className="flex-1">{error}</span>
                </div>
              )}

              <button type="submit" disabled={loading} className="w-full py-4 bg-white hover:bg-slate-200 text-slate-900 font-black rounded-2xl uppercase tracking-widest text-xs transition-all shadow-lg flex items-center justify-center gap-2 mt-4">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                {isLogin ? 'Access Dashboard' : 'Create Account'}
              </button>
            </form>

            <div className="flex items-center gap-4 my-6">
              <div className="h-px bg-white/10 flex-1" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Or Continue With</span>
              <div className="h-px bg-white/10 flex-1" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button onClick={handleGoogle} disabled={loading} className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black rounded-2xl uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2">
                <Chrome className="w-4 h-4" /> Google
              </button>
              <button onClick={handleFacebook} disabled={loading} className="w-full py-4 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-white font-black rounded-2xl uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2">
                <Facebook className="w-4 h-4" /> Facebook
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
