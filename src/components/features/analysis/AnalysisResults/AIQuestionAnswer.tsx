import React, { useState } from 'react';
import { Send, Sparkles, Loader2, AlertCircle, CheckCircle, ExternalLink } from 'lucide-react';
import { Card } from '@/components/shared/ui/UIComponents';
import { AskAIResponse } from '@/types';

interface AIQuestionAnswerProps {
    suggestedQuestions: string[];
    onAskQuestion: (question: string) => Promise<AskAIResponse>;
    onJumpToRawData?: (sourceKey: string, filterHint?: string) => void;
    language: 'ENG' | 'LV';
}

interface ConversationMessage {
    id: string;
    question: string;
    response: AskAIResponse;
    timestamp: Date;
}

export const AIQuestionAnswer: React.FC<AIQuestionAnswerProps> = ({
    suggestedQuestions,
    onAskQuestion,
    onJumpToRawData,
    language
}) => {
    const [question, setQuestion] = useState('');
    const [conversation, setConversation] = useState<ConversationMessage[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isLV = language === 'LV';
    const t = {
        title: isLV ? 'Jautā AI Par Taviem Datiem' : 'Ask AI About Your Data',
        subtitle: isLV ? 'Uz pierādījumiem balstītas atbildes' : 'Evidence-based answers',
        suggested: isLV ? 'Ieteiktie Jautājumi' : 'Suggested Questions',
        askThis: isLV ? 'Uzdot Šo' : 'Ask This',
        yourQuestion: isLV ? 'Tavs Jautājums' : 'Your Question',
        send: isLV ? 'Sūtīt' : 'Send',
        evidence: isLV ? 'Pierādījumi' : 'Evidence',
        caveats: isLV ? 'Ierobežojumi' : 'Caveats',
        nextSteps: isLV ? 'Nākamie Soļi' : 'Next Steps',
        viewData: isLV ? 'Skatīt Datus' : 'View Data',
        noConversation: isLV ? 'Vēl nav jautājumu' : 'No questions yet',
        startAsking: isLV ? 'Sāc uzdot jautājumus, lai iegūtu AI insights' : 'Start asking questions to get AI insights'
    };

    const handleSuggestedQuestion = (q: string) => {
        setQuestion(q);
    };

    const handleSend = async () => {
        if (!question.trim() || isLoading) return;

        const questionText = question.trim();
        setQuestion('');
        setIsLoading(true);
        setError(null);

        try {
            const response = await onAskQuestion(questionText);

            const message: ConversationMessage = {
                id: crypto.randomUUID(),
                question: questionText,
                response,
                timestamp: new Date()
            };

            setConversation(prev => [...prev, message]);
        } catch (err) {
            setError(isLV
                ? 'Atvainojiet, radās kļūda. Lūdzu mēģiniet vēlreiz.'
                : 'Sorry, an error occurred. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const confidenceColors = {
        HIGH: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', badge: 'bg-green-100 text-green-800' },
        MEDIUM: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', badge: 'bg-yellow-100 text-yellow-800' },
        LOW: { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', badge: 'bg-orange-100 text-orange-800' }
    };

    return (
        <Card className="p-6">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg">
                    <Sparkles className="w-7 h-7 text-white" />
                </div>
                <div>
                    <h3 className="text-xl font-black text-slate-900">
                        {t.title}
                    </h3>
                    <p className="text-sm text-slate-500 mt-0.5">
                        {t.subtitle}
                    </p>
                </div>
            </div>

            {/* Suggested Questions */}
            {suggestedQuestions.length > 0 && conversation.length === 0 && (
                <div className="mb-6">
                    <p className="text-xs font-black text-slate-500 uppercase tracking-wider mb-3">
                        💡 {t.suggested}
                    </p>
                    <div className="space-y-2">
                        {suggestedQuestions.map((q, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleSuggestedQuestion(q)}
                                className="w-full text-left p-4 bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 rounded-xl border border-indigo-200 hover:border-indigo-300 transition-all group"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <p className="text-sm font-medium text-slate-700 flex-1">
                                        {idx + 1}. {q}
                                    </p>
                                    <span className="text-xs font-bold text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {t.askThis} →
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Question Input */}
            <div className="mb-6">
                <div className="relative">
                    <textarea
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder={t.yourQuestion}
                        disabled={isLoading}
                        className="w-full p-4 pr-14 bg-slate-50 border-2 border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl resize-none outline-none font-medium text-slate-900 placeholder-slate-400 transition-all disabled:opacity-50"
                        rows={3}
                    />
                    <button
                        onClick={handleSend}
                        disabled={!question.trim() || isLoading}
                        className="absolute bottom-4 right-4 w-10 h-10 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-lg flex items-center justify-center transition-all disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                    </button>
                </div>
                {error && (
                    <div className="mt-2 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-sm text-rose-700">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
            </div>

            {/* Conversation */}
            {conversation.length > 0 && (
                <div className="space-y-6">
                    {conversation.map((msg) => {
                        const colors = confidenceColors[msg.response.confidence];
                        return (
                            <div key={msg.id} className="space-y-4">
                                {/* Question */}
                                <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
                                    <p className="text-xs font-black text-indigo-600 uppercase tracking-wider mb-2">
                                        Q:
                                    </p>
                                    <p className="text-sm font-bold text-slate-900">
                                        {msg.question}
                                    </p>
                                </div>

                                {/* Answer */}
                                <div className={`p-5 ${colors.bg} border ${colors.border} rounded-xl`}>
                                    {/* Confidence Badge */}
                                    <div className="flex items-center justify-between mb-4">
                                        <p className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                            A:
                                        </p>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${colors.badge}`}>
                                            {msg.response.confidence} {isLV ? 'UZTICAMĪBA' : 'CONFIDENCE'}
                                        </span>
                                    </div>

                                    {/* Answer Text */}
                                    <div className="prose prose-sm max-w-none mb-4">
                                        <p className="text-sm font-medium text-slate-700 leading-relaxed whitespace-pre-wrap">
                                            {msg.response.answer}
                                        </p>
                                    </div>

                                    {/* Evidence */}
                                    {msg.response.evidence && msg.response.evidence.length > 0 && (
                                        <div className="mb-4">
                                            <p className="text-xs font-black text-slate-600 uppercase tracking-wider mb-2">
                                                📋 {t.evidence}
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {msg.response.evidence.map((ev, idx) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => onJumpToRawData && onJumpToRawData(ev.sourceKey || '', ev.filterHint)}
                                                        className="group px-3 py-2 bg-white/70 hover:bg-white border border-slate-200 hover:border-indigo-300 rounded-lg text-xs transition-all"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <div>
                                                                <div className="font-bold text-slate-900">
                                                                    {ev.metric}: {typeof ev.value === 'number' ? ev.value.toLocaleString() : ev.value}
                                                                </div>
                                                                <div className="text-slate-500">
                                                                    {ev.dimension} {ev.timeframe && `• ${ev.timeframe}`}
                                                                </div>
                                                            </div>
                                                            {ev.sourceKey && (
                                                                <ExternalLink className="w-3 h-3 text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                            )}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Caveats */}
                                    {msg.response.caveats && msg.response.caveats.length > 0 && (
                                        <div className="mb-4">
                                            <p className="text-xs font-black text-orange-600 uppercase tracking-wider mb-2">
                                                ⚠️ {t.caveats}
                                            </p>
                                            <ul className="space-y-1">
                                                {msg.response.caveats.map((caveat, idx) => (
                                                    <li key={idx} className="text-xs text-slate-600 flex items-start gap-2">
                                                        <span className="text-orange-500 mt-0.5">•</span>
                                                        <span>{caveat}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {/* Next Steps */}
                                    {msg.response.nextSteps && msg.response.nextSteps.length > 0 && (
                                        <div>
                                            <p className="text-xs font-black text-green-600 uppercase tracking-wider mb-2">
                                                🚀 {t.nextSteps}
                                            </p>
                                            <ul className="space-y-2">
                                                {msg.response.nextSteps.map((step, idx) => (
                                                    <li key={idx} className="flex items-start gap-2">
                                                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                                                        <span className="text-sm font-medium text-slate-700">{step}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Empty State */}
            {conversation.length === 0 && (
                <div className="text-center py-12">
                    <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Sparkles className="w-10 h-10 text-purple-500" />
                    </div>
                    <p className="text-slate-900 font-bold text-lg mb-2">{t.noConversation}</p>
                    <p className="text-sm text-slate-500">{t.startAsking}</p>
                </div>
            )}
        </Card>
    );
};
