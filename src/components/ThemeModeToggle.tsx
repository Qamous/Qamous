import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMoon, faSun, faMagic } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from 'react-i18next';
import './ThemeModeToggle.scss';

interface ThemeModeToggleProps {
  mode: string;
  onChange: () => void;
  className?: string;
}

const ThemeModeToggle: React.FC<ThemeModeToggleProps> = ({ mode, onChange, className = '' }) => {
  const {t} = useTranslation();
  const [isAnimating, setIsAnimating] = useState(false);
  const [currentIcon, setCurrentIcon] = useState(mode);

  useEffect(() => {
    // When mode changes, trigger animation
    if (currentIcon !== mode) {
      setIsAnimating(true);
      const timer = setTimeout(() => {
        setCurrentIcon(mode);
        setIsAnimating(false);
      }, 800); // Significantly increased animation time
      return () => clearTimeout(timer);
    }
  }, [mode, currentIcon]);

  const handleClick = () => {
    setIsAnimating(true);
    onChange();
  };

  const getIcon = () => {
    switch (currentIcon) {
      case 'dark': return faMoon;
      case 'light': return faSun;
      default: return faMagic;
    }
  };

  const getIconColor = () => {
    switch (currentIcon) {
      case 'dark': return "#bfbfbf";
      case 'light': return "#dd8500";
      default: return "#b59155";
    }
  };

  return (
    <button type="button" aria-label={t('toolbar_items.change_theme')}
      className={`theme-toggle ${className} ${isAnimating ? 'animating' : ''}`}
      onClick={handleClick}
    >
      <FontAwesomeIcon
        icon={getIcon()}
        color={getIconColor()}
      />
    </button>
  );
};

export default ThemeModeToggle;
