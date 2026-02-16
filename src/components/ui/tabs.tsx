import React, { createContext, useContext, useState } from 'react';

const TabsContext = createContext<{
    value: string;
    onValueChange: (value: string) => void;
} | null>(null);

export const Tabs = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { value: string; onValueChange: (value: string) => void }>(
    ({ className = '', value, onValueChange, children, ...props }, ref) => (
        <TabsContext.Provider value={{ value, onValueChange }}>
            <div ref={ref} className={className} {...props}>
                {children}
            </div>
        </TabsContext.Provider>
    )
);
Tabs.displayName = 'Tabs';

export const TabsList = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    ({ className = '', ...props }, ref) => (
        <div
            ref={ref}
            className={`inline-flex h-10 items-center justify-center rounded-md bg-slate-100 p-1 text-slate-500 ${className}`}
            {...props}
        />
    )
);
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string }>(
    ({ className = '', value, ...props }, ref) => {
        const context = useContext(TabsContext);
        const isActive = context?.value === value;

        return (
            <button
                ref={ref}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => context?.onValueChange(value)}
                className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${isActive
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'hover:bg-slate-200/50 hover:text-slate-900'
                    } ${className}`}
                {...props}
            />
        );
    }
);
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { value: string }>(
    ({ className = '', value, children, ...props }, ref) => {
        const context = useContext(TabsContext);
        if (context?.value !== value) return null;

        return (
            <div
                ref={ref}
                role="tabpanel"
                className={`mt-2 ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 ${className}`}
                {...props}
            >
                {children}
            </div>
        );
    }
);
TabsContent.displayName = 'TabsContent';
