import React, { useRef, useState } from 'react';
import { useSpring, animated } from '@react-spring/web';

interface MagneticButtonProps {
    children: React.ReactNode;
    strength?: number;
    className?: string;
    onClick?: () => void;
    disabled?: boolean;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
    children,
    strength = 0.3,
    className = '',
    onClick,
    disabled = false
}) => {
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [{ x, y }, api] = useSpring(() => ({ x: 0, y: 0 }));

    const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
        if (!buttonRef.current) return;

        const rect = buttonRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const deltaX = (e.clientX - centerX) * strength;
        const deltaY = (e.clientY - centerY) * strength;

        api.start({ x: deltaX, y: deltaY });
    };

    const handleMouseLeave = () => {
        api.start({
            x: 0,
            y: 0,
            config: { tension: 300, friction: 20 }
        });
    };

    return (
        <animated.button
            ref={buttonRef}
            className={className}
            style={{
                transform: x.to((x, y) => `translate(${x}px, ${y}px)`)
            }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={onClick}
            disabled={disabled}
        >
            {children}
        </animated.button>
    );
};

// Magnetic Card Component
interface MagneticCardProps {
    children: React.ReactNode;
    className?: string;
    tiltStrength?: number;
    glowOnHover?: boolean;
}

export const MagneticCard: React.FC<MagneticCardProps> = ({
    children,
    className = '',
    tiltStrength = 10,
    glowOnHover = false
}) => {
    const cardRef = useRef<HTMLDivElement>(null);
    const [{ rotateX, rotateY }, api] = useSpring(() => ({
        rotateX: 0,
        rotateY: 0
    }));

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!cardRef.current) return;

        const rect = cardRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateXValue = ((y - centerY) / centerY) * -tiltStrength;
        const rotateYValue = ((x - centerX) / centerX) * tiltStrength;

        api.start({
            rotateX: rotateXValue,
            rotateY: rotateYValue
        });
    };

    const handleMouseLeave = () => {
        api.start({
            rotateX: 0,
            rotateY: 0,
            config: { tension: 300, friction: 20 }
        });
    };

    return (
        <animated.div
            ref={cardRef}
            className={className}
            style={{
                transform: rotateX.to(
                    (rx, ry) => `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg)`
                ),
                transformStyle: 'preserve-3d'
            }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
        >
            {children}
        </animated.div>
    );
};

// Floating Action Button with Magnetic Effect
interface FloatingActionButtonProps {
    icon: React.ReactNode;
    onClick: () => void;
    position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
    label?: string;
}

export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
    icon,
    onClick,
    position = 'bottom-right',
    label
}) => {
    const [isHovered, setIsHovered] = useState(false);

    const positionClasses = {
        'bottom-right': 'bottom-6 right-6',
        'bottom-left': 'bottom-6 left-6',
        'top-right': 'top-6 right-6',
        'top-left': 'top-6 left-6'
    };

    return (
        <div className={`fixed ${positionClasses[position]} z-50`}>
            <MagneticButton
                strength={0.4}
                className="liquid-glass-button w-14 h-14 rounded-full flex items-center justify-center shadow-2xl glow"
                onClick={onClick}
            >
                <div
                    onMouseEnter={() => setIsHovered(true)}
                    onMouseLeave={() => setIsHovered(false)}
                >
                    {icon}
                </div>
            </MagneticButton>

            {label && isHovered && (
                <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 liquid-glass px-4 py-2 rounded-lg whitespace-nowrap">
                    <span className="text-sm font-bold text-slate-700">{label}</span>
                </div>
            )}
        </div>
    );
};
