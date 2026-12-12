import './lib/legacyStorage.js';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.js';
import { ClerkProvider } from '@clerk/clerk-react';
import { endSessionAfterServerRestart } from './lib/devSession.js';
import { CLERK_KEY } from './lib/clerk.js';

endSessionAfterServerRestart();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {CLERK_KEY ? (
      <ClerkProvider publishableKey={CLERK_KEY} afterSignOutUrl="/">
        <App />
      </ClerkProvider>
    ) : (
      <App />
    )}
  </React.StrictMode>
);
