import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import AuraMascotPet from './components/AuraMascotPet.jsx'
import './index.css'

const isPetWindow = typeof window !== 'undefined' && window.location.hash === '#pet';

if (isPetWindow) {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
}

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        {isPetWindow ? <AuraMascotPet isDesktopWindow /> : <App />}
    </React.StrictMode>,
)
