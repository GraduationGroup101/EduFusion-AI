import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authService, clearSession, setSessionUser } from '../services/api';
import { warmServices } from '../services/warmup';

const AuthContext = createContext(null);
const CHANNEL = 'edufusion-auth';

const openChannel = () => {
  try { return typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL) : null; } catch { return null; }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Set when the API could not be reached while restoring the session, so the
  // app can offer a retry instead of pretending the visitor is signed out.
  const [bootError, setBootError] = useState(false);
  const channel = useRef(null);
  const restoring = useRef(null);

  const adopt = useCallback((next) => {
    setSessionUser(next);
    setUser(next);
  }, []);

  const forget = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  // The session lives in an httpOnly cookie, so the only way to know who is
  // signed in is to ask the API. This runs on every page load, including a
  // hard refresh on a deep link, before any protected page renders.
  const restore = useCallback(() => {
    if (restoring.current) return restoring.current;
    restoring.current = (async () => {
      setLoading(true);
      setBootError(false);
      try {
      let response;
      try { response = await authService.me(); }
      catch (err) {
        let legacy;
        try { legacy = localStorage.getItem('token'); } catch { /* Storage may be unavailable. */ }
        if (err.response?.status !== 401 || !legacy) throw err;
        await authService.exchangeLegacy(legacy);
        response = await authService.me();
      }
      // The old token is removed only after the httpOnly session works. An
      // outage during exchange leaves it available for a bounded retry.
      try { localStorage.removeItem('token'); localStorage.removeItem('user'); } catch { /* Optional legacy cleanup. */ }
      const { data } = response;
      adopt(data.beta_participant ? {...data.user,beta_participant_id:data.beta_participant.id} : data.user);
      } catch (err) {
        if (err.response?.status === 401) forget();
        else setBootError(true);
      } finally {
        setLoading(false);
      }
    })().finally(() => { restoring.current = null; });
    return restoring.current;
  }, [adopt, forget]);

  useEffect(() => { restore(); }, [restore]);

  // Other tabs of this browser share the cookie: follow their sign-in and
  // sign-out so no tab keeps showing an account that is no longer signed in.
  useEffect(() => {
    const current = openChannel();
    channel.current = current;
    if (!current) return undefined;
    current.onmessage = (event) => {
      if (event.data?.type === 'logout') forget();
      if (event.data?.type === 'login') restore();
    };
    return () => { current.close(); channel.current = null; };
  }, [forget, restore]);

  // Any established session wakes the sleeping AI services once per page load.
  useEffect(() => {
    if (user) warmServices();
  }, [user]);

  const announce = (type) => {
    try { channel.current?.postMessage({ type }); } catch { /* Closed channel: nothing to tell. */ }
  };

  const login = async (username, password, remember = false) => {
    const { data } = await authService.login(username, password, remember);
    adopt(data.user);
    announce('login');
    return data;
  };

  // Used after a flow that set the session cookie itself (e.g. Google sign-in).
  const establish = (next) => {
    adopt(next);
    announce('login');
  };

  const logout = async ({ everywhere = false } = {}) => {
    try {
      await (everywhere ? authService.logoutAll() : authService.logout());
    } catch { /* The local sign-out below still happens. */ }
    forget();
    announce('logout');
  };

  return (
    <AuthContext.Provider value={{
      user, login, establish, logout, restore, loading, bootError, isAuthenticated: !!user,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
