import React from 'react';
import "@/styles/liquid-glass.css";

/* ==============================================
   PREMIUM CARD COMPONENT
   ============================================== */

interface CardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
    hover?: boolean;
    premium?: boolean;
    variant?: 'default' | 'gradient' | 'success' | 'warning';
}

export const Card: React.FC<CardProps> = ({
    children,
    className = '',
    onClick,
    hover = false,
    premium = true,
    variant = 'default'
}) => {
    const baseClass = premium ? 'liquid-glass-premium' : 'bg-white rounded-2xl border border-slate-200 shadow-sm';

    const variantClasses = {
        default: '',
        gradient: 'gradient-glass',
        success: 'success-glass',
        warning: 'warning-glass'
    };

    const hoverClass = hover ? 'hover-lift cursor-pointer' : '';

    return (
        <div
            onClick={onClick}
            className={`
                ${baseClass}
                ${variantClasses[variant]}
                ${hoverClass}
                smooth-all
                ${className}
            `}
        >
            {children}
        </div>
    );
};

/* ==============================================
   PREMIUM BADGE COMPONENT
   ============================================== */

interface BadgeProps {
    children: React.ReactNode;
    variant?: 'default' | 'success' | 'warning' | 'danger' | 'info';
    size?: 'sm' | 'md' | 'lg';
    glow?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
    children,
    variant = 'default',
    size = 'md',
    glow = false
}) => {
    const variants = {
        default: 'bg-slate-100 text-slate-700 border-slate-200',
        success: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        warning: 'bg-amber-100 text-amber-700 border-amber-200',
        danger: 'bg-rose-100 text-rose-700 border-rose-200',
        info: 'bg-indigo-100 text-indigo-700 border-indigo-200'
    };

    const sizes = {
        sm: 'px-2 py-0.5 text-[10px]',
        md: 'px-3 py-1 text-xs',
        lg: 'px-4 py-1.5 text-sm'
    };

    return (
        <span className={`
            inline-flex items-center font-bold uppercase tracking-wider rounded-full border
            ${variants[variant]}
            ${sizes[size]}
            ${glow ? 'glow' : ''}
            smooth-all
        `}>
            {children}
        </span>
    );
};

/* ==============================================
   PREMIUM TOOLTIP COMPONENT
   ============================================== */

interface TooltipProps {
    children: React.ReactNode;
    content: string;
    position?: 'top' | 'bottom' | 'left' | 'right';
}

export const Tooltip: React.FC<TooltipProps> = ({ children, content, position = 'top' }) => {
    const [show, setShow] = React.useState(false);

    const positions = {
        top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
        bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
        left: 'right-full top-1/2 -translate-y-1/2 mr-2',
        right: 'left-full top-1/2 -translate-y-1/2 ml-2'
    };

    return (
        <div
            className="relative inline-block"
            onMouseEnter={() => setShow(true)}
            onMouseLeave={() => setShow(false)}
        >
            {children}
            {show && (
                <div className={`
                    absolute z-50 px-3 py-2 text-xs font-medium text-white 
                    liquid-glass-dark rounded-lg shadow-lg
                    whitespace-nowrap animate-in fade-in duration-200
                    ${positions[position]}
                `}>
                    {content}
                    <div className={`
                        absolute w-2 h-2 bg-slate-900 transform rotate-45
                        ${position === 'top' ? 'bottom-[-4px] left-1/2 -translate-x-1/2' : ''}
                        ${position === 'bottom' ? 'top-[-4px] left-1/2 -translate-x-1/2' : ''}
                        ${position === 'left' ? 'right-[-4px] top-1/2 -translate-y-1/2' : ''}
                        ${position === 'right' ? 'left-[-4px] top-1/2 -translate-y-1/2' : ''}
                    `} />
                </div>
            )}
        </div>
    );
};

/* ==============================================
   PREMIUM LOADING SPINNER
   ============================================== */

interface LoadingSpinnerProps {
    size?: 'sm' | 'md' | 'lg';
    text?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ size = 'md', text }) => {
    const sizes = {
        sm: 'w-4 h-4',
        md: 'w-8 h-8',
        lg: 'w-12 h-12'
    };

    return (
        <div className="flex flex-col items-center justify-center gap-3">
            <div className={`
                ${sizes[size]} 
                border-4 border-slate-200 border-t-indigo-600 
                rounded-full animate-spin
            `} />
            {text && <p className="text-sm font-medium text-slate-600">{text}</p>}
        </div>
    );
};

/* ==============================================
   PREMIUM BUTTON COMPONENT
   ============================================== */

interface ButtonProps {
    children: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLButtonElement>;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    className?: string;
    magnetic?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
    children,
    onClick,
    variant = 'primary',
    size = 'md',
    disabled = false,
    className = '',
    magnetic = false
}) => {
    const variants = {
        primary: 'magnetic-button text-white',
        secondary: 'liquid-glass-button text-slate-900',
        outline: 'border-2 border-indigo-500 text-indigo-600 hover:bg-indigo-50',
        ghost: 'text-slate-700 hover:bg-slate-100'
    };

    const sizes = {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-4 py-2 text-base',
        lg: 'px-6 py-3 text-lg'
    };

    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`
                ${variants[variant]}
                ${sizes[size]}
                font-bold rounded-xl
                smooth-all
                disabled:opacity-50 disabled:cursor-not-allowed
                ${className}
            `}
        >
            {children}
        </button>
    );
};

/* ==============================================
   PREMIUM INPUT COMPONENT
   ============================================== */

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
    label,
    error,
    icon,
    className = '',
    ...props
}) => {
    return (
        <div className="w-full">
            {label && (
                <label className="block text-sm font-bold text-slate-700 mb-2">
                    {label}
                </label>
            )}
            <div className="relative">
                {icon && (
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        {icon}
                    </div>
                )}
                <input
                    {...props}
                    className={`
                        w-full px-4 py-3 
                        ${icon ? 'pl-10' : ''}
                        liquid-glass
                        border-2 border-slate-200
                        focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200
                        rounded-xl
                        text-slate-900 placeholder-slate-400
                        smooth-all
                        ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-200' : ''}
                        ${className}
                    `}
                />
            </div>
            {error && (
                <p className="mt-1 text-sm text-red-600 font-medium">
                    {error}
                </p>
            )}
        </div>
    );
};

/* ==============================================
   PREMIUM PROGRESS BAR
   ============================================== */

interface ProgressBarProps {
    value: number;
    max?: number;
    color?: 'primary' | 'success' | 'warning' | 'danger';
    showLabel?: boolean;
    className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
    value,
    max = 100,
    color = 'primary',
    showLabel = false,
    className = ''
}) => {
    const percentage = Math.min((value / max) * 100, 100);

    const colors = {
        primary: 'bg-gradient-to-r from-indigo-500 to-purple-500',
        success: 'bg-gradient-to-r from-emerald-500 to-teal-500',
        warning: 'bg-gradient-to-r from-amber-500 to-orange-500',
        danger: 'bg-gradient-to-r from-rose-500 to-pink-500'
    };

    return (
        <div className={`w-full ${className}`}>
            <div className="liquid-glass h-3 rounded-full overflow-hidden">
                <div
                    className={`h-full ${colors[color]} smooth-all`}
                    style={{ width: `${percentage}%` }}
                />
            </div>
            {showLabel && (
                <p className="text-xs text-slate-600 font-bold mt-1 text-right">
                    {Math.round(percentage)}%
                </p>
            )}
        </div>
    );
};
