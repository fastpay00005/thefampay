import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';

let activeModalCount = 0;
let previousBodyOverflow = '';

/**
 * Renders modals directly under document.body via React Portal so page-level
 * transforms, scroll containers, or sticky headers/navs can never clip, hide,
 * or mis-position fixed overlays. Preserves .famapp-scope for User App themes.
 */
export const ModalPortal = ({ children }) => {
  const { isFamApp } = useApp();
  const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  const applyFamScope = Boolean(isFamApp && !isAdminRoute);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (activeModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalCount += 1;

    return () => {
      activeModalCount = Math.max(0, activeModalCount - 1);
      if (activeModalCount === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className={applyFamScope ? 'famapp-scope relative z-[9999]' : 'relative z-[9999]'}>
      {children}
    </div>,
    document.body
  );
};

