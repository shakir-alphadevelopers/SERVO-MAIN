import React, { useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';

interface Comment {
    id: string;
    userId: string;
    userName: string;
    text: string;
    timestamp: Date;
    insightId: string;
}

interface AnalysisCommentsProps {
    insightId: string;
    workspaceId: string;
}

export const AnalysisComments: React.FC<AnalysisCommentsProps> = ({
    insightId,
    workspaceId
}) => {
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const addComment = async () => {
        if (!newComment.trim()) return;

        setIsLoading(true);
        // Simulator for now since backend endpoint might not exist yet
        try {
            // Mock API call
            await new Promise(resolve => setTimeout(resolve, 600));

            const comment: Comment = {
                id: Math.random().toString(36).substr(2, 9),
                userId: 'current-user',
                userName: 'You', // Placeholder
                text: newComment,
                timestamp: new Date(),
                insightId
            };

            setComments(prev => [...prev, comment]);
            setNewComment('');
        } catch (err) {
            console.error('Failed to add comment', err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="mt-6 p-4 bg-slate-50 rounded-2xl animate-in fade-in duration-500">
            <div className="flex items-center gap-2 mb-4">
                <MessageSquare className="w-5 h-5 text-slate-600" />
                <h4 className="font-bold text-slate-900">Team Comments</h4>
            </div>

            {/* Comments List */}
            <div className="space-y-3 mb-4 max-h-[200px] overflow-y-auto">
                {comments.length === 0 && (
                    <div className="text-sm text-slate-400 italic text-center py-4">
                        No comments yet. Start the discussion!
                    </div>
                )}
                {comments.map(comment => (
                    <div key={comment.id} className="p-3 bg-white rounded-xl shadow-sm border border-slate-100">
                        <div className="flex items-start justify-between mb-2">
                            <div>
                                <span className="font-bold text-xs text-slate-900">
                                    {comment.userName}
                                </span>
                                <span className="text-[10px] text-slate-400 ml-2">
                                    {new Date(comment.timestamp).toLocaleDateString()}
                                </span>
                            </div>
                            <button
                                onClick={() => setComments(prev => prev.filter(c => c.id !== comment.id))}
                                className="text-slate-300 hover:text-rose-500 transition-colors"
                            >
                                <Trash2 className="w-3 h-3" />
                            </button>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{comment.text}</p>
                    </div>
                ))}
            </div>

            {/* New Comment Input */}
            <div className="flex gap-2">
                <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && addComment()}
                    placeholder="Add a comment..."
                    className="flex-1 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                    disabled={isLoading}
                />
                <button
                    onClick={addComment}
                    disabled={isLoading || !newComment.trim()}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center transform active:scale-95"
                >
                    <Send className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
};
