import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const el = document.getElementById('root');
if (!el) throw new Error('找不到 #root');
ReactDOM.createRoot(el).render(<React.StrictMode><App /></React.StrictMode>);
