import React, { useState, useEffect, createContext, useContext, useRef, useCallback } from 'react';
import { Routes, Route, useLocation, useNavigate, Link, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  House, Car, Wallet, Lightning, Trophy, Plus, User, SignOut, 
  MagnifyingGlass, List, ArrowRight, Eye, Sparkle, Hexagon,
  Buildings, CarProfile, Image as ImageIcon, X, Check, Copy,
  Heart, ShareNetwork, Bell, Download, Funnel, WifiSlash, Gear, Users
} from '@phosphor-icons/react';
import { Toaster, toast } from 'sonner';
import { usePWAInstall, useOnlineStatus, useShare, useDebounce, useHaptics } from './hooks/usePWA';
import './App.css';

const API_URL = process.env.REACT_APP_BACKEND_URL || '';

// ============ CONTEXT ============
const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

// ============ API HELPERS ============
const api = {
  async fetch(endpoint, options = {}) {
    const res = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ detail: 'Request failed' }));
      throw new Error(error.detail || 'Request failed');
    }
    return res.json();
  },
  get: (endpoint) => api.fetch(endpoint),
  post: (endpoint, data) => api.fetch(endpoint, { method: 'POST', body: JSON.stringify(data) }),
  delete: (endpoint) => api.fetch(endpoint, { method: 'DELETE' }),
};

// ============ AUTH CALLBACK ============
function AuthCallback() {
  const navigate = useNavigate();
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const hash = window.location.hash;
    const sessionIdMatch = hash.match(/session_id=([^&]+)/);
    
    if (sessionIdMatch) {
      const sessionId = sessionIdMatch[1];
      
      fetch(`${API_URL}/api/auth/session`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Session-ID': sessionId, 'Content-Type': 'application/json' },
      })
        .then(res => res.json())
        .then(user => {
          window.history.replaceState(null, '', '/dashboard');
          navigate('/dashboard', { state: { user }, replace: true });
        })
        .catch(err => {
          console.error('Auth error:', err);
          navigate('/login', { replace: true });
        });
    } else {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-neutral-400">Authenticating...</p>
      </div>
    </div>
  );
}

// ============ PROTECTED ROUTE ============
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user && !location.state?.user) {
      navigate('/login', { replace: true });
    }
  }, [user, loading, navigate, location.state]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return user ? children : null;
}

// ============ PWA COMPONENTS ============
function PWAInstallBanner() {
  const { isInstallable, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);

  if (!isInstallable || dismissed) return null;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:w-96 z-50"
    >
      <div className="glass-heavy p-4 rounded-xl flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent-purple flex items-center justify-center">
          <Download size={24} className="text-white" />
        </div>
        <div className="flex-1">
          <p className="font-bold text-sm">Install AtLas Prime</p>
          <p className="text-xs text-neutral-400">Get the full app experience</p>
        </div>
        <button
          onClick={() => { install(); setDismissed(true); }}
          className="btn-primary px-4 py-2 text-sm rounded"
          data-testid="pwa-install-btn"
        >
          <span>Install</span>
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="p-2 hover:bg-white/10 rounded-lg"
        >
          <X size={16} />
        </button>
      </div>
    </motion.div>
  );
}

function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <motion.div
      initial={{ y: -50 }}
      animate={{ y: 0 }}
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50"
    >
      <div className="glass-heavy px-4 py-2 rounded-full flex items-center gap-2 text-amber-400">
        <WifiSlash size={18} />
        <span className="text-sm font-medium">You're offline</span>
      </div>
    </motion.div>
  );
}

