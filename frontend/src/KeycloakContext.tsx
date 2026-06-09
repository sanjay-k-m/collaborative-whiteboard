import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import Keycloak from 'keycloak-js';

interface KeycloakContextType {
  keycloak: Keycloak | null;
  authenticated: boolean;
  username: string;
  token: string;
  login: () => void;
  logout: () => void;
}

const KeycloakContext = createContext<KeycloakContextType | null>(null);

export const KeycloakProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [username, setUsername] = useState<string>('');
  const [token, setToken] = useState<string>('');
  const keycloakRef = useRef<Keycloak | null>(null);
  const initRef = useRef(false);

  useEffect(() => {
    // Prevent double initialization in React StrictMode
    if (initRef.current) return;
    initRef.current = true;

    const keycloak = new Keycloak({
      url: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8080',
      realm: 'whiteboard-realm',
      clientId: 'whiteboard-app'
    });

    keycloakRef.current = keycloak;

    keycloak.init({
      onLoad: 'login-required',
      pkceMethod: 'S256',
      checkLoginIframe: false
    })
    .then((auth) => {
      setAuthenticated(auth);
      if (auth) {
        setToken(keycloak.token || '');
        keycloak.loadUserProfile()
          .then((profile) => {
            setUsername(profile.username || 'user');
          })
          .catch(() => {
            setUsername(keycloak.tokenParsed?.preferred_username || 'user');
          });
      }
    })
    .catch((err) => {
      console.error('Keycloak authentication init failed:', err);
    });
  }, []);

  const login = () => {
    keycloakRef.current?.login();
  };

  const logout = () => {
    keycloakRef.current?.logout({ redirectUri: window.location.origin });
  };

  return (
    <KeycloakContext.Provider
      value={{
        keycloak: keycloakRef.current,
        authenticated,
        username,
        token,
        login,
        logout
      }}
    >
      {authenticated ? children : (
        <div className="d-flex flex-column align-items-center justify-content-center vh-100 bg-light">
          <div className="spinner-border text-secondary mb-3" role="status"></div>
          <h5 className="text-secondary fw-semibold">Connecting securely to Keycloak...</h5>
          <p className="text-muted small">Please verify docker containers are running if this takes long.</p>
        </div>
      )}
    </KeycloakContext.Provider>
  );
};

export const useKeycloak = () => {
  const context = useContext(KeycloakContext);
  if (!context) {
    throw new Error('useKeycloak must be used within a KeycloakProvider');
  }
  return context;
};
