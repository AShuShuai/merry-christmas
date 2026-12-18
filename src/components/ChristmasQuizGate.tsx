import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Sparkles, Lock, Heart, ChevronRight, Check } from 'lucide-react';
import { chimeAudio } from '../utils/audio';

interface Props {
  onComplete: () => void;
}

const MONTHS_IT = [
  { value: 1, label: 'Gennaio' },
  { value: 2, label: 'Febbraio' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Aprile' },
  { value: 5, label: 'Maggio' },
  { value: 6, label: 'Giugno' },
  { value: 7, label: 'Luglio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Settembre' },
  { value: 10, label: 'Ottobre' },
  { value: 11, label: 'Novembre' },
  { value: 12, label: 'Dicembre' },
];

const WRONG_ANSWER_TEXT = 'Chiaraaaa non me lo aspettavo....';

const FOOD_OPTIONS = [
  { id: 'pomodori', label: 'Pomodori', correct: false },
  { id: 'funghi', label: 'Funghi', correct: true },
  { id: 'scamorza', label: 'Scamorza', correct: false },
  { id: 'aglio', label: 'Aglio', correct: false },
  { id: 'cipolla', label: 'Cipolla cruda', correct: false },
] as const;

const FIRST_MOVE_OPTIONS = [
  { id: 'alex', label: 'Alex', correct: true },
  { id: 'chiara', label: 'Chiara', correct: false },
  { id: 'entrambi', label: 'Entrambi', correct: false },
] as const;

const MISS_YOU_OPTIONS = [
  {
    id: 'si',
    label: 'Sì, gli manco',
    correct: true,
    reply: 'Hmmm... te la do per buona dai, ma in realtà mi manchi tantissimooo 🤍',
  },
  {
    id: 'tantissimo',
    label: 'Sì, gli manco tantissimo',
    correct: true,
    reply: 'Hihi, mi hai scoperto subito! ✨',
  },
  {
    id: 'no',
    label: 'No, non gli manco',
    correct: false,
    reply: '',
  },
  {
    id: 'per_niente',
    label: 'Per niente',
    correct: false,
    reply: '',
  },
] as const;

const DECOR_STARS = [
  { left: '8%', top: '12%', size: 4, delay: '0s', dur: '3.2s' },
  { left: '91%', top: '14%', size: 5, delay: '0.7s', dur: '2.8s' },
  { left: '14%', top: '84%', size: 3.5, delay: '1.3s', dur: '3.6s' },
  { left: '87%', top: '82%', size: 4.5, delay: '0.4s', dur: '3.1s' },
  { left: '24%', top: '20%', size: 3, delay: '1.8s', dur: '4.0s' },
  { left: '78%', top: '26%', size: 3, delay: '0.9s', dur: '3.4s' },
];

export const ChristmasQuizGate = React.memo<Props>(({ onComplete }) => {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [selectedMonth, setSelectedMonth] = useState<number>(1);

  const [errorMessage, setErrorMessage] = useState<string>('');
  const [wrongOptionId, setWrongOptionId] = useState<string | null>(null);
  const [correctOptionId, setCorrectOptionId] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [finalReply, setFinalReply] = useState<string | null>(null);
  const [isAdvancing, setIsAdvancing] = useState<boolean>(false);

  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const triggerWrong = useCallback((optId?: string) => {
    chimeAudio.unlock();
    chimeAudio.playChime(293.66, 0.08);
    setCorrectOptionId(null);
    setSuccessNote('');
    setWrongOptionId(optId ?? null);
    setErrorMessage(WRONG_ANSWER_TEXT);
    setIsShaking(false);
    window.requestAnimationFrame(() => setIsShaking(true));
    window.setTimeout(() => setIsShaking(false), 520);
  }, []);

  const advanceToStep = useCallback((nextStep: 1 | 2 | 3, note: string, optId?: string) => {
    chimeAudio.unlock();
    chimeAudio.playChime(880, 0.1);
    setErrorMessage('');
    setWrongOptionId(null);
    setCorrectOptionId(optId ?? 'date');
    setSuccessNote(note);
    setIsAdvancing(true);

    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
    }
    advanceTimerRef.current = window.setTimeout(() => {
      setStep(nextStep);
      setCorrectOptionId(null);
      setSuccessNote('');
      setIsAdvancing(false);
    }, 950);
  }, []);

  const handleSubmitDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdvancing) return;
    if (selectedDay === 4 && selectedMonth === 10) {
      advanceToStep(1, '4 Ottobre 2026 — il nostro giorno speciale 🤍', 'date');
    } else {
      triggerWrong('date');
    }
  };

  const handleSelectFood = (option: (typeof FOOD_OPTIONS)[number]) => {
    if (isAdvancing) return;
    if (option.correct) {
      advanceToStep(2, 'Esatto! Proprio i funghi ✨', option.id);
    } else {
      triggerWrong(option.id);
    }
  };

  const handleSelectFirstMove = (option: (typeof FIRST_MOVE_OPTIONS)[number]) => {
    if (isAdvancing) return;
    if (option.correct) {
      advanceToStep(3, 'Giusto! Il primo passo l’ha fatto Alex 😌✨', option.id);
    } else {
      triggerWrong(option.id);
    }
  };

  const handleSelectMissYou = (option: (typeof MISS_YOU_OPTIONS)[number]) => {
    if (finalReply) return;
    if (option.correct) {
      chimeAudio.unlock();
      chimeAudio.playUnboxFanfare();
      setErrorMessage('');
      setWrongOptionId(null);
      setCorrectOptionId(option.id);
      setFinalReply(option.reply);
    } else {
      triggerWrong(option.id);
    }
  };

  const handleProceedToVideo = () => {
    chimeAudio.unlock();
    chimeAudio.playChime(1046.5, 0.11);
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-[68] flex items-center justify-center px-4 py-6 bg-[#02050d]/55 backdrop-blur-[3px] animate-fade-in">
      {/* Ambient champagne radial halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.12) 0%, rgba(15, 23, 42, 0.25) 42%, rgba(2, 5, 13, 0.72) 100%)',
        }}
      />

      {/* Twinkling decorative ambient stars */}
      {DECOR_STARS.map((st, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="animate-christmas-star pointer-events-none absolute rounded-full bg-amber-200 shadow-[0_0_12px_rgba(253,224,138,0.9)]"
          style={{
            left: st.left,
            top: st.top,
            width: st.size,
            height: st.size,
            animationDelay: st.delay,
            animationDuration: st.dur,
          }}
        />
      ))}

      {/* Luxury Starry-Night Velvet & Gold Quiz Card */}
      <div
        className={`relative w-full max-w-[520px] rounded-3xl border border-amber-200/30 bg-[#070d1e]/88 p-6 sm:p-9 text-center shadow-[0_24px_90px_rgba(0,0,0,0.8),0_0_50px_rgba(251,191,36,0.12)] backdrop-blur-2xl transition-transform duration-300 ${
          isShaking ? 'animate-quiz-shake' : ''
        }`}
      >
        {/* Subtle inner gold-foil hairline frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-200/12"
        />

        {/* Top Emblem & Step Indicator */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="mb-3 flex items-center gap-2 text-amber-200/80">
            <span className="h-[1px] w-8 bg-gradient-to-r from-transparent to-amber-200/60" />
            <Sparkles size={15} className="text-amber-300" />
            <span
              className="text-[11px] uppercase tracking-[0.32em]"
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            >
              Per Chiara · Natale 2026
            </span>
            <Sparkles size={15} className="text-amber-300" />
            <span className="h-[1px] w-8 bg-gradient-to-l from-transparent to-amber-200/60" />
          </div>

          {/* 4-Step Golden Progress Pills */}
          <div className="mb-6 flex items-center gap-2">
            {[0, 1, 2, 3].map((idx) => {
              const isCompleted = idx < step || (idx === 3 && Boolean(finalReply));
              const isCurrent = idx === step && !finalReply;
              return (
                <div
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    isCompleted
                      ? 'w-8 bg-amber-300 shadow-[0_0_10px_rgba(253,224,71,0.75)]'
                      : isCurrent
                        ? 'w-10 bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                        : 'w-5 bg-white/15'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Question Content Area */}
        <div key={`${step}-${finalReply ? 'done' : 'ask'}`} className="relative z-10 animate-scale-up">
          {/* ============================================================== */}
          {/* DOMANDA 1: La nostra data (Giorno + Mese + Anno fisso 2026)     */}
          {/* ============================================================== */}
          {step === 0 && (
            <form onSubmit={handleSubmitDate} className="space-y-6">
              <div>
                <p className="mb-1.5 text-[11px] uppercase tracking-[0.26em] text-amber-200/60">
                  Domanda 1 di 4
                </p>
                <h1
                  className="text-2xl sm:text-[28px] italic font-semibold leading-snug text-amber-50"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    textShadow: '0 0 24px rgba(251, 191, 36, 0.25)',
                  }}
                >
                  In che giorno ci siamo messi insieme?
                </h1>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-left">
                {/* Giorno */}
                <label className="flex flex-col gap-1.5">
                  <span className="pl-1 text-[10px] uppercase tracking-[0.22em] text-amber-200/65">
                    Giorno
                  </span>
                  <select
                    value={selectedDay}
                    onChange={(e) => {
                      setSelectedDay(Number(e.target.value));
                      setErrorMessage('');
                    }}
                    className="w-full cursor-pointer rounded-xl border border-amber-200/25 bg-white/[0.06] px-3 py-3 text-center text-sm font-semibold text-amber-50 outline-none transition-all hover:border-amber-200/50 focus:border-amber-300 focus:bg-white/[0.1]"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d} className="bg-[#0b1328] text-amber-50">
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Mese */}
                <label className="flex flex-col gap-1.5">
                  <span className="pl-1 text-[10px] uppercase tracking-[0.22em] text-amber-200/65">
                    Mese
                  </span>
                  <select
                    value={selectedMonth}
                    onChange={(e) => {
                      setSelectedMonth(Number(e.target.value));
                      setErrorMessage('');
                    }}
                    className="w-full cursor-pointer rounded-xl border border-amber-200/25 bg-white/[0.06] px-2.5 py-3 text-center text-sm font-semibold text-amber-50 outline-none transition-all hover:border-amber-200/50 focus:border-amber-300 focus:bg-white/[0.1]"
                  >
                    {MONTHS_IT.map((m) => (
                      <option key={m.value} value={m.value} className="bg-[#0b1328] text-amber-50">
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Anno fisso 2026 */}
                <div className="flex flex-col gap-1.5">
                  <span className="pl-1 text-[10px] uppercase tracking-[0.22em] text-amber-200/65">
                    Anno
                  </span>
                  <div className="flex h-[46px] items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-300/[0.09] px-3 text-sm font-bold tracking-wider text-amber-200">
                    <span>2026</span>
                    <Lock size={12} className="text-amber-300/80" />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isAdvancing}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-full border border-amber-200/55 bg-gradient-to-r from-amber-400/20 via-amber-300/30 to-amber-400/20 px-7 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-amber-50 shadow-[0_0_28px_rgba(251,191,36,0.2)] transition-all duration-300 hover:border-amber-200/90 hover:from-amber-400/30 hover:via-amber-300/40 hover:to-amber-400/30 hover:shadow-[0_0_36px_rgba(251,191,36,0.35)] active:scale-[0.98] disabled:opacity-60"
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
              >
                <span>Conferma la data</span>
                <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>
          )}

          {/* ============================================================== */}
          {/* DOMANDA 2: Cibo più odiato da Alex                              */}
          {/* ============================================================== */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <p className="mb-1.5 text-[11px] uppercase tracking-[0.26em] text-amber-200/60">
                  Domanda 2 di 4
                </p>
                <h1
                  className="text-2xl sm:text-[28px] italic font-semibold leading-snug text-amber-50"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    textShadow: '0 0 24px rgba(251, 191, 36, 0.25)',
                  }}
                >
                  Qual è il cibo che Alex odia di più?
                </h1>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-left">
                {FOOD_OPTIONS.map((opt, idx) => {
                  const isCorrect = correctOptionId === opt.id;
                  const isWrong = wrongOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isAdvancing}
                      onClick={() => handleSelectFood(opt)}
                      className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium transition-all duration-250 ${
                        isCorrect
                          ? 'border-emerald-300/80 bg-emerald-400/20 text-emerald-50 shadow-[0_0_24px_rgba(52,211,153,0.3)]'
                          : isWrong
                            ? 'border-rose-400/70 bg-rose-500/15 text-rose-100'
                            : 'border-white/15 bg-white/[0.04] text-amber-50/90 hover:border-amber-200/60 hover:bg-amber-200/[0.1] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold ${
                            isCorrect
                              ? 'border-emerald-300 bg-emerald-400/30 text-emerald-100'
                              : 'border-amber-200/30 bg-amber-200/10 text-amber-200/85'
                          }`}
                        >
                          {isCorrect ? <Check size={13} /> : String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt.label}</span>
                      </span>
                      <ChevronRight
                        size={15}
                        className="text-amber-200/40 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200/85"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* DOMANDA 3: Chi ha fatto il primo passo?                         */}
          {/* ============================================================== */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="mb-1.5 text-[11px] uppercase tracking-[0.26em] text-amber-200/60">
                  Domanda 3 di 4
                </p>
                <h1
                  className="text-2xl sm:text-[28px] italic font-semibold leading-snug text-amber-50"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    textShadow: '0 0 24px rgba(251, 191, 36, 0.25)',
                  }}
                >
                  Chi ha fatto il primo passo?
                </h1>
              </div>

              <div className="grid grid-cols-1 gap-3 text-left">
                {FIRST_MOVE_OPTIONS.map((opt, idx) => {
                  const isCorrect = correctOptionId === opt.id;
                  const isWrong = wrongOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isAdvancing}
                      onClick={() => handleSelectFirstMove(opt)}
                      className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-sm font-medium transition-all duration-250 ${
                        isCorrect
                          ? 'border-emerald-300/80 bg-emerald-400/20 text-emerald-50 shadow-[0_0_24px_rgba(52,211,153,0.3)]'
                          : isWrong
                            ? 'border-rose-400/70 bg-rose-500/15 text-rose-100'
                            : 'border-white/15 bg-white/[0.04] text-amber-50/90 hover:border-amber-200/60 hover:bg-amber-200/[0.1] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold ${
                            isCorrect
                              ? 'border-emerald-300 bg-emerald-400/30 text-emerald-100'
                              : 'border-amber-200/30 bg-amber-200/10 text-amber-200/85'
                          }`}
                        >
                          {isCorrect ? <Check size={13} /> : String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt.label}</span>
                      </span>
                      <ChevronRight
                        size={15}
                        className="text-amber-200/40 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200/85"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* DOMANDA 4: Alex sente la tua mancanza? (+ risposta romantica!)  */}
          {/* ============================================================== */}
          {step === 3 && !finalReply && (
            <div className="space-y-5">
              <div>
                <p className="mb-1.5 text-[11px] uppercase tracking-[0.26em] text-amber-200/60">
                  Ultima domanda · 4 di 4
                </p>
                <h1
                  className="text-2xl sm:text-[27px] italic font-semibold leading-snug text-amber-50"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    textShadow: '0 0 24px rgba(251, 191, 36, 0.25)',
                  }}
                >
                  Indovina un po&apos;: in questo momento Alex sente la tua mancanza?
                </h1>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-left">
                {MISS_YOU_OPTIONS.map((opt, idx) => {
                  const isWrong = wrongOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectMissYou(opt)}
                      className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium transition-all duration-250 ${
                        isWrong
                          ? 'border-rose-400/70 bg-rose-500/15 text-rose-100'
                          : 'border-white/15 bg-white/[0.04] text-amber-50/90 hover:border-amber-200/60 hover:bg-amber-200/[0.1] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-200/30 bg-amber-200/10 text-[11px] font-semibold text-amber-200/85">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt.label}</span>
                      </span>
                      <ChevronRight
                        size={15}
                        className="text-amber-200/40 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-200/85"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* RISPOSTA FINALE SBLOCCATA -> PASSA AL VIDEO                     */}
          {/* ============================================================== */}
          {step === 3 && finalReply && (
            <div className="space-y-6 py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-200/45 bg-amber-300/15 text-amber-200 shadow-[0_0_32px_rgba(251,191,36,0.35)]">
                <Heart size={26} className="fill-amber-300/80 text-amber-200" />
              </div>

              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.28em] text-amber-200/70">
                  Tutte le risposte corrette!
                </p>
                <p
                  className="text-xl sm:text-2xl italic font-semibold leading-relaxed text-amber-50"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    textShadow: '0 0 22px rgba(251, 191, 36, 0.35)',
                  }}
                >
                  “{finalReply}”
                </p>
              </div>

              <div
                className="mx-auto h-[1px] w-36"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.75), transparent)',
                }}
              />

              <button
                type="button"
                onClick={handleProceedToVideo}
                className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-amber-200/70 bg-gradient-to-r from-amber-400/25 via-amber-300/40 to-amber-400/25 px-7 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-white shadow-[0_0_36px_rgba(251,191,36,0.32)] transition-all duration-300 hover:scale-[1.01] hover:border-amber-100 hover:shadow-[0_0_46px_rgba(251,191,36,0.5)] active:scale-[0.98]"
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
              >
                <Sparkles size={15} className="text-amber-200" />
                <span>Guarda il tuo video</span>
                <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          )}

          {/* Feedback Area (Wrong playful message OR brief golden success confirmation) */}
          {!finalReply && (errorMessage || successNote) && (
            <div className="mt-5 min-h-[28px]">
              {errorMessage && (
                <p
                  className="animate-fade-in text-sm sm:text-[15px] italic font-medium text-rose-200"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {errorMessage}
                </p>
              )}
              {successNote && (
                <p
                  className="animate-fade-in text-sm sm:text-[15px] italic font-medium text-amber-200"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {successNote}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

ChristmasQuizGate.displayName = 'ChristmasQuizGate';