// ============ COMPONENTS ============
function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notificationCount, setNotificationCount] = useState(0);

  useEffect(() => {
    if (user) {
      api.get('/api/notifications/unread-count')
        .then(data => setNotificationCount(data.count))
        .catch(() => {});
    }
  }, [user]);

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 glass-heavy">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3" data-testid="nav-logo">
          <Hexagon size={40} weight="duotone" className="text-primary" />
          <span className="font-unbounded font-bold text-xl tracking-tight">
            AtLas <span className="gradient-text">Prime</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <Link to="/marketplace" className="text-neutral-300 hover:text-primary transition-colors" data-testid="nav-marketplace">
            Marketplace
          </Link>
          <Link to="/leaderboard" className="text-neutral-300 hover:text-primary transition-colors" data-testid="nav-leaderboard">
            Leaderboard
          </Link>
          {user && (
            <>
              <Link to="/favorites" className="text-neutral-300 hover:text-primary transition-colors" data-testid="nav-favorites">
                Favorites
              </Link>
              <Link to="/create" className="text-neutral-300 hover:text-primary transition-colors" data-testid="nav-create">
                Create Listing
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-2 px-4 py-2 glass rounded-full" data-testid="energy-display">
                <Lightning size={20} weight="fill" className="text-secondary" />
                <span className="font-mono text-secondary font-bold">{user.energy_points || 0}</span>
              </div>
              <button
                onClick={() => navigate('/notifications')}
                className="relative p-2 glass rounded-full hover:bg-white/10 transition-colors"
                data-testid="nav-notifications"
              >
                <Bell size={20} />
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-accent-error text-white text-xs rounded-full flex items-center justify-center">
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-2 px-4 py-2 glass rounded-full hover:bg-white/10 transition-colors"
                data-testid="nav-dashboard"
              >
                {user.picture ? (
                  <img src={user.picture} alt="" className="w-6 h-6 rounded-full" />
                ) : (
                  <User size={20} />
                )}
                <span className="hidden sm:inline">{user.name?.split(' ')[0]}</span>
              </button>
              <button
                onClick={logout}
                className="p-2 glass rounded-full hover:bg-white/10 transition-colors"
                data-testid="nav-logout"
              >
                <SignOut size={20} />
              </button>
            </>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="btn-primary px-6 py-2 rounded"
              data-testid="nav-login"
            >
              <span>Connect</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}

function EnergyHUD() {
  const { user } = useAuth();
  
  if (!user) return null;

  return (
    <div className="hud-overlay bottom-6 right-6" data-testid="energy-hud">
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-heavy p-4 rounded-xl"
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-secondary to-yellow-600 flex items-center justify-center">
            <Lightning size={24} weight="fill" className="text-black" />
          </div>
          <div>
            <p className="text-xs text-neutral-400 uppercase tracking-wider">Energy</p>
            <p className="font-mono text-2xl font-bold text-secondary" data-testid="hud-energy-value">
              {user.energy_points || 0}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ============ PAGES ============

// Landing Page
function LandingPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ total_listings: 0, total_users: 0, total_nfts_minted: 0, total_energy_generated: 0 });

  useEffect(() => {
    api.get('/api/stats').then(setStats).catch(console.error);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center pt-20">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[128px]" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-purple/20 rounded-full blur-[128px]" />
        </div>
        
        <div className="relative max-w-7xl mx-auto px-6 py-20">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h1 className="font-unbounded text-5xl lg:text-7xl font-bold leading-tight mb-6">
                Own The <span className="gradient-text">Future</span> of Real Assets
              </h1>
              <p className="text-xl text-neutral-400 mb-8 max-w-lg">
                The first NFT marketplace combining real estate, vehicles, and interactive 
                metaverse walkthroughs. Every tap generates energy. Every click builds value.
              </p>
              <div className="flex flex-wrap gap-4">
                <button
                  onClick={() => navigate('/marketplace')}
                  className="btn-primary px-8 py-4 text-lg rounded"
                  data-testid="hero-explore-btn"
                >
                  <span>Explore Marketplace</span>
                </button>
                <button
                  onClick={() => navigate('/login')}
                  className="btn-secondary px-8 py-4 text-lg rounded"
                  data-testid="hero-connect-btn"
                >
                  Connect Wallet
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <div className="relative aspect-square max-w-lg mx-auto">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-accent-purple/30 rounded-3xl blur-2xl" />
                <div className="relative glass rounded-3xl p-6 overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1767950470198-c9cd97f8ed87?w=600&q=80"
                    alt="Luxury Property"
                    className="w-full h-full object-cover rounded-2xl"
                  />
                  <div className="absolute bottom-6 left-6 right-6 glass-heavy rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400">Featured NFT</p>
                        <p className="font-unbounded font-bold">Modern Villa #2847</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-neutral-400">Price</p>
                        <p className="font-mono text-secondary font-bold">12.5 ETH</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-20"
          >
            {[
              { label: 'Total Listings', value: stats.total_listings, icon: List },
              { label: 'Active Users', value: stats.total_users, icon: User },
              { label: 'NFTs Minted', value: stats.total_nfts_minted, icon: Hexagon },
              { label: 'Energy Generated', value: stats.total_energy_generated, icon: Lightning },
            ].map((stat, i) => (
              <div key={i} className="glass p-6 rounded-xl" data-testid={`stat-${stat.label.toLowerCase().replace(' ', '-')}`}>
                <stat.icon size={32} weight="duotone" className="text-primary mb-4" />
                <p className="font-mono text-3xl font-bold mb-1">{stat.value.toLocaleString()}</p>
                <p className="text-sm text-neutral-400">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-unbounded text-4xl font-bold text-center mb-16">
            Three Markets, <span className="gradient-text">One Platform</span>
          </h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: Buildings,
                title: 'Real Estate NFTs',
                description: 'List properties with interactive 3D walkthroughs. Virtual tours powered by AI.',
                image: 'https://images.unsplash.com/photo-1757924432508-d4e92411caeb?w=400&q=80',
              },
              {
                icon: CarProfile,
                title: 'Vehicle NFTs',
                description: 'Showcase vehicles with 360° interior views. Every angle, every detail.',
                image: 'https://images.unsplash.com/photo-1767838533907-294330d1228b?w=400&q=80',
              },
              {
                icon: Lightning,
                title: 'Energy Points',
                description: 'Every tap and click generates energy. Climb the leaderboard, earn rewards.',
                image: 'https://images.unsplash.com/photo-1764258560296-04404549a022?w=400&q=80',
              },
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="nft-card rounded-2xl overflow-hidden"
              >
                <div className="h-48 overflow-hidden">
                  <img src={feature.image} alt={feature.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-6">
                  <feature.icon size={40} weight="duotone" className="text-primary mb-4" />
                  <h3 className="font-unbounded text-xl font-bold mb-2">{feature.title}</h3>
                  <p className="text-neutral-400">{feature.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// Login Page
function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [referralInfo, setReferralInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);

  // Check for referral code in URL
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref');
    if (ref) {
      setReferralCode(ref);
      setMode('register');
      // Validate the referral code
      api.get(`/api/referral/validate/${ref}`)
        .then(data => {
          if (data.valid) {
            setReferralInfo(data);
            toast.success(`You were referred by ${data.referrer_name}! You'll get +${data.bonus_energy} bonus energy!`);
          }
        })
        .catch(() => {});
    }
  }, [location.search]);

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'register') {
        const result = await api.post('/api/auth/register', { email, password, name, referral_code: referralCode });
        if (result.was_referred) {
          toast.success(`Account created! You received +${150 + 100} bonus energy from referral!`);
        } else {
          toast.success('Account created! Welcome to AtLas Prime');
        }
      } else {
        await api.post('/api/auth/login', { email, password });
        toast.success('Welcome back!');
      }
      const userData = await api.get('/api/auth/me');
      login(userData);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleWalletConnect = async (walletType) => {
    setShowWalletModal(false);
    // Simulate wallet connection
    const mockAddress = `0x${Array(40).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')}`;
    
    try {
      const result = await api.post('/api/auth/wallet', {
        wallet_address: mockAddress,
        signature: 'mock_signature',
        message: 'Sign in to AtLas Prime'
      });
      toast.success(`Connected with ${walletType}!`);
      const userData = await api.get('/api/auth/me');
      login(userData);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 pt-24">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/3 w-96 h-96 bg-primary/10 rounded-full blur-[128px]" />
        <div className="absolute bottom-1/3 right-1/3 w-96 h-96 bg-accent-purple/10 rounded-full blur-[128px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md"
      >
        <div className="glass rounded-2xl p-8">
          <div className="text-center mb-8">
            <Hexagon size={48} weight="duotone" className="text-primary mx-auto mb-4" />
            <h1 className="font-unbounded text-2xl font-bold">
              {mode === 'login' ? 'Welcome Back' : 'Join AtLas Prime'}
            </h1>
            <p className="text-neutral-400 mt-2">
              {mode === 'login' ? 'Sign in to continue' : 'Create your account'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="Your name"
                    required
                    data-testid="register-name-input"
                  />
                </div>
                {/* Referral Code Field */}
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">
                    Referral Code <span className="text-neutral-500">(optional)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      className={`input-cyber w-full h-12 px-4 rounded ${referralInfo ? 'border-accent-success' : ''}`}
                      placeholder="ATLAS12345678"
                      data-testid="referral-code-input"
                    />
                    {referralInfo && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Check size={20} className="text-accent-success" />
                      </div>
                    )}
                  </div>
                  {referralInfo && (
                    <p className="text-xs text-accent-success mt-1">
                      Referred by {referralInfo.referrer_name} • +{referralInfo.bonus_energy} bonus energy!
                    </p>
                  )}
                </div>
              </>
            )}
            <div>
              <label className="block text-sm text-neutral-400 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-cyber w-full h-12 px-4 rounded"
                placeholder="you@example.com"
                required
                data-testid="login-email-input"
              />
            </div>
            <div>
              <label className="block text-sm text-neutral-400 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-cyber w-full h-12 px-4 rounded"
                placeholder="••••••••"
                required
                data-testid="login-password-input"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full h-12 rounded disabled:opacity-50"
              data-testid="login-submit-btn"
            >
              <span>{loading ? 'Loading...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-background-paper text-neutral-400">or continue with</span>
            </div>
          </div>

          <div className="space-y-3">
            <button
              onClick={handleGoogleLogin}
              className="btn-secondary w-full h-12 rounded flex items-center justify-center gap-3"
              data-testid="google-login-btn"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </button>

            <button
              onClick={() => setShowWalletModal(true)}
              className="btn-secondary w-full h-12 rounded flex items-center justify-center gap-3"
              data-testid="wallet-connect-btn"
            >
              <Wallet size={20} />
              Connect Wallet
            </button>
          </div>

          <p className="text-center text-sm text-neutral-400 mt-6">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="text-primary hover:underline"
              data-testid="toggle-auth-mode"
            >
              {mode === 'login' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </motion.div>

      {/* Wallet Modal */}
      <AnimatePresence>
        {showWalletModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowWalletModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="glass-heavy rounded-2xl p-6 w-full max-w-sm"
              onClick={(e) => e.stopPropagation()}
              data-testid="wallet-modal"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-unbounded text-lg font-bold">Connect Wallet</h3>
                <button onClick={() => setShowWalletModal(false)} className="p-2 hover:bg-white/10 rounded-lg">
                  <X size={20} />
                </button>
              </div>
              
              <div className="space-y-3">
                {[
                  { name: 'MetaMask', color: '#F6851B', icon: '🦊' },
                  { name: 'Coinbase Wallet', color: '#0052FF', icon: '💙' },
                  { name: 'WalletConnect', color: '#3B99FC', icon: '🔗' },
                ].map((wallet) => (
                  <button
                    key={wallet.name}
                    onClick={() => handleWalletConnect(wallet.name)}
                    className="w-full flex items-center gap-4 p-4 glass rounded-xl hover:bg-white/10 transition-colors"
                    data-testid={`wallet-${wallet.name.toLowerCase().replace(' ', '-')}`}
                  >
                    <span className="text-2xl">{wallet.icon}</span>
                    <span className="font-medium">{wallet.name}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Dashboard Page
function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [listings, setListings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/my-listings'),
      api.get('/api/energy/my-stats')
    ])
      .then(([listingsData, statsData]) => {
        setListings(listingsData);
        setStats(statsData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center pt-20">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="dashboard-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="font-unbounded text-3xl font-bold">
              Welcome, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
            </h1>
            <p className="text-neutral-400 mt-2">Manage your listings and track your energy</p>
          </div>
          <button
            onClick={() => navigate('/create')}
            className="btn-primary px-6 py-3 rounded flex items-center gap-2"
            data-testid="create-listing-btn"
          >
            <Plus size={20} weight="bold" />
            <span>Create Listing</span>
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="glass p-6 rounded-xl" data-testid="dashboard-energy-stat">
            <Lightning size={32} weight="duotone" className="text-secondary mb-4" />
            <p className="font-mono text-3xl font-bold text-secondary">{user?.energy_points || 0}</p>
            <p className="text-sm text-neutral-400">Energy Points</p>
          </div>
          <div className="glass p-6 rounded-xl" data-testid="dashboard-rank-stat">
            <Trophy size={32} weight="duotone" className="text-primary mb-4" />
            <p className="font-mono text-3xl font-bold">#{stats?.rank || '-'}</p>
            <p className="text-sm text-neutral-400">Global Rank</p>
          </div>
          <div className="glass p-6 rounded-xl" data-testid="dashboard-listings-stat">
            <List size={32} weight="duotone" className="text-accent-purple mb-4" />
            <p className="font-mono text-3xl font-bold">{listings.length}</p>
            <p className="text-sm text-neutral-400">My Listings</p>
          </div>
          <div className="glass p-6 rounded-xl" data-testid="dashboard-nfts-stat">
            <Hexagon size={32} weight="duotone" className="text-accent-pink mb-4" />
            <p className="font-mono text-3xl font-bold">{listings.filter(l => l.nft_minted).length}</p>
            <p className="text-sm text-neutral-400">NFTs Minted</p>
          </div>
        </div>

        {/* Referral Banner */}
        <div className="glass p-6 rounded-xl mb-12 bg-gradient-to-r from-secondary/10 to-amber-600/10 border border-secondary/30">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-secondary to-amber-600 flex items-center justify-center">
                <Users size={28} className="text-black" />
              </div>
              <div>
                <h3 className="font-unbounded font-bold text-lg">Invite Friends & Earn</h3>
                <p className="text-neutral-400 text-sm">
                  Get <span className="text-secondary font-bold">+250 energy</span> for each friend you refer!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-center">
                <p className="text-xs text-neutral-400">Your Referrals</p>
                <p className="font-mono text-2xl font-bold">{user?.referral_count || 0}</p>
              </div>
              <button
                onClick={() => navigate('/referral')}
                className="btn-primary px-6 py-3 rounded flex items-center gap-2"
                data-testid="referral-btn"
              >
                <span>Invite Friends</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* My Listings */}
        <div>
          <h2 className="font-unbounded text-xl font-bold mb-6">My Listings</h2>
          {listings.length === 0 ? (
            <div className="glass p-12 rounded-xl text-center">
              <ImageIcon size={48} weight="duotone" className="text-neutral-500 mx-auto mb-4" />
              <p className="text-neutral-400 mb-4">You haven't created any listings yet</p>
              <button
                onClick={() => navigate('/create')}
                className="btn-primary px-6 py-3 rounded"
                data-testid="empty-create-btn"
              >
                <span>Create Your First Listing</span>
              </button>
            </div>
          ) : (
            <div className="bento-grid">
              {listings.map((listing) => (
                <ListingCard key={listing.listing_id} listing={listing} showActions />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Marketplace Page
function MarketplacePage() {
  const { user, addEnergy } = useAuth();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');

  useEffect(() => {
    const params = category !== 'all' ? `?category=${category}` : '';
    api.get(`/api/listings${params}`)
      .then(setListings)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="marketplace-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="font-unbounded text-3xl font-bold">
              <span className="gradient-text">Marketplace</span>
            </h1>
            <p className="text-neutral-400 mt-2">Discover unique real estate and vehicle NFTs</p>
          </div>

          <div className="flex items-center gap-3">
            {['all', 'real_estate', 'vehicle'].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-4 py-2 rounded-full transition-colors ${
                  category === cat ? 'bg-primary text-black font-bold' : 'glass hover:bg-white/10'
                }`}
                data-testid={`filter-${cat}`}
              >
                {cat === 'all' ? 'All' : cat === 'real_estate' ? 'Real Estate' : 'Vehicles'}
              </button>
            ))}
          </div>
        </div>

        {/* Listings Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : listings.length === 0 ? (
          <div className="glass p-12 rounded-xl text-center">
            <MagnifyingGlass size={48} weight="duotone" className="text-neutral-500 mx-auto mb-4" />
            <p className="text-neutral-400">No listings found in this category</p>
          </div>
        ) : (
          <div className="bento-grid">
            {listings.map((listing) => (
              <ListingCard key={listing.listing_id} listing={listing} onInteract={addEnergy} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Listing Card Component
function ListingCard({ listing, showActions, onInteract, onFavoriteChange }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { share } = useShare();
  const { vibrate } = useHaptics();
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    if (user) {
      api.get(`/api/favorites/check/${listing.listing_id}`)
        .then(data => setIsFavorite(data.is_favorite))
        .catch(() => {});
    }
  }, [user, listing.listing_id]);

  const handleClick = async () => {
    if (user && onInteract) {
      try {
        await api.post('/api/energy/add', { action: 'click', listing_id: listing.listing_id });
        onInteract(1);
      } catch (err) {
        console.error(err);
      }
    }
    navigate(`/listing/${listing.listing_id}`);
  };

  const handleFavorite = async (e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please login to add favorites');
      return;
    }
    vibrate(50);
    try {
      if (isFavorite) {
        await api.post('/api/favorites/remove', { listing_id: listing.listing_id });
        toast.success('Removed from favorites');
      } else {
        await api.post('/api/favorites/add', { listing_id: listing.listing_id });
        toast.success('Added to favorites');
      }
      setIsFavorite(!isFavorite);
      onFavoriteChange?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleShare = async (e) => {
    e.stopPropagation();
    vibrate(50);
    const url = `${window.location.origin}/listing/${listing.listing_id}`;
    const result = await share({
      title: listing.title,
      text: `Check out this ${listing.category === 'real_estate' ? 'property' : 'vehicle'} on AtLas Prime!`,
      url
    });
    
    if (user && result) {
      api.post(`/api/share/listing/${listing.listing_id}`).catch(() => {});
      toast.success(result === 'clipboard' ? 'Link copied!' : 'Shared successfully! +10 Energy');
    }
  };

  const handleMintNFT = async (e) => {
    e.stopPropagation();
    try {
      await api.post(`/api/listings/${listing.listing_id}/mint-nft`);
      toast.success('NFT minted successfully! +100 Energy');
      window.location.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      onClick={handleClick}
      className="nft-card rounded-2xl cursor-pointer"
      data-testid={`listing-card-${listing.listing_id}`}
    >
      <div className="relative h-48 overflow-hidden">
        <img
          src={listing.images?.[0] || 'https://images.unsplash.com/photo-1767950470198-c9cd97f8ed87?w=400&q=80'}
          alt={listing.title}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        {listing.nft_minted && (
          <div className="absolute top-3 right-3 px-3 py-1 bg-secondary/90 text-black text-xs font-bold rounded-full flex items-center gap-1">
            <Hexagon size={14} weight="fill" />
            NFT
          </div>
        )}
        <div className="absolute top-3 left-3 px-3 py-1 glass-heavy text-xs rounded-full">
          {listing.category === 'real_estate' ? (
            <span className="flex items-center gap-1"><House size={14} /> Real Estate</span>
          ) : (
            <span className="flex items-center gap-1"><Car size={14} /> Vehicle</span>
          )}
        </div>
        {/* Action buttons overlay */}
        <div className="absolute bottom-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={handleFavorite}
            className={`p-2 rounded-full transition-colors ${isFavorite ? 'bg-accent-error text-white' : 'glass-heavy hover:bg-white/20'}`}
            data-testid="favorite-btn"
          >
            <Heart size={18} weight={isFavorite ? 'fill' : 'regular'} />
          </button>
          <button
            onClick={handleShare}
            className="p-2 glass-heavy rounded-full hover:bg-white/20 transition-colors"
            data-testid="share-btn"
          >
            <ShareNetwork size={18} />
          </button>
        </div>
      </div>
      
      <div className="p-5">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-unbounded font-bold text-lg truncate flex-1">{listing.title}</h3>
          <div className="flex gap-1 ml-2">
            <button
              onClick={handleFavorite}
              className={`p-1.5 rounded-lg transition-colors ${isFavorite ? 'text-accent-error' : 'text-neutral-400 hover:text-white'}`}
            >
              <Heart size={18} weight={isFavorite ? 'fill' : 'regular'} />
            </button>
            <button
              onClick={handleShare}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white transition-colors"
            >
              <ShareNetwork size={18} />
            </button>
          </div>
        </div>
        <p className="text-neutral-400 text-sm line-clamp-2 mb-4">{listing.description}</p>
        
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-neutral-500">Price</p>
            <p className="font-mono text-lg font-bold text-secondary">
              {listing.price} {listing.currency}
            </p>
          </div>
          <div className="flex items-center gap-2 text-neutral-400 text-sm">
            <Eye size={16} />
            {listing.views || 0}
          </div>
        </div>

        {showActions && !listing.nft_minted && (
          <button
            onClick={handleMintNFT}
            className="mt-4 w-full btn-secondary py-2 rounded flex items-center justify-center gap-2"
            data-testid="mint-nft-btn"
          >
            <Sparkle size={16} />
            Mint as NFT
          </button>
        )}
      </div>
    </motion.div>
  );
}

// Listing Detail Page
function ListingDetailPage() {
  const { user, addEnergy } = useAuth();
  const { listing_id } = useParams();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    api.get(`/api/listings/${listing_id}`)
      .then(data => {
        setListing(data);
        // Log view for energy
        if (user) {
          api.post('/api/energy/add', { action: 'view', listing_id }).catch(console.error);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [listing_id, user]);

  const handleImageClick = async () => {
    if (user) {
      try {
        const result = await api.post('/api/energy/add', { action: 'walkthrough', listing_id });
        addEnergy(5);
        toast.success(`+${result.points_added} Energy for walkthrough interaction!`);
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center pt-20">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center pt-20">
        <p className="text-neutral-400">Listing not found</p>
      </div>
    );
  }

  const images = listing.images?.length > 0 
    ? listing.images 
    : ['https://images.unsplash.com/photo-1767950470198-c9cd97f8ed87?w=800&q=80'];

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="listing-detail-page">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12">
          {/* Images */}
          <div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="relative aspect-[4/3] rounded-2xl overflow-hidden glass cursor-pointer"
              onClick={handleImageClick}
              data-testid="main-image"
            >
              <img
                src={images[activeImage]}
                alt={listing.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-black/40">
                <div className="text-center">
                  <Eye size={48} className="mx-auto mb-2" />
                  <p className="font-bold">Click for Walkthrough</p>
                  <p className="text-sm text-neutral-300">+5 Energy</p>
                </div>
              </div>
              {listing.nft_minted && (
                <div className="absolute top-4 right-4 px-4 py-2 bg-secondary text-black font-bold rounded-full flex items-center gap-2">
                  <Hexagon size={18} weight="fill" />
                  NFT #{listing.nft_token_id}
                </div>
              )}
            </motion.div>

            {images.length > 1 && (
              <div className="flex gap-3 mt-4 overflow-x-auto pb-2">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-colors ${
                      activeImage === i ? 'border-primary' : 'border-transparent'
                    }`}
                    data-testid={`thumbnail-${i}`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              {listing.category === 'real_estate' ? (
                <span className="px-3 py-1 glass text-sm rounded-full flex items-center gap-1">
                  <House size={16} /> Real Estate
                </span>
              ) : (
                <span className="px-3 py-1 glass text-sm rounded-full flex items-center gap-1">
                  <Car size={16} /> Vehicle
                </span>
              )}
              <span className="px-3 py-1 glass text-sm rounded-full flex items-center gap-1">
                <Eye size={16} /> {listing.views || 0} views
              </span>
            </div>

            <h1 className="font-unbounded text-3xl font-bold mb-4">{listing.title}</h1>
            <p className="text-neutral-400 mb-6">{listing.description}</p>

            <div className="glass p-6 rounded-xl mb-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm text-neutral-400">Price</p>
                  <p className="font-mono text-3xl font-bold text-secondary">
                    {listing.price} {listing.currency}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-neutral-400">Listed by</p>
                  <p className="font-medium">{listing.creator_name}</p>
                </div>
              </div>

              {/* Property/Vehicle Details */}
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
                {listing.location && (
                  <div>
                    <p className="text-xs text-neutral-500">Location</p>
                    <p className="font-medium">{listing.location}</p>
                  </div>
                )}
                {listing.bedrooms && (
                  <div>
                    <p className="text-xs text-neutral-500">Bedrooms</p>
                    <p className="font-medium">{listing.bedrooms}</p>
                  </div>
                )}
                {listing.bathrooms && (
                  <div>
                    <p className="text-xs text-neutral-500">Bathrooms</p>
                    <p className="font-medium">{listing.bathrooms}</p>
                  </div>
                )}
                {listing.sqft && (
                  <div>
                    <p className="text-xs text-neutral-500">Sq. Ft.</p>
                    <p className="font-medium">{listing.sqft.toLocaleString()}</p>
                  </div>
                )}
                {listing.make && (
                  <div>
                    <p className="text-xs text-neutral-500">Make</p>
                    <p className="font-medium">{listing.make}</p>
                  </div>
                )}
                {listing.model && (
                  <div>
                    <p className="text-xs text-neutral-500">Model</p>
                    <p className="font-medium">{listing.model}</p>
                  </div>
                )}
                {listing.year && (
                  <div>
                    <p className="text-xs text-neutral-500">Year</p>
                    <p className="font-medium">{listing.year}</p>
                  </div>
                )}
                {listing.mileage && (
                  <div>
                    <p className="text-xs text-neutral-500">Mileage</p>
                    <p className="font-medium">{listing.mileage.toLocaleString()} mi</p>
                  </div>
                )}
              </div>
            </div>

            <button
              className="btn-primary w-full py-4 rounded text-lg"
              data-testid="buy-btn"
            >
              <span>Contact Seller</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Create Listing Page
function CreateListingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'real_estate',
    price: '',
    currency: 'ETH',
    location: '',
    property_type: '',
    vehicle_type: '',
    bedrooms: '',
    bathrooms: '',
    sqft: '',
    year: '',
    mileage: '',
    make: '',
    model: '',
    images: [],
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const data = {
        ...formData,
        price: parseFloat(formData.price),
        bedrooms: formData.bedrooms ? parseInt(formData.bedrooms) : null,
        bathrooms: formData.bathrooms ? parseInt(formData.bathrooms) : null,
        sqft: formData.sqft ? parseInt(formData.sqft) : null,
        year: formData.year ? parseInt(formData.year) : null,
        mileage: formData.mileage ? parseInt(formData.mileage) : null,
      };
      
      await api.post('/api/listings', data);
      toast.success('Listing created successfully! +50 Energy');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, reader.result]
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="create-listing-page">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-unbounded text-3xl font-bold mb-2">
          Create <span className="gradient-text">New Listing</span>
        </h1>
        <p className="text-neutral-400 mb-8">List your property or vehicle on the marketplace</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Category Selection */}
          <div className="glass p-6 rounded-xl">
            <label className="block text-sm text-neutral-400 mb-4">Category</label>
            <div className="flex gap-4">
              {[
                { value: 'real_estate', label: 'Real Estate', icon: House },
                { value: 'vehicle', label: 'Vehicle', icon: Car },
              ].map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, category: cat.value }))}
                  className={`flex-1 p-4 rounded-xl border-2 transition-colors ${
                    formData.category === cat.value
                      ? 'border-primary bg-primary/10'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                  data-testid={`category-${cat.value}`}
                >
                  <cat.icon size={32} weight="duotone" className={formData.category === cat.value ? 'text-primary' : 'text-neutral-400'} />
                  <p className="mt-2 font-medium">{cat.label}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Basic Info */}
          <div className="glass p-6 rounded-xl space-y-4">
            <div>
              <label className="block text-sm text-neutral-400 mb-2">Title *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                className="input-cyber w-full h-12 px-4 rounded"
                placeholder="e.g., Modern Villa with Pool"
                required
                data-testid="title-input"
              />
            </div>
            <div>
              <label className="block text-sm text-neutral-400 mb-2">Description *</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                className="input-cyber w-full h-32 p-4 rounded resize-none"
                placeholder="Describe your listing..."
                required
                data-testid="description-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-neutral-400 mb-2">Price *</label>
                <input
                  type="number"
                  step="0.001"
                  value={formData.price}
                  onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                  className="input-cyber w-full h-12 px-4 rounded"
                  placeholder="0.00"
                  required
                  data-testid="price-input"
                />
              </div>
              <div>
                <label className="block text-sm text-neutral-400 mb-2">Currency</label>
                <select
                  value={formData.currency}
                  onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                  className="input-cyber w-full h-12 px-4 rounded"
                  data-testid="currency-select"
                >
                  <option value="ETH">ETH</option>
                  <option value="USDC">USDC</option>
                  <option value="USDT">USDT</option>
                </select>
              </div>
            </div>
          </div>

          {/* Category-specific fields */}
          {formData.category === 'real_estate' ? (
            <div className="glass p-6 rounded-xl space-y-4">
              <h3 className="font-unbounded font-bold mb-4">Property Details</h3>
              <div>
                <label className="block text-sm text-neutral-400 mb-2">Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                  className="input-cyber w-full h-12 px-4 rounded"
                  placeholder="City, State"
                  data-testid="location-input"
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Bedrooms</label>
                  <input
                    type="number"
                    value={formData.bedrooms}
                    onChange={(e) => setFormData(prev => ({ ...prev, bedrooms: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="0"
                    data-testid="bedrooms-input"
                  />
                </div>
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Bathrooms</label>
                  <input
                    type="number"
                    value={formData.bathrooms}
                    onChange={(e) => setFormData(prev => ({ ...prev, bathrooms: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="0"
                    data-testid="bathrooms-input"
                  />
                </div>
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Sq. Ft.</label>
                  <input
                    type="number"
                    value={formData.sqft}
                    onChange={(e) => setFormData(prev => ({ ...prev, sqft: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="0"
                    data-testid="sqft-input"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="glass p-6 rounded-xl space-y-4">
              <h3 className="font-unbounded font-bold mb-4">Vehicle Details</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Make</label>
                  <input
                    type="text"
                    value={formData.make}
                    onChange={(e) => setFormData(prev => ({ ...prev, make: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="e.g., Tesla"
                    data-testid="make-input"
                  />
                </div>
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Model</label>
                  <input
                    type="text"
                    value={formData.model}
                    onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="e.g., Model S"
                    data-testid="model-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Year</label>
                  <input
                    type="number"
                    value={formData.year}
                    onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="2024"
                    data-testid="year-input"
                  />
                </div>
                <div>
                  <label className="block text-sm text-neutral-400 mb-2">Mileage</label>
                  <input
                    type="number"
                    value={formData.mileage}
                    onChange={(e) => setFormData(prev => ({ ...prev, mileage: e.target.value }))}
                    className="input-cyber w-full h-12 px-4 rounded"
                    placeholder="0"
                    data-testid="mileage-input"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Images */}
          <div className="glass p-6 rounded-xl">
            <label className="block text-sm text-neutral-400 mb-4">Images</label>
            <div className="grid grid-cols-4 gap-4 mb-4">
              {formData.images.map((img, i) => (
                <div key={i} className="relative aspect-square rounded-lg overflow-hidden">
                  <img src={img} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({
                      ...prev,
                      images: prev.images.filter((_, idx) => idx !== i)
                    }))}
                    className="absolute top-1 right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <label className="aspect-square border-2 border-dashed border-white/20 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors">
                <Plus size={24} className="text-neutral-400" />
                <span className="text-xs text-neutral-400 mt-1">Add Image</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                  data-testid="image-upload"
                />
              </label>
            </div>
            <p className="text-xs text-neutral-500">Upload images for interactive walkthrough</p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-4 rounded text-lg disabled:opacity-50"
            data-testid="submit-listing-btn"
          >
            <span>{loading ? 'Creating...' : 'Create Listing'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

// Leaderboard Page
function LeaderboardPage() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/energy/leaderboard?limit=50')
      .then(setLeaderboard)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="leaderboard-page">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <Trophy size={64} weight="duotone" className="text-secondary mx-auto mb-4" />
          <h1 className="font-unbounded text-3xl font-bold">
            Energy <span className="gradient-text-gold">Leaderboard</span>
          </h1>
          <p className="text-neutral-400 mt-2">Top energy generators in the metaverse</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-3">
            {leaderboard.map((entry, i) => (
              <motion.div
                key={entry.user_id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`glass p-4 rounded-xl flex items-center gap-4 ${
                  entry.user_id === user?.user_id ? 'neon-border' : ''
                }`}
                data-testid={`leaderboard-entry-${i}`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                  i === 0 ? 'bg-yellow-500 text-black' :
                  i === 1 ? 'bg-neutral-400 text-black' :
                  i === 2 ? 'bg-amber-700 text-white' :
                  'bg-white/10'
                }`}>
                  {entry.rank}
                </div>
                <div className="flex-1">
                  <p className="font-medium">{entry.name}</p>
                  {entry.user_id === user?.user_id && (
                    <p className="text-xs text-primary">You</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Lightning size={20} weight="fill" className="text-secondary" />
                  <span className="font-mono font-bold text-secondary">
                    {entry.energy_points.toLocaleString()}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Favorites Page
function FavoritesPage() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadFavorites = () => {
    api.get('/api/favorites')
      .then(setFavorites)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFavorites();
  }, []);

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="favorites-page">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="font-unbounded text-3xl font-bold">
            My <span className="gradient-text">Favorites</span>
          </h1>
          <p className="text-neutral-400 mt-2">Listings you've saved for later</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : favorites.length === 0 ? (
          <div className="glass p-12 rounded-xl text-center">
            <Heart size={48} weight="duotone" className="text-neutral-500 mx-auto mb-4" />
            <p className="text-neutral-400 mb-4">No favorites yet</p>
            <Link to="/marketplace" className="btn-primary px-6 py-3 rounded inline-block">
              <span>Browse Marketplace</span>
            </Link>
          </div>
        ) : (
          <div className="bento-grid">
            {favorites.map((listing) => (
              <ListingCard 
                key={listing.listing_id} 
                listing={listing} 
                onFavoriteChange={loadFavorites}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Notifications Page
function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/notifications')
      .then(setNotifications)
      .catch(console.error)
      .finally(() => setLoading(false));
    
    // Mark as read when viewing
    api.post('/api/notifications/mark-read').catch(() => {});
  }, []);

  const getIcon = (type) => {
    switch (type) {
      case 'energy': return <Lightning size={20} weight="fill" className="text-secondary" />;
      case 'success': return <Check size={20} className="text-accent-success" />;
      case 'warning': return <Bell size={20} className="text-accent-warning" />;
      default: return <Bell size={20} className="text-primary" />;
    }
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="notifications-page">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="font-unbounded text-3xl font-bold">
            <span className="gradient-text">Notifications</span>
          </h1>
          <p className="text-neutral-400 mt-2">Stay updated with your activity</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="glass p-12 rounded-xl text-center">
            <Bell size={48} weight="duotone" className="text-neutral-500 mx-auto mb-4" />
            <p className="text-neutral-400">No notifications yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notif, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`glass p-4 rounded-xl flex items-start gap-4 ${!notif.read ? 'border border-primary/30' : ''}`}
              >
                <div className="w-10 h-10 rounded-full glass flex items-center justify-center">
                  {getIcon(notif.type)}
                </div>
                <div className="flex-1">
                  <p className="font-medium">{notif.title}</p>
                  <p className="text-sm text-neutral-400">{notif.message}</p>
                  <p className="text-xs text-neutral-500 mt-1">
                    {new Date(notif.created_at).toLocaleDateString()}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Search Page with Advanced Filters
function SearchPage() {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({
    category: '',
    minPrice: '',
    maxPrice: '',
    location: '',
    bedrooms: '',
    make: ''
  });
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const debouncedQuery = useDebounce(query, 300);

  useEffect(() => {
    if (debouncedQuery || Object.values(filters).some(v => v)) {
      performSearch();
    }
  }, [debouncedQuery, filters]);

  const performSearch = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedQuery) params.append('q', debouncedQuery);
    if (filters.category) params.append('category', filters.category);
    if (filters.minPrice) params.append('min_price', filters.minPrice);
    if (filters.maxPrice) params.append('max_price', filters.maxPrice);
    if (filters.location) params.append('location', filters.location);
    if (filters.bedrooms) params.append('bedrooms', filters.bedrooms);
    if (filters.make) params.append('make', filters.make);

    try {
      const data = await api.get(`/api/search?${params.toString()}`);
      setResults(data.listings);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="search-page">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="font-unbounded text-3xl font-bold mb-6">
            <span className="gradient-text">Search</span> Listings
          </h1>
          
          {/* Search Bar */}
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <MagnifyingGlass size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search properties, vehicles..."
                className="input-cyber w-full h-14 pl-12 pr-4 rounded-xl text-lg"
                data-testid="search-input"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`px-6 rounded-xl flex items-center gap-2 transition-colors ${showFilters ? 'bg-primary text-black' : 'glass hover:bg-white/10'}`}
              data-testid="filter-toggle"
            >
              <Funnel size={20} />
              Filters
            </button>
          </div>

          {/* Filters Panel */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="glass p-6 rounded-xl mt-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <select
                    value={filters.category}
                    onChange={(e) => setFilters(f => ({ ...f, category: e.target.value }))}
                    className="input-cyber h-12 px-4 rounded"
                  >
                    <option value="">All Categories</option>
                    <option value="real_estate">Real Estate</option>
                    <option value="vehicle">Vehicles</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Min Price"
                    value={filters.minPrice}
                    onChange={(e) => setFilters(f => ({ ...f, minPrice: e.target.value }))}
                    className="input-cyber h-12 px-4 rounded"
                  />
                  <input
                    type="number"
                    placeholder="Max Price"
                    value={filters.maxPrice}
                    onChange={(e) => setFilters(f => ({ ...f, maxPrice: e.target.value }))}
                    className="input-cyber h-12 px-4 rounded"
                  />
                  <input
                    type="text"
                    placeholder="Location"
                    value={filters.location}
                    onChange={(e) => setFilters(f => ({ ...f, location: e.target.value }))}
                    className="input-cyber h-12 px-4 rounded"
                  />
                  <input
                    type="number"
                    placeholder="Min Bedrooms"
                    value={filters.bedrooms}
                    onChange={(e) => setFilters(f => ({ ...f, bedrooms: e.target.value }))}
                    className="input-cyber h-12 px-4 rounded"
                  />
                  <input
                    type="text"
                    placeholder="Make (Vehicle)"
                    value={filters.make}
                    onChange={(e) => setFilters(f => ({ ...f, make: e.target.value }))}
                    className="input-cyber h-12 px-4 rounded"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Results */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : results.length === 0 ? (
          <div className="glass p-12 rounded-xl text-center">
            <MagnifyingGlass size={48} weight="duotone" className="text-neutral-500 mx-auto mb-4" />
            <p className="text-neutral-400">
              {query || Object.values(filters).some(v => v) ? 'No results found' : 'Start searching to find listings'}
            </p>
          </div>
        ) : (
          <>
            <p className="text-neutral-400 mb-6">{results.length} results found</p>
            <div className="bento-grid">
              {results.map((listing) => (
                <ListingCard key={listing.listing_id} listing={listing} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Referral Page
function ReferralPage() {
  const { user } = useAuth();
  const { share } = useShare();
  const { vibrate } = useHaptics();
  const [stats, setStats] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/api/referral/stats'),
      api.get('/api/referral/leaderboard')
    ])
      .then(([statsData, leaderboardData]) => {
        setStats(statsData);
        setLeaderboard(leaderboardData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const referralLink = `${window.location.origin}/login?ref=${user?.referral_code || ''}`;

  const handleCopy = async () => {
    vibrate(50);
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success('Referral link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Failed to copy');
    }
  };

  const handleShare = async () => {
    vibrate(50);
    const result = await share({
      title: 'Join AtLas Prime!',
      text: `Join me on AtLas Prime - the NFT metaverse marketplace! Use my referral code ${user?.referral_code} to get +150 bonus energy!`,
      url: referralLink
    });
    if (result) {
      toast.success(result === 'clipboard' ? 'Link copied!' : 'Shared successfully!');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center pt-20">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-6" data-testid="referral-page">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-secondary to-amber-600 flex items-center justify-center">
            <User size={40} className="text-black" />
          </div>
          <h1 className="font-unbounded text-3xl font-bold mb-2">
            Invite Friends, <span className="gradient-text-gold">Earn Energy</span>
          </h1>
          <p className="text-neutral-400 max-w-lg mx-auto">
            Share your referral code and earn <span className="text-secondary font-bold">+{stats?.referrer_bonus || 250} energy</span> for every friend who joins. 
            They get <span className="text-secondary font-bold">+{stats?.referee_bonus || 150} bonus energy</span> too!
          </p>
        </div>

        {/* Referral Code Card */}
        <div className="glass p-8 rounded-2xl mb-8">
          <div className="text-center mb-6">
            <p className="text-sm text-neutral-400 mb-2">Your Referral Code</p>
            <p className="font-mono text-4xl font-bold text-secondary tracking-wider" data-testid="referral-code">
              {user?.referral_code || 'N/A'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
            <div className="flex-1 relative">
              <input
                type="text"
                value={referralLink}
                readOnly
                className="input-cyber w-full h-12 px-4 pr-12 rounded text-sm"
              />
              <button
                onClick={handleCopy}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:bg-white/10 rounded"
                data-testid="copy-link-btn"
              >
                {copied ? <Check size={20} className="text-accent-success" /> : <Copy size={20} />}
              </button>
            </div>
            <button
              onClick={handleShare}
              className="btn-primary px-6 h-12 rounded flex items-center justify-center gap-2"
              data-testid="share-referral-btn"
            >
              <ShareNetwork size={20} />
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-6 mb-12">
          <div className="glass p-6 rounded-xl text-center">
            <User size={32} weight="duotone" className="text-primary mx-auto mb-3" />
            <p className="font-mono text-3xl font-bold">{stats?.referral_count || 0}</p>
            <p className="text-sm text-neutral-400">Friends Referred</p>
          </div>
          <div className="glass p-6 rounded-xl text-center">
            <Lightning size={32} weight="fill" className="text-secondary mx-auto mb-3" />
            <p className="font-mono text-3xl font-bold text-secondary">{stats?.total_energy_earned || 0}</p>
            <p className="text-sm text-neutral-400">Energy Earned</p>
          </div>
          <div className="glass p-6 rounded-xl text-center">
            <Trophy size={32} weight="duotone" className="text-accent-purple mx-auto mb-3" />
            <p className="font-mono text-3xl font-bold">
              #{leaderboard.findIndex(l => l.user_id === user?.user_id) + 1 || '-'}
            </p>
            <p className="text-sm text-neutral-400">Referral Rank</p>
          </div>
        </div>

        {/* Recent Referrals */}
        {stats?.recent_referrals?.length > 0 && (
          <div className="mb-12">
            <h2 className="font-unbounded text-xl font-bold mb-4">Recent Referrals</h2>
            <div className="space-y-3">
              {stats.recent_referrals.map((ref, i) => (
                <div key={i} className="glass p-4 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent-purple flex items-center justify-center">
                      <User size={20} className="text-white" />
                    </div>
                    <div>
                      <p className="font-medium">{ref.referee_name}</p>
                      <p className="text-xs text-neutral-400">
                        {new Date(ref.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-secondary">
                    <Lightning size={18} weight="fill" />
                    <span className="font-mono font-bold">+{ref.energy_awarded}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Top Referrers Leaderboard */}
        <div>
          <h2 className="font-unbounded text-xl font-bold mb-4">Top Referrers</h2>
          {leaderboard.length === 0 ? (
            <div className="glass p-8 rounded-xl text-center">
              <Trophy size={48} weight="duotone" className="text-neutral-500 mx-auto mb-4" />
              <p className="text-neutral-400">Be the first to refer friends!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {leaderboard.map((entry, i) => (
                <motion.div
                  key={entry.user_id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`glass p-4 rounded-xl flex items-center gap-4 ${
                    entry.user_id === user?.user_id ? 'neon-border' : ''
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                    i === 0 ? 'bg-yellow-500 text-black' :
                    i === 1 ? 'bg-neutral-400 text-black' :
                    i === 2 ? 'bg-amber-700 text-white' :
                    'bg-white/10'
                  }`}>
                    {entry.rank}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{entry.name}</p>
                    <p className="text-xs text-neutral-400">{entry.referral_count} referrals</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lightning size={20} weight="fill" className="text-secondary" />
                    <span className="font-mono font-bold text-secondary">
                      {entry.energy_earned.toLocaleString()}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* How It Works */}
        <div className="mt-12 glass p-8 rounded-2xl">
          <h2 className="font-unbounded text-xl font-bold mb-6 text-center">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: 1, title: 'Share Your Code', desc: 'Copy your unique referral link or share directly' },
              { step: 2, title: 'Friend Signs Up', desc: 'They create an account using your referral code' },
              { step: 3, title: 'Both Earn Energy', desc: `You get +${stats?.referrer_bonus || 250}, they get +${stats?.referee_bonus || 150}` }
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gradient-to-br from-primary to-accent-purple flex items-center justify-center font-bold text-lg">
                  {item.step}
                </div>
                <h3 className="font-bold mb-2">{item.title}</h3>
                <p className="text-sm text-neutral-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ MAIN APP ============
function AppContent() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = (userData) => {
    setUser(userData);
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (err) {
      console.error(err);
    }
    setUser(null);
  };

  const addEnergy = (points) => {
    if (user) {
      setUser(prev => ({ ...prev, energy_points: (prev.energy_points || 0) + points }));
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, addEnergy }}>
      <div className="min-h-screen bg-background">
        <OfflineIndicator />
        <Navbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/listing/:listing_id" element={<ListingDetailPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route
            path="/favorites"
            element={
              <ProtectedRoute>
                <FavoritesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/create"
            element={
              <ProtectedRoute>
                <CreateListingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/referral"
            element={
              <ProtectedRoute>
                <ReferralPage />
              </ProtectedRoute>
            }
          />
        </Routes>
        <EnergyHUD />
        <PWAInstallBanner />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#0A0A1B',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#F8FAFC',
            },
          }}
        />
      </div>
    </AuthContext.Provider>
  );
}

// Main App wrapper that handles OAuth callback routing
function App() {
  const location = useLocation();

  // Check for session_id in hash for OAuth callback - handle BEFORE rendering main app
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }

  return <AppContent />;
}

export default App;
