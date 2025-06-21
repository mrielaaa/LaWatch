import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom'; 
import './Header.css';
import logo from './LaWatch Logo.png';

const Header = () => { 
    const [menuOpen, setMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const location = useLocation();

    useEffect(() => { 
        const handleScroll = () => {
            setScrolled(window.scrollY > 10);
        };

        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        setMenuOpen(false);
    }, [location.pathname]);

    return (
        <header className={`header ${scrolled ? 'scrolled' : ''}`}>
            <div className="logo-container">
                <Link to="/"><img src={logo} alt="LaWatch Logo" className="logo-img" /></Link>
            </div>
            
            <button 
                className={`menu-toggle ${menuOpen ? 'open' : ''}`} 
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Toggle menu"
            >
                <span className="bar"></span>
                <span className="bar"></span>
                <span className="bar"></span>
            </button>

            <nav className={`nav ${menuOpen ? 'open' : ''}`}>
                <ul className="nav-list" onClick={() => setMenuOpen(false)}>
                    <li className="nav-item"><Link to="/">MAIN</Link></li>
                    <li className="nav-item"><Link to="/maps">MAPS</Link></li>
                    <li className="nav-item"><Link to="/ldb">LAGUNA DE BAY</Link></li>
                    <li className="nav-item"><Link to="/about">ABOUT</Link></li>
                    <li className="nav-item"><Link to="/login">LOG IN</Link></li>
                </ul>
            </nav>
        </header>
    );
};

export default Header;
