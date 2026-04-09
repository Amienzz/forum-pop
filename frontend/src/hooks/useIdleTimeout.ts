import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const TIMEOUT_MS = 15 * 60 * 1000; // 15 mins
const WARNING_MS = 14 * 60 * 1000; // 14 mins

export function useIdleTimeout() {
  const [showWarning, setShowWarning] = useState(false);
  const navigate = useNavigate();

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    } catch (e) {
      console.error(e);
    }
    localStorage.removeItem('user');
    navigate('/login');
    window.location.reload();
  }, [navigate]);

  useEffect(() => {
    const user = localStorage.getItem('user');
    if (!user) return; // Only track if logged in

    let lastActivity = Date.now();
    
    const updateActivity = () => {
      lastActivity = Date.now();
      setShowWarning(prev => prev ? false : prev);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(e => window.addEventListener(e, updateActivity));

    const intervalId = setInterval(() => {
      const idleTime = Date.now() - lastActivity;
      if (idleTime >= TIMEOUT_MS) {
        handleLogout();
      } else if (idleTime >= WARNING_MS) {
        setShowWarning(true);
      }
    }, 10000); // Check every 10 seconds

    return () => {
      events.forEach(e => window.removeEventListener(e, updateActivity));
      clearInterval(intervalId);
    };
  }, [handleLogout]);

  const keepAlive = () => {
    setShowWarning(false);
  };

  return { showWarning, keepAlive, handleLogout };
}
