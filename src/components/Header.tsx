import React, { useRef, useState, useEffect, lazy, Suspense } from 'react';
import SearchBar from './SearchBar';
const Joyride = lazy(() => import('react-joyride'));
import ToolbarItems from './ToolbarItems';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {US, EG} from 'country-flag-icons/react/3x2';
import ThemeModeToggle from './ThemeModeToggle';
import { faPlus } from '@fortawesome/free-solid-svg-icons/faPlus';
import { faUser } from '@fortawesome/free-solid-svg-icons/faUser';
import { NavLink } from "react-router-dom";
import './Header.scss';
import * as variables from '../assets/Variables.module.scss';
import { setFunctionalCookie, getFunctionalCookie } from '../assets/utils';
import { useTranslation } from 'react-i18next';
import type { CallBackProps, Step } from 'react-joyride';
import {usePreferences} from '../rendering/preferences';
import qamousLogo from '../assets/qamous-logo-transparent.png';

const Header: React.FC = () => {
    const { i18n, t } = useTranslation();
    const {theme} = usePreferences();
    const [currentLang, setCurrentLang] = useState(i18n.language);
    const [languageButtonStyle, setLanguageButtonStyle] = useState({ opacity: 1 });
    const [themeMode, setThemeMode] = useState<string>(theme);
    const [change, setChange] = useState(false);
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);
    const [lastScrollY, setLastScrollY] = useState(0);
    
    const handleCountrySwitch = () => {
        // Toggle between US and EG on click
        setCurrentLang((prevLang) => {
            const lang = prevLang === 'en' ? 'ar' : 'en';
            // Save the language as a cookie
            setFunctionalCookie('language', lang);
            // Actually change the language
            i18n.changeLanguage(lang);
            // document.documentElement.style.direction = i18n.getResourceBundle(
            //   lang,
            //   'direction'
            // );
            
            // Return the new country
            return lang;
        });
        setLanguageButtonStyle((prevStyle) => ({ ...prevStyle, opacity: 1 }));
        if (change) closeMenu();
    };
    
    const handleHover = () => {
        // Update opacity
        setLanguageButtonStyle((prevStyle) => ({ ...prevStyle, opacity: 0.5 }));
    };
    
    const handleNoHover = () => {
        // Update opacity
        setLanguageButtonStyle((prevStyle) => ({ ...prevStyle, opacity: 1 }));
    };
    
    const setTheme = (mode: string): void => {
      const root = document.documentElement;
      const isDarkMode: boolean = mode === 'dark';
      const isGrainMode: boolean = mode === 'grain';
        
        if (isGrainMode) {
            // Orange grainy mode colors from variables
            root.style.setProperty('--primary-color', variables.primaryColorGrain);
            root.style.setProperty('--secondary-color', variables.secondaryColorGrain);
            root.style.setProperty('--tertiary-color', variables.tertiaryColorGrain);
            root.style.setProperty('--quaternary-color', variables.quaternaryColorGrain);
            root.style.setProperty('--primary-color-90', variables.primaryColorNinetyGrain);
            root.style.setProperty('--primary-color-75', variables.primaryColorSeventyFiveGrain);
            root.style.setProperty('--primary-color-50', variables.primaryColorFiftyGrain);
            root.style.setProperty('--primary-color-40', variables.primaryColorFortyGrain);
            root.style.setProperty('--secondary-color-90', variables.secondaryColorNinetyGrain);
            root.style.setProperty('--tertiary-color-90', variables.tertiaryColorNinetyGrain);
            root.style.setProperty('--header-border-color', variables.headerBorderColorGrain);
            root.style.setProperty('--icon-background-color', variables.iconBackgroundColorGrain);
        } else {
            // Original dark/light mode logic
            root.style.setProperty('--primary-color', isDarkMode ? variables.primaryColorDark : variables.primaryColorLight);
            root.style.setProperty('--secondary-color', isDarkMode ? variables.secondaryColorDark : variables.secondaryColorLight);
            root.style.setProperty('--tertiary-color', isDarkMode ? variables.tertiaryColorDark : variables.tertiaryColorLight);
            root.style.setProperty('--quaternary-color', isDarkMode ? variables.quaternaryColorDark : variables.quaternaryColorLight);
            root.style.setProperty('--primary-color-90', isDarkMode ? variables.primaryColorNinetyDark : variables.primaryColorNinetyLight);
            root.style.setProperty('--primary-color-75', isDarkMode ? variables.primaryColorSeventyFiveDark : variables.primaryColorSeventyFiveLight);
            root.style.setProperty('--primary-color-50', isDarkMode ? variables.primaryColorFiftyDark : variables.primaryColorFiftyLight);
            root.style.setProperty('--primary-color-40', isDarkMode ? variables.primaryColorFortyDark : variables.primaryColorFortyLight);
            root.style.setProperty('--secondary-color-90', isDarkMode ? variables.secondaryColorNinetyDark : variables.secondaryColorNinetyLight);
            root.style.setProperty('--tertiary-color-90', isDarkMode ? variables.tertiaryColorNinetyDark : variables.tertiaryColorNinetyLight);
            root.style.setProperty('--header-border-color', isDarkMode ? variables.headerBorderColorDark : variables.headerBorderColorLight);
            root.style.setProperty('--icon-background-color', isDarkMode ? variables.iconBackgroundColorDark : variables.iconBackgroundColorLight);
        }
    };
    
    const toggleThemeMode = () => {
        const nextMode = themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'grain' : 'dark';
        setThemeMode(nextMode);
        setFunctionalCookie('themeMode', nextMode);
        document.body.classList.remove('grain-mode');
        
        if (nextMode === 'grain') {
            document.body.classList.add('grain-mode');
        }
        
        setTheme(nextMode);
        if (change) closeMenu();
    };
    
    const overlayNav = useRef<HTMLElement>(null);
    const burgerMenuRef = useRef<HTMLButtonElement>(null);
    const closeMenu = () => {
        setChange(false);
        burgerMenuRef.current?.focus({preventScroll: true});
    };

    useEffect(() => {
        if (!change) return;
        overlayNav.current?.querySelector('a')?.focus({preventScroll: true});
        const dismiss = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            closeMenu();
        };
        const closeOnOutsideFocus = (event: FocusEvent) => {
            const target = event.target;
            if (target instanceof Element && !overlayNav.current?.contains(target) && target !== burgerMenuRef.current && !target.closest('.react-joyride__tooltip')) setChange(false);
        };
        const closeOnDesktop = () => { if (window.innerWidth > 1300) setChange(false); };
        document.addEventListener('keydown', dismiss);
        document.addEventListener('focusin', closeOnOutsideFocus);
        window.addEventListener('resize', closeOnDesktop);
        return () => {
            document.removeEventListener('keydown', dismiss);
            document.removeEventListener('focusin', closeOnOutsideFocus);
            window.removeEventListener('resize', closeOnDesktop);
        };
    }, [change]);
    
    const [runTour, setRunTour] = useState(false);
    
    useEffect(() => {
        if (!getFunctionalCookie('tourCompleted')) {
            setRunTour(true);
        }
    }, []);
    
    useEffect(() => {
        setCurrentLang(i18n.language);
    }, [i18n.language]);
    
    const [isPhone, setIsPhone] = useState(false);
    
    useEffect(() => {
        const handleResize = () => {
            setIsPhone(window.innerWidth <= 1200);
        };
        
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    
    const handleJoyrideCallback = (data: CallBackProps) => {
        const { status, index, action } = data;
        const finishedStatuses: string[] = ['finished', 'skipped'];
        
        if (finishedStatuses.includes(status)) {
            setFunctionalCookie('tourCompleted', 'true');
            setRunTour(false);
        }
        
        // Open the nav-overlay and add .change class when the burger menu step is clicked
        if (isPhone && index === 0 && action === 'next') {
            setChange(true);
        }
    };
    
    const steps: Step[] = isPhone ? [
        {
            target: '.header-right-side-burger',
            content: `Click here to open the menu\nاضغط هنا لفتح القائمة`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.report',
            content: `Click here to report a bug or suggest an improvement\nاضغط هنا للإبلاغ عن خطأ أو اقتراح تحسين`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.nav-overlay-content-bottom-mode',
            content: `Click here to switch between light and dark mode\nاضغط هنا للتبديل بين الوضع الفاتح والوضع الداكن`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.nav-overlay-content-bottom-language',
            content: `Click here to switch between Arabic and English\nاضغط هنا للتبديل بين العربية والإنجليزية`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.nav-overlay-content-bottom-user',
            content: `Click here to login or sign up\nاضغط هنا لتسجيل الدخول أو التسجيل`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.header-right-side-add',
            content: `Click here to add a new word or definition\nاضغط هنا لإضافة كلمة أو تعريف جديد`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
    ] : [
        {
            target: '.header-right-side-language',
            content: `Click here to switch between Arabic and English\nاضغط هنا للتبديل بين العربية والإنجليزية`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.header-right-side-mode',
            content: `Click here to switch between light and dark mode\nاضغط هنا للتبديل بين الوضع الفاتح والوضع الداكن`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.header-right-side-user',
            content: `Click here to login or sign up\nاضغط هنا لتسجيل الدخول أو التسجيل`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.header-right-side-add',
            content: `Click here to add a new word or definition\nاضغط هنا لإضافة كلمة أو تعريف جديد`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
        {
            target: '.report',
            content: `Click here to report a bug or suggest an improvement\nاضغط هنا للإبلاغ عن خطأ أو اقتراح تحسين`,
            locale: {
                next: 'Next',
                back: 'Back',
                skip: 'Skip',
                last: 'Finish',
            },
        },
    ];
    
    useEffect(() => {
        const controlHeader = () => {
            const currentScrollY = window.scrollY;
            
            // Always show header when at the top of the page (fixes iOS elastic scroll issue)
            if (currentScrollY <= 0) {
                setIsHeaderVisible(true);
            } else if (currentScrollY > lastScrollY) { // scrolling down
                setIsHeaderVisible(false);
            } else { // scrolling up
                setIsHeaderVisible(true);
            }
            
            setLastScrollY(currentScrollY);            
        };

        window.addEventListener('scroll', controlHeader);
        return () => window.removeEventListener('scroll', controlHeader);
    }, [lastScrollY]);
    
    useEffect(() => {
      const storedMode = theme;
      setThemeMode(storedMode)
      setTheme(storedMode);
      
      if (storedMode === 'grain') {
        document.body.classList.add('grain-mode');
      }
    }, []);

    return (
      <>
          {runTour && (
            <Suspense fallback={null}>
              <Joyride
                steps={steps}
                run={runTour}
                continuous
                showSkipButton
                callback={handleJoyrideCallback}
                styles={{
                    options: {
                        primaryColor: '#dd8500',
                    },
                    tooltipContent: {
                        color: '#000000', // Ensure the tooltip content text color is black (in case of dark mode)
                    },
                }}
              />
            </Suspense>
          )}
          <div className={`header ${!isHeaderVisible && !change ? 'header-hidden' : ''}`}>
              <div className="header-left-side">
                <NavLink to="/">
                    <img
                        src={qamousLogo}
                        alt={t('common_terms.qamous')}
                        width={2000}
                        height={707}
                        loading="lazy"
                    /> {/* TODO: do more research on lazy loading for a faster experience */}
                </NavLink>
                  <ToolbarItems
                    language={currentLang}
                    themeMode={themeMode}
                  /> {/* Insert the ToolbarItems component above the SearchBar */}
              </div>
              
              <div className="header-right-side">
                  <Suspense fallback={<div className="search-loading"></div>}>
                      <SearchBar />
                  </Suspense>
                  <div className="header-right-side-add">
                      <NavLink to="/add-definition" aria-label={t('add_word.add_word')}>
                          <FontAwesomeIcon icon={faPlus} size="2x" />
                      </NavLink>
                  </div>
                  <div className="header-right-side-divider"></div>
                  <button type="button"
                    className="header-right-side-language"
                    aria-label={currentLang === 'en' ? 'العربية' : 'English'}
                    onClick={handleCountrySwitch}
                    onMouseEnter={handleHover}
                    onMouseLeave={handleNoHover}
                    style={languageButtonStyle}
                  >
                      <Suspense fallback={<div>Loading...</div>}>
                        {currentLang === 'en' ? (
                          <>
                              <US title="United States" />
                              <p>EN</p>
                          </>
                        ) : (
                          <>
                              <EG title="Egypt" />
                              <p>AR</p>
                          </>
                        )}
                      </Suspense>
                  </button>
                  
                  <ThemeModeToggle
                    className="header-right-side-mode"
                    mode={themeMode}
                    onChange={toggleThemeMode}
                  />
                  
                  <div className="header-right-side-user">
                      <NavLink to="/login" aria-label={t('login.login')}>
                          <i className="fa-solid fa-user"></i>
                          <FontAwesomeIcon icon={faUser} size="xl" />
                          {/*<img src={userImage} alt={t('common_terms.user')} />*/}
                      </NavLink>
                  </div>
                  
                  {/* Burger menu */}
                  <button type="button"
                    ref={burgerMenuRef}
                    className={`header-right-side-burger ${change ? 'change' : ''}`}
                    aria-label={t('toolbar_items.menu')}
                    aria-controls="mobile-navigation"
                    aria-expanded={change}
                    onClick={() => change ? closeMenu() : setChange(true)}
                  >
                      <span className="bar1"></span>
                      <span className="bar2"></span>
                      <span className="bar3"></span>
                  </button>
              </div>
          </div>
          <nav id="mobile-navigation" ref={overlayNav} className="nav-overlay" hidden={!change} aria-label={t('toolbar_items.menu')}>
              <div className="nav-overlay-content">
                  <NavLink to="/" onClick={closeMenu}>
                      {t('toolbar_items.home')}
                  </NavLink>
                  <NavLink to="/advanced-search" onClick={closeMenu}>
                      {t('toolbar_items.advanced_search')}
                  </NavLink>
                  <NavLink to="/feeling-lucky" onClick={closeMenu}>
                      {t('toolbar_items.word_of_the_day')}
                  </NavLink>
                  <NavLink to="/chatbot" onClick={closeMenu}>
                      {t('toolbar_items.chatbot')}
                  </NavLink>
                  <div className="nav-overlay-content-bottom">
                      <ThemeModeToggle
                        className="nav-overlay-content-bottom-mode"
                        mode={themeMode}
                        onChange={toggleThemeMode}
                      />

                      <button type="button"
                        className="nav-overlay-content-bottom-language"
                        onClick={handleCountrySwitch}
                        aria-label={currentLang === 'en' ? 'العربية' : 'English'}
                        style={languageButtonStyle}
                      >
                          <Suspense fallback={<div>Loading...</div>}>
                            {currentLang === 'en' ? (
                              <>
                                  <US title="United States" />
                              </>
                            ) : (
                              <>
                                  <EG title="Egypt" />
                              </>
                            )}
                          </Suspense>
                      </button>

                      <div className="nav-overlay-content-bottom-user">
                          <NavLink to="/login" onClick={closeMenu} aria-label={t('login.login')}>
                              <i className="fa-solid fa-user"></i>
                              <FontAwesomeIcon icon={faUser} size="sm"/>
                              {/*<img src={userImage} alt={t('common_terms.user')} />*/}
                          </NavLink>
                      </div>
                  </div>
              </div>
          </nav>
      </>
    );
};

export default Header;
