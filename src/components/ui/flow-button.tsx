'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '../../context/RouterContext';

export interface FlowButtonProps {
  text?: string;
  href?: string;
  className?: string;
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent<any>) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  'aria-label'?: string;
  variant?: 'ink' | 'terracotta' | 'outline';
}

export function FlowButton({
  text = 'Curated Collections',
  href,
  className = '',
  children,
  onClick,
  type = 'button',
  disabled = false,
  'aria-label': ariaLabel,
  variant = 'ink',
}: FlowButtonProps) {
  // Theme color styles tuned to Sawah brand palette
  const variantStyles = {
    ink: {
      base: 'border-[#1F211D] bg-[#1F211D] text-[#F4F0E8] hover:border-[#F15B3B] hover:text-white',
      circle: 'bg-[#F15B3B]',
      arrow: 'stroke-current group-hover:stroke-white',
    },
    terracotta: {
      base: 'border-[#F15B3B] bg-[#F15B3B] text-white hover:border-[#1F211D]',
      circle: 'bg-[#1F211D]',
      arrow: 'stroke-white group-hover:stroke-[#F4F0E8]',
    },
    outline: {
      base: 'border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] hover:border-transparent hover:text-white',
      circle: 'bg-[#1F211D]',
      arrow: 'stroke-[#1F211D] group-hover:stroke-white',
    },
  }[variant];

  const content = (
    <>
      {/* Left incoming arrow (arr-2) */}
      <ArrowRight
        className={`absolute w-4 h-4 left-[-30%] fill-none z-[9] group-hover:left-4.5 transition-all duration-[750ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${variantStyles.arrow}`}
        strokeWidth={2}
        aria-hidden="true"
      />

      {/* Button Text label */}
      <span className="relative z-[1] px-1 -translate-x-2 group-hover:translate-x-2 transition-transform duration-[700ms] ease-out">
        {children || text}
      </span>

      {/* Expanding flow circle in brand theme color */}
      <span
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 ${variantStyles.circle} rounded-full opacity-0 pointer-events-none group-hover:w-[380px] group-hover:h-[380px] group-hover:opacity-100 transition-all duration-[800ms] ease-[cubic-bezier(0.19,1,0.22,1)]`}
        aria-hidden="true"
      />

      {/* Right outgoing arrow (arr-1) */}
      <ArrowRight
        className={`absolute w-4 h-4 right-4.5 fill-none z-[9] group-hover:right-[-30%] transition-all duration-[750ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${variantStyles.arrow}`}
        strokeWidth={2}
        aria-hidden="true"
      />
    </>
  );

  const sharedClasses = `sawah-flow-btn group relative inline-flex items-center justify-center gap-1 overflow-hidden rounded-[2px] border px-7 py-4 text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-all duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)] active:translate-y-[1px] shadow-xs select-none ${variantStyles.base} ${className}`;

  if (href) {
    return (
      <Link href={href} className={sharedClasses} onClick={onClick} aria-label={ariaLabel}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={sharedClasses}
      aria-label={ariaLabel}
    >
      {content}
    </button>
  );
}

export default FlowButton;
