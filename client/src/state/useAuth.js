import { useEffect, useState } from 'react';
import * as api from '../api/server.js';

// Who is logged in. `user` is undefined while we are still asking the server.
export function useAuth() {
  const [user, setUser] = useState(undefined);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    api.whenLoggedOut(() => setUser(null));
    api.getMe()
      .then(setUser)
      .catch((error) => {
        if (error.status !== 401) setProblem(error.message);
        setUser(null);
      });
  }, []);

  return {
    user,
    problem,
    login: async (details) => setUser(await api.login(details)),
    register: async (details) => setUser(await api.register(details)),
    logout: async () => {
      await api.logout();
      setUser(null);
    },
  };
}
