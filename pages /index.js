// README
// This is a single-file React (Next.js-friendly) frontend you can deploy to Vercel or run locally.
// Save this as `App.jsx` (or paste into `pages/index.js` in a Next.js pages project).
// IMPORTANT: In some sandboxed frontend environments `process` is not defined (e.g. plain browser).
// To configure the backend URL use ONE of the following options before loading the page:
// 1) In a build/hosting env (Next.js/Vercel) set NEXT_PUBLIC_API_URL and it will be available at runtime.
// 2) For plain static hosting, set a global variable in a script tag before this bundle loads:
//      <script>window.NEXT_PUBLIC_API_URL = 'https://myapi1-five.vercel.app/'</script>
// 3) Otherwise it will fallback to http://localhost:3000

import React, { useState, useEffect } from 'react';

// Resolve API URL safely for both browser-only and Next.js environments
const API_URL = (typeof window !== 'undefined' && (window.NEXT_PUBLIC_API_URL || window.REACT_APP_API_URL)) || (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_API_URL) || 'http://localhost:3000';

// Safe localStorage helper (checks window existence for SSR)
const storage = {
  getUser: () => {
    try {
      if (typeof window === 'undefined') return null;
      return JSON.parse(localStorage.getItem('smm_user') || 'null');
    } catch (e) {
      return null;
    }
  },
  setUser: (u) => {
    try {
      if (typeof window === 'undefined') return;
      localStorage.setItem('smm_user', JSON.stringify(u));
    } catch (e) {}
  },
  clear: () => {
    try {
      if (typeof window === 'undefined') return;
      localStorage.removeItem('smm_user');
    } catch (e) {}
  }
};

export default function App() {
  const [view, setView] = useState('home'); // home, login, register, dashboard, watch, order, history
  const [user, setUser] = useState(() => storage.getUser());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setUser(storage.getUser());
  }, []);

  useEffect(() => {
    if (user) setView('dashboard');
  }, [user]);

  function logout() {
    storage.clear();
    setUser(null);
    setView('home');
  }

  return (
    <div style={{ fontFamily: 'Inter, Arial', maxWidth: 900, margin: '20px auto', padding: 20 }}>
      <Header user={user} onNavigate={setView} onLogout={logout} />

      <div style={{ marginTop: 20 }}>
        {message && (
          <div style={{ background: '#e6ffed', border: '1px solid #b7f0c9', padding: 12, marginBottom: 12 }}>{message}</div>
        )}

        {view === 'home' && <Home onNavigate={setView} />}
        {view === 'login' && (
          <Auth
            type="login"
            onLoggedIn={(u) => {
              storage.setUser(u);
              setUser(u);
              setMessage('Login successful');
            }}
            apiUrl={API_URL}
          />
        )}
        {view === 'register' && (
          <Auth
            type="register"
            onLoggedIn={(u) => {
              storage.setUser(u);
              setUser(u);
              setMessage('Registration successful');
            }}
            apiUrl={API_URL}
          />
        )}

        {view === 'dashboard' && user && (
          <Dashboard
            user={user}
            apiUrl={API_URL}
            onNavigate={setView}
            onUpdateUser={(u) => {
              storage.setUser(u);
              setUser(u);
            }}
            setMessage={setMessage}
          />
        )}

        {view === 'watch' && user && (
          <WatchAds
            user={user}
            apiUrl={API_URL}
            onEarn={(credits) => {
              // refresh user credits
              fetch(`${API_URL}/user/${user.id}`)
                .then((r) => r.json())
                .then((d) => {
                  if (d.user) {
                    storage.setUser(d.user);
                    setUser(d.user);
                  }
                })
                .catch(() => {});
              setMessage(`You earned ${credits} credits`);
              setView('dashboard');
            }}
          />
        )}

        {view === 'order' && user && (
          <PlaceOrder
            user={user}
            apiUrl={API_URL}
            onOrderPlaced={(orderId) => {
              setMessage(`Order placed: ${orderId}`);
              setView('history');
            }}
          />
        )}

        {view === 'history' && user && <History user={user} apiUrl={API_URL} />}
      </div>

      <Footer />
    </div>
  );
}

