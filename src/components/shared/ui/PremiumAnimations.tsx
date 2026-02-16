import React, { useEffect, useRef } from 'react';
import Lottie from 'lottie-react';

// Premium animation library
export const AnimationLibrary = {
    // Success celebration
    success: {
        path: 'https://assets2.lottiefiles.com/packages/lf20_touohxv0.json',
        loop: false,
        autoplay: true
    },
    // Loading spinner
    loading: {
        path: 'https://assets9.lottiefiles.com/packages/lf20_a2chheio.json',
        loop: true,
        autoplay: true
    },
    // Data analysis
    dataAnalysis: {
        path: 'https://assets4.lottiefiles.com/packages/lf20_qjosmk4w.json',
        loop: true,
        autoplay: true
    },
    // Chart growth
    chartGrowth: {
        path: 'https://assets10.lottiefiles.com/packages/lf20_khzniaya.json',
        loop: false,
        autoplay: true
    },
    // Rocket launch
    rocketLaunch: {
        path: 'https://assets5.lottiefiles.com/packages/lf20_obhph3sh.json',
        loop: false,
        autoplay: true
    }
};

interface LottieAnimationProps {
    animationData: any;
    loop?: boolean;
    autoplay?: boolean;
    className?: string;
    onComplete?: () => void;
}

export const LottieAnimation: React.FC<LottieAnimationProps> = ({
    animationData,
    loop = false,
    autoplay = true,
    className = '',
    onComplete
}) => {
    const lottieRef = useRef<any>(null);

    return (
        <Lottie
            lottieRef={lottieRef}
            animationData={animationData}
            loop={loop}
            autoplay={autoplay}
            className={className}
            onComplete={onComplete}
        />
    );
};

// Success Celebration Component
export const SuccessCelebration: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
    return (
        <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center">
            <div className="w-96 h-96">
                <Lottie
                    animationData={require('./animations/success.json')}
                    loop={false}
                    autoplay={true}
                    onComplete={onComplete}
                />
            </div>
        </div>
    );
};

// Loading State Component
export const PremiumLoader: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => {
    return (
        <div className="flex flex-col items-center justify-center p-12">
            <div className="w-32 h-32">
                <Lottie
                    animationData={require('./animations/loading.json')}
                    loop={true}
                    autoplay={true}
                />
            </div>
            <p className="mt-4 text-sm font-bold text-slate-600">{message}</p>
        </div>
    );
};

// Micro-interaction: Button Press
export const ButtonPressAnimation: React.FC<{ children: React.ReactNode; onClick?: () => void }> = ({
    children,
    onClick
}) => {
    const [isPressed, setIsPressed] = React.useState(false);

    return (
        <div
            className="relative cursor-pointer"
            onMouseDown={() => setIsPressed(true)}
            onMouseUp={() => setIsPressed(false)}
            onMouseLeave={() => setIsPressed(false)}
            onClick={onClick}
            style={{
                transform: isPressed ? 'scale(0.95)' : 'scale(1)',
                transition: 'transform 0.1s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
        >
            {children}
        </div>
    );
};

// Micro-interaction: Hover Glow
export const HoverGlow: React.FC<{ children: React.ReactNode; color?: string }> = ({
    children,
    color = '#667eea'
}) => {
    const [isHovered, setIsHovered] = React.useState(false);

    return (
        <div
            className="relative"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            style={{
                boxShadow: isHovered
                    ? `0 0 30px ${color}40, 0 0 60px ${color}30, 0 0 90px ${color}20`
                    : 'none',
                transition: 'box-shadow 0.3s ease'
            }}
        >
            {children}
        </div>
    );
};
