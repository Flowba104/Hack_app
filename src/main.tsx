import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { takeShare } from './modules/memo/share';
import './styles.css';

// Missing over plain HTTP and allowed to fail; the app starts either way.
navigator.storage?.persist?.().catch(() => {});

// Before the first render, so the editor restores the draft like any other.
// replaceState drops the query, so a reload does not add it again.
if (takeShare(window.location.search)) window.history.replaceState(null, '', '/#/memo/new');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