function Header({ user, onNavigate, onLogout }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <h1 style={{ margin: 0 }}>Credit2Like — Demo</h1>
        <div style={{ fontSize: 13, color: '#666' }}>Ads → Credits → Orders (SMM)</div>
      </div>

      <div>
        {!user ? (
          <>
            <button onClick={() => onNavigate('home')} style={btnStyle}>Home</button>
            <button onClick={() => onNavigate('login')} style={btnStyle}>Login</button>
            <button onClick={() => onNavigate('register')} style={btnStyle}>Register</button>
          </>
        ) : (
          <>
            <span style={{ marginRight: 12 }}>Credits: <strong>{user.credits ?? 0}</strong></span>
            <button onClick={() => onNavigate('dashboard')} style={btnStyle}>Dashboard</button>
            <button onClick={() => onNavigate('watch')} style={btnStyle}>Watch Ads</button>
            <button onClick={() => onNavigate('order')} style={btnStyle}>Place Order</button>
            <button onClick={() => onNavigate('history')} style={btnStyle}>History</button>
            <button onClick={onLogout} style={{ ...btnStyle, background: '#f44336', color: 'white' }}>Logout</button>
          </>
        )}
      </div>
    </div>
  );
}

const btnStyle = { padding: '8px 12px', margin: '0 6px', borderRadius: 6, border: '1px solid #ddd', background: '#fff' };

function Home({ onNavigate }) {
  return (
    <div>
      <h2>Welcome</h2>
      <p>This is a simple demo frontend for your Ads→Credits→SMM system.</p>
      <div>
        <button onClick={() => onNavigate('register')} style={{ ...btnStyle, fontSize: 16 }}>Get Started</button>
      </div>
    </div>
  );
}

function Auth({ type, onLoggedIn, apiUrl }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (type === 'register') {
        const r = await fetch(`${apiUrl}/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
        const d = await r.json();
        if (d.error) setError(d.error);
        else onLoggedIn({ id: d.id ?? d.user?.id, email, credits: 0 });
      } else {
        const r = await fetch(`${apiUrl}/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
        const d = await r.json();
        if (d.error) setError(d.error);
        else onLoggedIn(d.user);
      }
    } catch (err) {
      setError('Server error');
    }
    setLoading(false);
  }

  return (
    <div style={{ maxWidth: 480 }}>
      <h3>{type === 'register' ? 'Create account' : 'Login'}</h3>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      <form onSubmit={submit}>
        <div style={{ marginBottom: 8 }}>
          <label>Email</label><br />
          <input value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>Password</label><br />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} />
        </div>
        <button disabled={loading} style={{ ...btnStyle, padding: '10px 16px' }}>{loading ? 'Please wait...' : (type === 'register' ? 'Register' : 'Login')}</button>
      </form>
    </div>
  );
}

const inputStyle = { padding: 8, width: '100%', borderRadius: 6, border: '1px solid #ddd' };

function Dashboard({ user, onNavigate, apiUrl, onUpdateUser, setMessage }) {
  const [balance, setBalance] = useState(user.credits ?? 0);

  useEffect(() => setBalance(user.credits ?? 0), [user]);

  async function refreshUser() {
    try {
      const r = await fetch(`${apiUrl}/user/${user.id}`);
      const d = await r.json();
      if (d.user) {
        onUpdateUser(d.user);
        setBalance(d.user.credits);
      }
    } catch (err) {
      console.log(err);
    }
  }

  return (
    <div>
      <h2>Dashboard</h2>
      <p>Your balance: <strong>{balance}</strong> credits</p>
      <div style={{ marginTop: 12 }}>
        <button onClick={() => onNavigate('watch')} style={btnStyle}>Watch Ads to Earn</button>
        <button onClick={() => onNavigate('order')} style={btnStyle}>Place Order</button>
        <button onClick={() => { onNavigate('history'); }} style={btnStyle}>View Orders</button>
        <button onClick={refreshUser} style={btnStyle}>Refresh</button>
      </div>
    </div>
  );
}

