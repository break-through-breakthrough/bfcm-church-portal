import React, { useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from './api.js';
import PublicSite from './components/PublicSite.jsx';
import AdminPortal from './components/AdminPortal.jsx';

export default function App() {
  const [mode, setMode] = useState('public'); // 'public' | 'admin'
  const [publicData, setPublicData] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  const loadPublic = () => {
    apiFetch('/api/public').then(setPublicData).catch(console.error);
  };

  useEffect(() => {
    loadPublic();
    if (getToken()) {
      apiFetch('/api/auth/check')
        .then((res) => {
          if (res.authenticated) {
            setAuthenticated(true);
            setCurrentUser(res.user);
          } else {
            setToken('');
          }
        })
        .catch(() => setToken(''));
    }
  }, []);

  if (mode === 'admin') {
    return (
      <AdminPortal
        authenticated={authenticated}
        currentUser={currentUser}
        onAuthChange={(auth, user) => { setAuthenticated(auth); setCurrentUser(user || null); }}
        churchName={publicData?.settings?.churchName || 'BIBLE FAITH COVENANT MINISTRIES'}
        currency={publicData?.settings?.currency || 'KES'}
        onBackToSite={() => { loadPublic(); setMode('public'); }}
        onRefreshPublic={loadPublic}
      />
    );
  }

  return (
    <PublicSite
      publicData={publicData}
      onOpenAdmin={() => setMode('admin')}
      onRefreshPublic={loadPublic}
    />
  );
}
