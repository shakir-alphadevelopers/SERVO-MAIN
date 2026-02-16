import React from 'react';

export const Alert = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { variant?: 'default' | 'destructive' }>(
    ({ className = '', variant = 'default', ...props }, ref) => (
        <div
            ref={ref}
            role="alert"
            className={`relative w-full rounded-lg border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-slate-950 ${variant === 'destructive'
                    ? 'border-red-500/50 text-red-500 dark:border-red-500 [&>svg]:text-red-500'
                    : 'bg-white text-slate-950'
                } ${className}`}
            {...props}
        />
    )
);
Alert.displayName = 'Alert';

export const AlertDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
    ({ className = '', ...props }, ref) => (
        <div
            ref={ref}
            className={`text-sm [&_p]:leading-relaxed ${className}`}
            {...props}
        />
    )
);
AlertDescription.displayName = 'AlertDescription';
