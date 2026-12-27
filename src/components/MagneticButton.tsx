import React, { useRef } from 'react';

interface MagneticButtonProps {
  as?: 'button' | 'a';
  href?: string;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  strength?: number;
  children: React.ReactNode;
  ariaLabel?: string;
}

export function MagneticButton({
  as = 'button',
  href,
  type = 'button',
  className = '',
  onClick,
  strength = 0.22,
  children,
  ariaLabel,
}: MagneticButtonProps) {
  const ref = useRef<HTMLElement | null>(null);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (e.pointerType !== 'mouse') return;

    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    el.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`;
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'translate3d(0, 0, 0)';
  };

  const sharedProps = {
    className: `${className} transition-transform duration-200 ease-out`,
    onPointerMove: handleMove,
    onPointerLeave: handleLeave,
    onClick,
    'aria-label': ariaLabel,
  };

  if (as === 'a') {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        {...sharedProps}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type={type}
      {...sharedProps}
    >
      {children}
    </button>
  );
}
