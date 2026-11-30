import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { CompanionApp } from './CompanionApp';
import './index.css';

const isCompanionWindow =
  typeof window !== 'undefined' &&
  (window.location.search.includes('window=companion') ||
    window.location.hash.includes('window=companion'));

if (isCompanionWindow) {
  document.documentElement.classList.add('companion-window');
  document.body.classList.add('companion-window');
  document.documentElement.style.backgroundColor = 'transparent';
  document.body.style.backgroundColor = 'transparent';
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    {isCompanionWindow ? <CompanionApp /> : <App />}
  </React.StrictMode>
);

