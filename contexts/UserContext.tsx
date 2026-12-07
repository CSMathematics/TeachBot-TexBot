import React, { createContext, useContext, useMemo } from 'react';
import { User } from '../lib/storage';

interface UserContextType {
  user: User;
  // No auth methods needed for local-only app
}

const UserContext = createContext<UserContextType | null>(null);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default local user - no authentication needed
  const user: User = {
    id: 'local-user-1',
    email: 'local@edutex.app',
    name: 'Local User',
    role: 'TEACHER',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const value = useMemo(() => ({ user }), [user]);

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextType => {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within UserProvider');
  return ctx;
};