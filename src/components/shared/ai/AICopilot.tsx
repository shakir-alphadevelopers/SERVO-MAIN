import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Sparkles, Send, Loader2, X, Trash2, Copy, Check, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { sendChatMessage, buildAnalysisContext, ChatMessage, AnalysisContext } from '@/services/api/chatService';
import "@/styles/liquid-glass.css";

// Translation configuration
const translations = {
    en: {
        title: 'AI Copilot',
        subtitle: 'Ask anything about your data',
        placeholder: 'Ask a question...',
        startConversation: 'Start a conversation with AI',
        tryAsking: 'Try asking:',
        clearChat: 'Clear chat',
        close: 'Close',
        send: 'Send',
        copied: 'Copied!',
        copy: 'Copy',
        retry: 'Retry',
        typing: 'AI is typing...',
        networkError: 'No internet connection',
        timeoutError: 'Request timed out',
        genericError: 'Failed to get response',
        suggestedCommands: [
            "Show top 5 campaigns by ROAS",
            "Why is campaign X performing better?",
            "Budget optimization recommendations",
            "Analyze audience segments"
        ]
    },
    lv: {
        title: 'AI Palīgs',
        subtitle: 'Jautā jebko par datiem',
        placeholder: 'Uzdod jautājumu...',
        startConversation: 'Sāc sarunu ar AI',
        tryAsking: 'Ieteikumi:',
        clearChat: 'Notīrīt čatu',
        close: 'Aizvērt',
        send: 'Sūtīt',
        copied: 'Nokopēts!',
        copy: 'Kopēt',
        retry: 'Mēģināt vēlreiz',
        typing: 'AI raksta...',
        networkError: 'Nav interneta savienojuma',
        timeoutError: 'Pieprasījums prasīja pārāk ilgu laiku',
        genericError: 'Neizdevās saņemt atbildi',
        suggestedCommands: [
            "Parādi top 5 kampaņas pēc ROAS",
            "Kāpēc kampaņa X darbojas labāk?",
            "Ieteikumi budžeta optimizācijai",
            "Analizē auditorijas segmentus"
        ]
    }
};

interface Message extends ChatMessage {
    timestamp: Date;
    id: string;
    isError?: boolean;
}

interface AICopilotProps {
    onCommand?: (command: string, response: string) => void;
    language?: 'en' | 'lv';
    analysisData?: any;
}

