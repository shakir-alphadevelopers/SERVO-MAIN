import React, { useEffect } from 'react';
import { Mic, MicOff } from 'lucide-react';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';

interface VoiceSearchProps {
    onTranscript: (text: string) => void;
    language?: 'en-US' | 'lv-LV';
    placeholder?: string;
}

export const VoiceSearch: React.FC<VoiceSearchProps> = ({
    onTranscript,
    language = 'en-US',
    placeholder = 'Click to speak...'
}) => {
    const {
        transcript,
        listening,
        resetTranscript,
        browserSupportsSpeechRecognition
    } = useSpeechRecognition();

    useEffect(() => {
        if (transcript) {
            onTranscript(transcript);
        }
    }, [transcript, onTranscript]);

    const startListening = () => {
        resetTranscript();
        SpeechRecognition.startListening({
            continuous: false,
            language
        });
    };

    const stopListening = () => {
        SpeechRecognition.stopListening();
    };

    if (!browserSupportsSpeechRecognition) {
        return (
            <div className="text-sm text-slate-500 italic">
                Voice search not supported in this browser
            </div>
        );
    }

    return (
        <div className="relative">
            <button
                onClick={listening ? stopListening : startListening}
                className={`
          liquid-glass-button
          flex items-center gap-2
          ${listening ? 'animate-pulse bg-red-500/20' : ''}
        `}
                title={listening ? 'Stop listening' : 'Start voice search'}
            >
                {listening ? (
                    <>
                        <MicOff className="w-4 h-4 text-red-600" />
                        <span className="font-bold text-red-600">Listening...</span>
                    </>
                ) : (
                    <>
                        <Mic className="w-4 h-4" />
                        <span className="font-bold">Voice Search</span>
                    </>
                )}
            </button>

            {transcript && (
                <div className="absolute top-full mt-2 left-0 right-0 liquid-glass p-3 rounded-xl">
                    <p className="text-sm text-slate-700">
                        <span className="font-bold">You said:</span> "{transcript}"
                    </p>
                </div>
            )}
        </div>
    );
};

// Voice Commands Hook
interface VoiceCommand {
    command: string | RegExp;
    callback: (...args: any[]) => void;
    description?: string;
}

export const useVoiceCommands = (commands: VoiceCommand[]) => {
    const { transcript, resetTranscript } = useSpeechRecognition({
        commands: commands.map(cmd => ({
            command: cmd.command,
            callback: (...args: any[]) => {
                cmd.callback(...args);
                resetTranscript();
            }
        }))
    });

    return { transcript };
};

// Example usage component
export const VoiceCommandsExample = () => {
    const commands: VoiceCommand[] = [
        {
            command: 'show * insights',
            callback: (type: string) => {
                console.log(`Showing ${type} insights`);
            },
            description: 'Filter insights by type (drivers, risks, opportunities)'
        },
        {
            command: 'analyze *',
            callback: (metric: string) => {
                console.log(`Analyzing ${metric}`);
            },
            description: 'Focus on specific metric'
        },
        {
            command: 'export report',
            callback: () => {
                console.log('Exporting report...');
            },
            description: 'Export current report'
        },
        {
            command: 'go to raw data',
            callback: () => {
                console.log('Navigating to raw data...');
            },
            description: 'Navigate to raw data tab'
        }
    ];

    useVoiceCommands(commands);

    return null;
};
