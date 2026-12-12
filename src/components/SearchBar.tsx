import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSearch, faTimes } from '@fortawesome/free-solid-svg-icons';
import './SearchBar.scss';

const SearchBar: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search/${encodeURIComponent(searchQuery.trim())}`);
      dialogRef.current?.close();
    }
  };

  const handleIconClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus({preventScroll: true});
    dialogRef.current?.showModal();
    searchInputRef.current?.focus();
  };

  return (
    <>
      <button type="button" className="search-icon" aria-label={t('common_terms.search')} aria-haspopup="dialog" onClick={handleIconClick}>
        <FontAwesomeIcon icon={faSearch} size="2x"/>
      </button>
      
      <dialog
        ref={dialogRef}
        className="search-overlay"
        aria-label={t('common_terms.search')}
        onClose={() => setSearchQuery('')}
        onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}
      >
        <div className="search-overlay-content">
          <form onSubmit={handleSearch} className="search-form">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('search.placeholder')}
              className="search-input"
            />
            <button type="submit" className="search-button" aria-label={t('common_terms.search')}>
              <FontAwesomeIcon icon={faSearch} />
            </button>
            <button type="button" className="search-close" aria-label={t('search.close')} onClick={() => dialogRef.current?.close()}>
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </form>
          <Link className="search-advanced-link" to={`/advanced-search${searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : ''}`} onClick={() => dialogRef.current?.close()}>
            {t('advanced_search.title')} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </dialog>
    </>
  );
};

export default SearchBar;
