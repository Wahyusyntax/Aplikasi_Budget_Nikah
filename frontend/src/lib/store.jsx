import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, subscribe } from './api.js';

const Ctx = createContext(null);

export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState(0);
  const [summary, setSummary] = useState(null);
  const [insights, setInsights] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [busy, setBusy] = useState(false);
  const timers = useRef([]);

  const toast = useCallback((message, kind = 'info', fields = null) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, kind, fields }]);
    timers.current.push(setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3600));
  }, []);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const loadSummary = useCallback(async (id) => {
    if (!id) return null;
    const data = await api.get(`api/events/${id}/summary`);
    setSummary(data.summary);
    setInsights(data.insights || []);
    return data.summary;
  }, []);

  const loadEvents = useCallback(async (preferId = null) => {
    const data = await api.get('api/events');
    const list = data.events || [];
    setEvents(list);
    const next = preferId && list.some((e) => e.id === Number(preferId)) ? Number(preferId) : list[0]?.id || 0;
    setEventId(next);
    if (next) await loadSummary(next);
    else setSummary(null);
    return list;
  }, [loadSummary]);

  const bootstrap = useCallback(async () => {
    setBooting(true);
    try {
      const me = await api.get('api/me');
      api.setCsrf(me.csrf);
      if (!me.authed) {
        setUser(null);
        setSummary(null);
        setEvents([]);
        return;
      }
      setUser(me.user);
      await loadEvents(Number(localStorage.getItem('bn:event') || 0) || null);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBooting(false);
    }
  }, [loadEvents, toast]);

  useEffect(() => {
    bootstrap();
    const unsub = subscribe(() => {
      setUser(null);
      setSummary(null);
    });
    return () => {
      unsub();
      timers.current.forEach(clearTimeout);
    };
  }, [bootstrap]);

  /** Pilih acara aktif (disimpan di localStorage agar bertahan setelah refresh). */
  const selectEvent = useCallback(async (id) => {
    const num = Number(id);
    setEventId(num);
    localStorage.setItem('bn:event', String(num));
    try {
      await loadSummary(num);
    } catch (e) {
      toast(e.message, 'error');
    }
  }, [loadSummary, toast]);

  /**
   * Jalankan mutasi: seluruh endpoint tulis mengembalikan `summary` terbaru,
   * jadi cukup sekali jalan tanpa refetch.
   */
  const run = useCallback(
    async (action, okMessage = null) => {
      setBusy(true);
      try {
        const data = await action();
        if (data?.summary) setSummary(data.summary);
        if (data?.insights) setInsights(data.insights);
        if (okMessage) toast(okMessage, 'success');
        return data;
      } catch (e) {
        toast(e.message || 'Gagal menyimpan.', 'error', e.fields);
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const login = useCallback(
    async (email, password) => {
      const data = await run(() => api.post('api/auth/login', { email, password }));
      api.setCsrf(data.csrf);
      setUser(data.user);
      await loadEvents();
      toast(`Selamat datang, ${data.user.name}.`, 'success');
      return data;
    },
    [loadEvents, run, toast],
  );

  const register = useCallback(
    async (payload) => {
      const data = await run(() => api.post('api/auth/register', payload));
      api.setCsrf(data.csrf);
      setUser(data.user);
      await loadEvents(data.event_id);
      return data;
    },
    [loadEvents, run],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('api/auth/logout', {});
    } finally {
      api.csrf = '';
      setUser(null);
      setSummary(null);
      setEvents([]);
      localStorage.removeItem('bn:event');
      toast('Anda sudah keluar.', 'info');
    }
  }, [toast]);

  /** Ubah nama / kata sandi akun (endpoint ini tidak mengembalikan summary). */
  const saveProfile = useCallback(
    async (payload) => {
      const data = await run(() => api.put('api/me', payload));
      if (data?.user) {
        setUser((u) => ({ ...(u || {}), ...data.user }));
        toast('Profil diperbarui.', 'success');
      }
      return data;
    },
    [run, toast],
  );

  /** Buat acara baru lalu jadikan acara aktif. */
  const createEvent = useCallback(
    async (payload) => {
      const data = await run(() => api.post('api/events', payload), 'Acara baru dibuat.');
      if (data?.id) {
        localStorage.setItem('bn:event', String(data.id));
        await loadEvents(data.id);
      }
      return data;
    },
    [loadEvents, run],
  );

  const value = useMemo(
    () => ({
      booting,
      busy,
      user,
      events,
      eventId,
      summary,
      insights,
      toasts,
      toast,
      dismissToast,
      run,
      login,
      register,
      logout,
      selectEvent,
      loadEvents,
      loadSummary,
      saveProfile,
      createEvent,
      bootstrap,
      event: events.find((e) => e.id === eventId) || null,
    }),
    [booting, busy, user, events, eventId, summary, insights, toasts, toast, dismissToast, run, login, register, logout, selectEvent, loadEvents, loadSummary, saveProfile, createEvent, bootstrap],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp harus dipakai di dalam <AppProvider>');
  return ctx;
}
