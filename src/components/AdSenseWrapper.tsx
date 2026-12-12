import React, { useEffect, useRef } from 'react';
import ErrorBoundary from './ErrorBoundary';

interface AdSenseWrapperProps {
  client: string;
  slot: string;
  format?: string;
  responsive?: string;
  style?: React.CSSProperties;
  className?: string;
  adKey?: string; // Unique identifier for the ad
}

const AdSenseWrapper: React.FC<AdSenseWrapperProps> = ({
  client,
  slot,
  format = 'auto',
  responsive = 'true',
  style = {},
  className = '',
  adKey = slot, // Default to using slot as the key
}) => {
  const adRef = useRef<HTMLDivElement>(null);
  const adId = `ad-${slot}-${adKey}`;

  useEffect(() => {
    const container = adRef.current;
    if (!container) return;

    let active = true;
    let observer: ResizeObserver | undefined;
    let frame: number | undefined;
    const requestAd = (width: number) => {
      if (!active || width <= 0) return;
      active = false;
      observer?.disconnect();
      window.removeEventListener('resize', checkWidth);

      const ad = document.createElement('ins');
      ad.className = 'adsbygoogle';
      ad.style.display = 'block';
      ad.dataset.adClient = client;
      ad.dataset.adSlot = slot;
      if (format) ad.dataset.adFormat = format;
      if (responsive) ad.dataset.fullWidthResponsive = responsive;
      container.appendChild(ad);
      const adWindow = window as Window & { adsbygoogle?: Pick<object[], 'push'> };
      try {
        const queue = adWindow.adsbygoogle ??= new Array<object>();
        queue.push({});
      } catch (error) {
        console.error('AdSense error:', error);
      }
    };
    const checkWidth = () => requestAd(container.getBoundingClientRect().width);
    // Responsive page layouts hide some slots completely until a breakpoint changes.
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(([entry]) => requestAd(entry.contentRect.width));
      observer.observe(container);
    } else {
      frame = window.requestAnimationFrame(checkWidth);
      window.addEventListener('resize', checkWidth);
    }

    return () => {
      active = false;
      observer?.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', checkWidth);
      container.replaceChildren();
    };
  }, [client, slot, format, responsive, adKey]);

  // Fallback UI in case of ad error
  const adErrorFallback = (
    <div 
      style={{
        ...style,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'var(--tertiary-color)',
        color: 'var(--primary-color)',
        padding: '10px',
        textAlign: 'center',
        fontSize: '0.8rem',
        minHeight: '90px',
      }}
      className={className}
    >
      <p>Advertisement</p>
    </div>
  );

  return (
    <ErrorBoundary fallback={adErrorFallback}>
      <div 
        ref={adRef} 
        id={adId} 
        className={`adsense-container ${className}`}
        style={style}
      />
    </ErrorBoundary>
  );
};

export default AdSenseWrapper;
