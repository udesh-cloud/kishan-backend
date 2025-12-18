'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface HackathonContextType {
  activeHackathonId: string | null;
  setActiveHackathonId: (id: string | null) => void;
  clearHackathon: () => void;
}

const HackathonContext = createContext<HackathonContextType | undefined>(undefined);

const HACKATHON_STORAGE_KEY = 'nextor_active_hackathon_id';

export function HackathonProvider({ children }: { children: ReactNode }) {
  const [activeHackathonId, setActiveHackathonIdState] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load hackathon ID from localStorage on mount
  useEffect(() => {
    const storedId = localStorage.getItem(HACKATHON_STORAGE_KEY);
    if (storedId) {
      setActiveHackathonIdState(storedId);
    }
    setIsHydrated(true);
  }, []);

  const setActiveHackathonId = (id: string | null) => {
    setActiveHackathonIdState(id);
    if (id) {
      localStorage.setItem(HACKATHON_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(HACKATHON_STORAGE_KEY);
    }
  };

  const clearHackathon = () => {
    setActiveHackathonIdState(null);
    localStorage.removeItem(HACKATHON_STORAGE_KEY);
  };

  // Don't render children until hydrated to avoid SSR mismatch
  if (!isHydrated) {
    return null;
  }

  return (
    <HackathonContext.Provider
      value={{
        activeHackathonId,
        setActiveHackathonId,
        clearHackathon,
      }}
    >
      {children}
    </HackathonContext.Provider>
  );
}

export function useHackathon() {
  const context = useContext(HackathonContext);
  if (context === undefined) {
    throw new Error('useHackathon must be used within a HackathonProvider');
  }
  return context;
}

