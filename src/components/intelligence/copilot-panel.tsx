'use client';

import * as React from 'react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SetupRequiredCard } from '@/components/layout/setup-banner';

interface StructuredCopilotReply {
  answer: string;
  keyInsights: string[];
  supportingNumbers: Array<{ label: string; value: string }>;
  recommendations: string[];
  dateRange: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  structured?: StructuredCopilotReply;
  error?: string;
}

const EXAMPLE_QUESTIONS = [
  'How much profit did I make this month?',
  'Which products are selling fastest?',
  'Which customers have pending payments?',
  'Why are my sales changing?',
  'What should I purchase this week?',
  'How can I improve profitability?',
];

export function CopilotPanel({ geminiConfigured }: { geminiConfigured: boolean }) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [speakReplies, setSpeakReplies] = React.useState(false);
  const recognitionRef = React.useRef<{ stop: () => void } | null>(null);

  async function askQuestion(questionText: string) {
    const q = questionText.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const history = nextMessages
        .slice(-8)
        .map((m) => ({
          role: m.role,
          content: m.role === 'user' ? m.text ?? '' : m.structured?.answer ?? m.error ?? '',
        }));

      const res = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, history }),
      });
      const json = await res.json();

      if (!res.ok || !json.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            error: json.error || 'Failed to get AI response',
          },
        ]);
        return;
      }

      const structured = json.data.response as StructuredCopilotReply;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          structured,
        },
      ]);

      if (speakReplies && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(structured.answer);
        utterance.lang = 'en-IN';
        window.speechSynthesis.speak(utterance);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          error: err instanceof Error ? err.message : 'Network error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function toggleVoiceInput() {
    if (typeof window === 'undefined') return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          error: 'Voice speech-to-text is not supported in this browser. Please type your question.',
        },
      ]);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setInput(transcript);
        void askQuestion(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <div className="space-y-4">
      {!geminiConfigured && (
        <SetupRequiredCard
          kind="gemini"
          title="Google Gemini API Key Not Configured"
          message="AI Business Copilot and Voice Q&A require GEMINI_API_KEY in server environment variables. Deterministic analytics (Health Score, Forecasts, Smart Inventory, Customer Intelligence, Daily Report) remain active below."
        />
      )}

      <Card className="overflow-hidden border-slate-200/90">
        <div className="border-b border-slate-800 bg-[#0B1220] text-white px-5 py-4 flex items-center justify-between bizos-grid-dark">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">AI Business Copilot &amp; Voice Assistant</h2>
              <p className="text-xs text-slate-300">
                Strictly grounded in your business database · Zero fabricated figures
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant={speakReplies ? 'default' : 'outline'}
            onClick={() => setSpeakReplies((v) => !v)}
            className="border-slate-700"
          >
            {speakReplies ? (
              <>
                <Volume2 className="h-3.5 w-3.5" /> Voice On
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" /> Voice Off
              </>
            )}
          </Button>
        </div>

        <CardContent className="p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="py-6 space-y-4">
              <p className="text-sm text-slate-600 text-center">
                Ask any operational or financial question by typing or clicking the microphone:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => askQuestion(q)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 hover:bg-emerald-50 cursor-pointer transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
              {messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-emerald-600 text-white px-4 py-2.5 text-sm">
                      {m.text}
                    </div>
                  </div>
                ) : m.error ? (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
                  >
                    {m.error}
                  </div>
                ) : m.structured ? (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="emerald">BizOS Copilot</Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Calendar className="h-3 w-3" />
                        {m.structured.dateRange}
                      </span>
                    </div>
                    <p className="text-slate-900 font-medium leading-relaxed">
                      {m.structured.answer}
                    </p>

                    {m.structured.supportingNumbers.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {m.structured.supportingNumbers.map((num, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-white border border-slate-200 px-3 py-2"
                          >
                            <p className="text-[11px] text-slate-500">{num.label}</p>
                            <p className="text-sm font-bold text-slate-900 tabular-nums">
                              {num.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {m.structured.keyInsights.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-1">Key Insights</p>
                        <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
                          {m.structured.keyInsights.map((ins, i) => (
                            <li key={i}>{ins}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.structured.recommendations.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-emerald-700 mb-1">
                          Recommendations
                        </p>
                        <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                          {m.structured.recommendations.map((rec, i) => (
                            <li key={i}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : null
              )}
              {loading && (
                <p className="text-xs text-slate-500 animate-pulse">
                  Analyzing verified business data...
                </p>
              )}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(input);
            }}
            className="flex items-center gap-2 pt-2 border-t border-slate-100"
          >
            <Button
              type="button"
              variant={listening ? 'destructive' : 'outline'}
              size="icon"
              onClick={toggleVoiceInput}
              title="Ask with Voice"
              aria-label="Voice input"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? 'Listening...' : 'Ask BizOS Copilot anything about your business...'}
              disabled={loading}
            />
            <Button type="submit" disabled={loading || !input.trim()}>
              <Send className="h-4 w-4" />
              Ask
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
