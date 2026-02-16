
import { useState, useRef, useEffect } from 'react';
import { Finding, ChatMessage } from '@/types';
import { ArrowLeft, Send, Loader2, Coins } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface PIDeepDiveChatProps {
    finding: Finding;
    chatHistory: ChatMessage[];
    onSendMessage: (message: string) => void;
    onBack: () => void;
    availableCredits: number;
}

const CREDIT_COST_PER_MESSAGE = 2;

export const PIDeepDiveChat: React.FC<PIDeepDiveChatProps> = ({
    finding,
    chatHistory,
    onSendMessage,
    onBack,
    availableCredits
}) => {
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [chatHistory]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputValue.trim() || isLoading || availableCredits < CREDIT_COST_PER_MESSAGE) return;

        onSendMessage(inputValue.trim());
        setInputValue('');
        setIsLoading(true);

        // Simulate loading
        setTimeout(() => setIsLoading(false), 1000);
    };

    const handleQuestionClick = (question: string) => {
        if (availableCredits < CREDIT_COST_PER_MESSAGE) return;
        setInputValue(question);
    };

    const hasEnoughCredits = availableCredits >= CREDIT_COST_PER_MESSAGE;

    return (
        <div className="max-w-5xl mx-auto">
            {/* Header */}
            <div className="mb-6">
                <button
                    onClick={onBack}
                    className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors mb-4"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span className="text-sm font-bold uppercase tracking-wider">Back to Results</span>
                </button>

                <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-6">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <div className="text-xs text-indigo-400 uppercase tracking-wider mb-2 font-bold">
                                Deep-Dive Analysis
                            </div>
                            <h2 className="text-2xl font-black text-white mb-2">{finding.title}</h2>
                            <p className="text-sm text-slate-400">{finding.summary}</p>
                        </div>
                        <div className="text-right">
                            <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Credits</div>
                            <div className="text-2xl font-black text-white">{availableCredits}</div>
                            <div className="text-xs text-slate-500">{CREDIT_COST_PER_MESSAGE} per message</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Chat Container */}
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl overflow-hidden flex flex-col" style={{ height: '600px' }}>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {chatHistory.length === 0 && (
                        <div className="text-center py-12">
                            <div className="text-4xl mb-4">💬</div>
                            <h3 className="text-lg font-bold text-white mb-2">Start a Conversation</h3>
                            <p className="text-sm text-slate-400 mb-6">
                                Ask questions to dive deeper into this finding
                            </p>

                            {/* Suggested Questions */}
                            {finding.suggestedQuestions && finding.suggestedQuestions.length > 0 && (
                                <div className="max-w-2xl mx-auto">
                                    <div className="text-xs text-slate-400 uppercase tracking-wider mb-3 font-bold">
                                        Suggested Questions
                                    </div>
                                    <div className="space-y-2">
                                        {finding.suggestedQuestions.map((question, index) => (
                                            <button
                                                key={index}
                                                onClick={() => handleQuestionClick(question)}
                                                disabled={!hasEnoughCredits}
                                                className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all ${hasEnoughCredits
                                                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 hover:border-slate-600'
                                                    : 'bg-slate-800/50 text-slate-600 cursor-not-allowed border border-slate-800'
                                                    }`}
                                            >
                                                {question}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <AnimatePresence>
                        {chatHistory.map((message) => (
                            <motion.div
                                key={message.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                            >
                                <div
                                    className={`max-w-[80%] rounded-2xl px-4 py-3 ${message.role === 'user'
                                        ? 'bg-indigo-500 text-white'
                                        : 'bg-slate-800 text-slate-200 border border-slate-700'
                                        }`}
                                >
                                    <div className="text-sm leading-relaxed prose prose-invert prose-p:my-2 prose-ul:my-2 prose-li:my-1 prose-headings:font-bold prose-headings:text-indigo-300 max-w-none">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                                    </div>
                                    {message.creditsUsed && (
                                        <div className="text-xs opacity-60 mt-2 flex items-center gap-1">
                                            <Coins className="w-3 h-3" />
                                            {message.creditsUsed} credits
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>

                    {isLoading && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex justify-start"
                        >
                            <div className="bg-slate-800 border border-slate-700 rounded-2xl px-4 py-3 flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                                <span className="text-sm text-slate-400">Analyzing...</span>
                            </div>
                        </motion.div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="border-t border-slate-800 p-4">
                    {!hasEnoughCredits && (
                        <div className="mb-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-sm">
                            <Coins className="w-4 h-4 text-red-400" />
                            <span className="text-red-300">
                                Insufficient credits. You need {CREDIT_COST_PER_MESSAGE} credits per message.
                            </span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="flex gap-3">
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder={hasEnoughCredits ? "Ask a cross-dimensional question..." : "Insufficient credits"}
                            disabled={!hasEnoughCredits || isLoading}
                            className="flex-1 px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                        <button
                            type="submit"
                            disabled={!inputValue.trim() || !hasEnoughCredits || isLoading}
                            className="px-6 py-3 bg-indigo-500 hover:bg-indigo-600 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-xl font-bold transition-colors flex items-center gap-2"
                        >
                            {isLoading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <Send className="w-5 h-5" />
                                    <span className="hidden sm:inline">Send</span>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-2 text-xs text-slate-500 text-center">
                        Each message costs {CREDIT_COST_PER_MESSAGE} credits • {availableCredits} credits available
                    </div>
                </div>
            </div>
        </div>
    );
};