function WatchAds({ user, apiUrl, onEarn }) {
  const [watching, setWatching] = useState(false);
  const [info, setInfo] = useState('Watch a rewarded ad to earn credits.');

  // In a real app, integrate a rewarded ad SDK. Here we simulate ad watching.
  async function simulateAd() {
    setWatching(true);
    setInfo('Ad playing...');
    await new Promise((r) => setTimeout(r, 5000)); // 5 sec simulate

    // Call backend endpoint to credit user
    try {
      const res = await fetch(`${apiUrl}/earn-credits`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user_id: user.id, credits: 10 }) });
      const data = await res.json();
      setWatching(false);
      if (data.success) onEarn(10);
      else setInfo('Error crediting — try again');
    } catch (err) {
      setWatching(false);
      setInfo('Server error');
    }
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <h3>Watch Ads</h3>
      <p>{info}</p>
      <button disabled={watching} onClick={simulateAd} style={btnStyle}>{watching ? 'Playing...' : 'Watch Ad (earn 10 credits)'}</button>
      <p style={{ marginTop: 12, color: '#666' }}>Note: This demo simulates ad watching. Integrate a rewarded ad provider in production.</p>
    </div>
  );
}

function PlaceOrder({ user, apiUrl, onOrderPlaced }) {
  const [serviceId, setServiceId] = useState('1');
  const [link, setLink] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // fetch services from backend (we'll assume backend proxies paksmmpanel's services)
    fetch(`${apiUrl}/services`).then(r => r.json()).then(d => setServices(d.services || []));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    // For demo: cost = quantity (1 credit per item). In real app convert rates.
    const creditsNeeded = quantity;

    try {
      const res = await fetch(`${apiUrl}/place-order`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user_id: user.id, service_id: serviceId, link, quantity, credits_cost: creditsNeeded }) });
      const d = await res.json();
      setLoading(false);
      if (d.error) alert('Error: ' + d.error);
      else {
        onOrderPlaced(d.order_id);
      }
    } catch (err) {
      setLoading(false);
      alert('Server error');
    }
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <h3>Place Order</h3>
      <form onSubmit={submit}>
        <div style={{ marginBottom: 8 }}>
          <label>Service</label><br />
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} style={inputStyle}>
            {services.length === 0 && <option value="1">Default - Followers (service 1)</option>}
            {services.map(s => <option key={s.service} value={s.service}>{s.name} — min:{s.min} max:{s.max} rate:{s.rate}</option>)}
          </select>
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>Link (TikTok / Instagram / YouTube)</label><br />
          <input value={link} onChange={(e) => setLink(e.target.value)} style={inputStyle} />
        </div>
        <div style={{ marginBottom: 8 }}>
          <label>Quantity</label><br />
          <input type="number" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} style={inputStyle} />
        </div>
        <div>
          <button disabled={loading} style={btnStyle}>{loading ? 'Placing...' : 'Place Order (use credits)'}</button>
        </div>
      </form>
    </div>
  );
}

function History({ user, apiUrl }) {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    fetch(`${apiUrl}/orders/${user.id}`).then(r => r.json()).then(d => setOrders(d.orders || []));
  }, []);

  return (
    <div>
      <h3>Your Orders</h3>
      {orders.length === 0 && <div>No orders yet</div>}
      {orders.map(o => (
        <div key={o.id} style={{ border: '1px solid #eee', padding: 12, marginBottom: 8 }}>
          <div><strong>Service:</strong> {o.service_id}</div>
          <div><strong>Quantity:</strong> {o.quantity}</div>
          <div><strong>Status:</strong> {o.status}</div>
          <div><strong>Order ID:</strong> {o.smm_order_id}</div>
        </div>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <div style={{ marginTop: 40, fontSize: 13, color: '#777' }}>
      <div>Built as a demo. Integrate real rewarded ad provider & harden security before production.</div>
    </div>
  );
}
<script>window.NEXT_PUBLIC_API_URL = 'https://myapi1-five.vercel.app/'</script>
