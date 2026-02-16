import React from 'react';
import { X } from 'lucide-react';

interface DialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: React.ReactNode;
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/50 backdrop-blur-sm"
                onClick={() => onOpenChange(false)}
            />

            {/* Container to handle positioning */}
            <div className="relative z-50 w-full max-w-lg p-4">
                {React.Children.map(children, child => {
                    if (React.isValidElement(child) && child.type === DialogContent) {
                        return React.cloneElement(child as any, { onOpenChange });
                    }
                    return child;
                })}
            </div>
        </div>
    );
}

export const DialogContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { onOpenChange?: (open: boolean) => void }>(
    ({ className = '', children, onOpenChange, ...props }, ref) => (
        <div
            ref={ref}
            className={`relative grid w-full gap-4 border bg-white p-6 shadow-lg duration-200 sm:rounded-lg ${className}`}
            {...props}
        >
            {children}
            <button
                onClick={() => onOpenChange?.(false)}
                className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-white transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-slate-100 data-[state=open]:text-slate-500"
            >
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
            </button>
        </div>
    )
);
DialogContent.displayName = 'DialogContent';

export const DialogHeader = ({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) => (
    <div className={`flex flex-col space-y-1.5 text-center sm:text-left ${className}`} {...props} />
);
DialogHeader.displayName = 'DialogHeader';

export const DialogTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
    ({ className = '', ...props }, ref) => (
        <h2
            ref={ref}
            className={`text-lg font-semibold leading-none tracking-tight ${className}`}
            {...props}
        />
    )
);
DialogTitle.displayName = 'DialogTitle';