export const AICopilot: React.FC<AICopilotProps> = ({
    onCommand,
    language = 'en',
    analysisData
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [lastUserMessage, setLastUserMessage] = useState<string>('');

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const contextRef = useRef<AnalysisContext | undefined>();

    const t = translations[language];

    // Build context only when analysisData changes
    useEffect(() => {
        contextRef.current = analysisData ? buildAnalysisContext(analysisData) : undefined;
    }, [analysisData]);

    // Memoize chat history for API (without UI metadata)
    const chatHistory = useMemo<ChatMessage[]>(() =>
        messages
            .filter(m => !m.isError) // Don't send error messages to API
            .map(({ role, content }) => ({ role, content })),
        [messages]
    );

    // Auto-scroll to bottom when new messages arrive
    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    useEffect(() => {
        if (messages.length > 0) {
            scrollToBottom();
        }
    }, [messages, scrollToBottom]);

    // Auto-focus input when panel opens
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) {
                setIsOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setInput(e.target.value);
    }, []);

    const getErrorMessage = useCallback((error: any): string => {
        const errorMsg = error?.message || '';

        if (errorMsg.includes('network') || errorMsg.includes('Network')) {
            return t.networkError;
        }
        if (errorMsg.includes('timeout') || errorMsg.includes('Timeout')) {
            return t.timeoutError;
        }
        return `${t.genericError}: ${errorMsg}`;
    }, [t]);

    const sendMessage = useCallback(async (messageContent: string) => {
        const userMessage: Message = {
            role: 'user',
            content: messageContent,
            timestamp: new Date(),
            id: `user-${Date.now()}`
        };

        setMessages(prev => [...prev, userMessage]);
        setLastUserMessage(messageContent);
        setIsLoading(true);

        try {
            // Use memoized chat history + new message
            const currentHistory: ChatMessage[] = [
                ...chatHistory,
                { role: 'user', content: messageContent }
            ];

            // Call real backend with cached context
            const response = await sendChatMessage(currentHistory, contextRef.current);

            const aiMessage: Message = {
                role: 'assistant',
                content: response.content,
                timestamp: new Date(),
                id: `ai-${Date.now()}`
            };

            setMessages(prev => [...prev, aiMessage]);

            if (onCommand) {
                onCommand(messageContent, aiMessage.content);
            }
        } catch (error: any) {
            const errorMessage: Message = {
                role: 'assistant',
                content: getErrorMessage(error),
                timestamp: new Date(),
                id: `error-${Date.now()}`,
                isError: true
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    }, [chatHistory, onCommand, getErrorMessage]);

    const handleSubmit = useCallback(async () => {
        if (!input.trim() || isLoading) return;

        const messageContent = input.trim();
        setInput('');
        await sendMessage(messageContent);
    }, [input, isLoading, sendMessage]);

    const handleRetry = useCallback(async () => {
        if (!lastUserMessage || isLoading) return;

        // Remove last error message
        setMessages(prev => prev.filter(m => !m.isError || m.id !== prev[prev.length - 1]?.id));

        await sendMessage(lastUserMessage);
    }, [lastUserMessage, isLoading, sendMessage]);

    const handleKeyPress = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    }, [handleSubmit]);

    const handleClearChat = useCallback(() => {
        setMessages([]);
        setLastUserMessage('');
    }, []);

    const handleSuggestedCommand = useCallback((cmd: string) => {
        setInput(cmd);
        setTimeout(() => {
            inputRef.current?.focus();
        }, 0);
    }, []);

    const handleCopyMessage = useCallback((messageId: string, content: string) => {
        navigator.clipboard.writeText(content);
        setCopiedId(messageId);
        setTimeout(() => setCopiedId(null), 2000);
    }, []);

    const formatTime = useCallback((date: Date) => {
        return date.toLocaleTimeString(language === 'lv' ? 'lv-LV' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }, [language]);

    const suggestedCommands = useMemo(() => t.suggestedCommands, [t.suggestedCommands]);

    return (
        <>
            {/* Floating Button - Sticky, always visible */}
            <motion.button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed bottom-6 right-6 z-[9999] bg-gradient-to-br from-indigo-500 to-purple-600 w-14 h-14 rounded-full flex items-center justify-center shadow-2xl hover:shadow-indigo-500/50 transition-shadow"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                aria-label={isOpen ? t.close : t.title}
            >
                <Sparkles className="w-6 h-6 text-white" />
            </motion.button>

            {/* Chat Panel - Sticky, always on top */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="fixed bottom-24 right-6 z-[9998] w-96 max-w-[calc(100vw-3rem)] liquid-glass-premium rounded-2xl shadow-2xl overflow-hidden border border-white/20"
                        role="dialog"
                        aria-label={t.title}
                    >
                        {/* Header */}
                        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 p-4 border-b border-white/20">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                                        <Sparkles className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white">{t.title}</h3>
                                        <p className="text-xs text-white/80">{t.subtitle}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    {messages.length > 0 && (
                                        <button
                                            onClick={handleClearChat}
                                            className="p-2 hover:bg-white/10 rounded-full transition-colors"
                                            aria-label={t.clearChat}
                                            title={t.clearChat}
                                        >
                                            <Trash2 className="w-4 h-4 text-white" />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setIsOpen(false)}
                                        className="p-2 hover:bg-white/10 rounded-full transition-colors"
                                        aria-label={t.close}
                                        title={t.close}
                                    >
                                        <X className="w-5 h-5 text-white" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Messages */}
                        <div
                            className="h-96 overflow-y-auto p-4 space-y-4 bg-slate-50"
                            role="log"
                            aria-live="polite"
                            aria-atomic="false"
                        >
                            {messages.length === 0 && (
                                <div className="text-center py-8">
                                    <Sparkles className="w-12 h-12 text-indigo-400 mx-auto mb-4" />
                                    <p className="text-sm text-slate-600 font-semibold mb-4">
                                        {t.startConversation}
                                    </p>

                                    {/* Suggested Commands */}
                                    <div className="space-y-2">
                                        <p className="text-xs text-slate-500 font-bold uppercase">
                                            {t.tryAsking}
                                        </p>
                                        {suggestedCommands.map((cmd, i) => (
                                            <button
                                                key={i}
                                                onClick={() => handleSuggestedCommand(cmd)}
                                                className="w-full text-left p-3 liquid-glass hover:bg-indigo-50 rounded-lg text-sm text-slate-700 transition-all border border-slate-200 hover:border-indigo-300 hover-lift"
                                            >
                                                "{cmd}"
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {messages.map((message) => (
                                <motion.div
                                    key={message.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div
                                        className={`max-w-[80%] ${message.role === 'user'
                                            ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white'
                                            : message.isError
                                                ? 'bg-red-50 text-red-900 border border-red-200'
                                                : 'bg-white text-slate-900 border border-slate-200'
                                            } rounded-2xl overflow-hidden shadow-sm`}
                                    >
                                        <div className="p-3">
                                            <p className="text-sm font-medium whitespace-pre-wrap">
                                                {message.content}
                                            </p>
                                        </div>
                                        <div className={`flex items-center justify-between px-3 pb-2 gap-2 ${message.role === 'user'
                                            ? 'text-white/70'
                                            : message.isError
                                                ? 'text-red-400'
                                                : 'text-slate-400'
                                            }`}>
                                            <span className="text-[10px]">
                                                {formatTime(message.timestamp)}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                {message.isError && (
                                                    <button
                                                        onClick={handleRetry}
                                                        disabled={isLoading}
                                                        className="p-1 rounded hover:bg-red-100 transition-colors disabled:opacity-50"
                                                        aria-label={t.retry}
                                                        title={t.retry}
                                                    >
                                                        <RefreshCw className="w-3 h-3" />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleCopyMessage(message.id, message.content)}
                                                    className="p-1 rounded hover:bg-black/10 transition-colors"
                                                    aria-label={copiedId === message.id ? t.copied : t.copy}
                                                    title={copiedId === message.id ? t.copied : t.copy}
                                                >
                                                    {copiedId === message.id ? (
                                                        <Check className="w-3 h-3" />
                                                    ) : (
                                                        <Copy className="w-3 h-3" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}

                            {isLoading && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex justify-start"
                                >
                                    <div className="bg-white border border-slate-200 p-3 rounded-2xl flex items-center gap-2">
                                        <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                                        <span className="text-xs text-slate-500 font-medium">{t.typing}</span>
                                    </div>
                                </motion.div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input */}
                        <div className="p-4 border-t border-slate-200 bg-white">
                            <div className="flex gap-2">
                                <input
                                    ref={inputRef}
                                    value={input}
                                    onChange={handleInputChange}
                                    onKeyPress={handleKeyPress}
                                    placeholder={t.placeholder}
                                    maxLength={500}
                                    className="flex-1 px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-indigo-500 rounded-xl outline-none font-medium text-slate-900 placeholder-slate-400 transition-all"
                                    disabled={isLoading}
                                    aria-label={t.placeholder}
                                />
                                <button
                                    onClick={handleSubmit}
                                    disabled={isLoading || !input.trim()}
                                    className="bg-gradient-to-br from-indigo-500 to-purple-600 disabled:from-slate-300 disabled:to-slate-400 w-12 h-12 rounded-xl flex items-center justify-center disabled:opacity-50 transition-all hover:shadow-lg disabled:hover:shadow-none"
                                    aria-label={t.send}
                                    title={t.send}
                                >
                                    <Send className="w-5 h-5 text-white" />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};