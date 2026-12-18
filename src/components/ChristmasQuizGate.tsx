import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Sparkles, Lock, Heart, ChevronRight, ChevronDown, Check } from 'lucide-react';
import { chimeAudio } from '../utils/audio';

interface Props {
  onComplete: () => void;
  onStepChange?: (step: number) => void;
  videoBufferPct?: number;
  videoReady?: boolean;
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
  { left: '7%', top: '12%', size: 4, delay: '0s', dur: '3.2s' },
  { left: '91%', top: '14%', size: 5, delay: '0.7s', dur: '2.8s' },
  { left: '14%', top: '84%', size: 3.5, delay: '1.3s', dur: '3.6s' },
  { left: '87%', top: '82%', size: 4.5, delay: '0.4s', dur: '3.1s' },
  { left: '24%', top: '20%', size: 3, delay: '1.8s', dur: '4.0s' },
  { left: '78%', top: '26%', size: 3, delay: '0.9s', dur: '3.4s' },
  { left: '19%', top: '52%', size: 3.5, delay: '1.1s', dur: '3.7s' },
  { left: '82%', top: '54%', size: 4, delay: '0.3s', dur: '2.9s' },
  { left: '48%', top: '8%', size: 3, delay: '1.5s', dur: '3.5s' },
  { left: '54%', top: '91%', size: 3.5, delay: '0.6s', dur: '3.3s' },
];

const CELEBRATION_SPARKS = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const dist = 76 + (idx % 3) * 34;
  return {
    sx: `${Math.round(Math.cos(angle) * dist)}px`,
    sy: `${Math.round(Math.sin(angle) * dist)}px`,
    size: idx % 3 === 0 ? 6 : 4,
    delay: `${(idx % 4) * 35}ms`,
  };
});

export const ChristmasQuizGate = React.memo<Props>(({
  onComplete,
  onStepChange,
  videoBufferPct = 0,
  videoReady = false,
}) => {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [openPicker, setOpenPicker] = useState<'day' | 'month' | null>(null);
  const pickerContainerRef = useRef<HTMLDivElement | null>(null);

  const [errorMessage, setErrorMessage] = useState<string>('');
  const [wrongOptionId, setWrongOptionId] = useState<string | null>(null);
  const [correctOptionId, setCorrectOptionId] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [finalReply, setFinalReply] = useState<string | null>(null);
  const [isAdvancing, setIsAdvancing] = useState<boolean>(false);
  const [burstSeq, setBurstSeq] = useState<number>(0);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);

  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onStepChange?.(finalReply ? 4 : step);
  }, [step, finalReply, onStepChange]);

  useEffect(() => {
    if (!openPicker) return;
    const handleOutside = (e: PointerEvent) => {
      if (pickerContainerRef.current && !pickerContainerRef.current.contains(e.target as Node)) {
        setOpenPicker(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPicker(null);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openPicker]);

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
    setBurstSeq((s) => s + 1);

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
    setOpenPicker(null);
    if (selectedDay === 4 && selectedMonth === 10) {
      advanceToStep(1, '4 Ottobre 2026 — il nostro giorno speciale 🤍', 'date');
    } else {
      triggerWrong('date');
    }
  };

  const selectedMonthLabel = MONTHS_IT.find((m) => m.value === selectedMonth)?.label ?? 'Gennaio';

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
      setBurstSeq((s) => s + 1);
    } else {
      triggerWrong(option.id);
    }
  };

  const handleProceedToVideo = () => {
    if (isLeaving) return;
    setIsLeaving(true);
    chimeAudio.unlock();
    chimeAudio.playChime(1046.5, 0.11);
    window.setTimeout(() => {
      onComplete();
    }, 340);
  };

  return (
    <div
      className={`fixed inset-0 z-[68] flex items-center justify-center px-4 py-6 bg-[#02050d] transition-all duration-300 ${
        isLeaving ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 animate-fade-in'
      }`}
    >
      {/* Ambient pulsing champagne radial halo */}
      <div
        aria-hidden="true"
        className="animate-quiz-aura pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.14) 0%, rgba(12, 20, 42, 0.42) 45%, rgba(2, 5, 13, 0.98) 100%)',
        }}
      />

      {/* Twinkling decorative ambient stars */}
      {DECOR_STARS.map((st, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="animate-christmas-star pointer-events-none absolute rounded-full bg-amber-200 shadow-[0_0_10px_rgba(253,224,138,0.85)]"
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

      {/* Luxury Starry-Night Velvet & Gold Quiz Card (lightweight solid-tinted surface -> locked 60fps!) */}
      <div className={isShaking ? 'animate-quiz-shake w-full max-w-[520px]' : 'animate-quiz-float w-full max-w-[520px]'}>
        <div className="animate-golden-breath relative w-full rounded-3xl border border-amber-200/30 bg-[#070e20]/95 p-6 sm:p-9 text-center transition-all duration-300">
          {/* Golden Celebration Sparkle Burst on Every Correct Answer! */}
          {burstSeq > 0 && (
            <div
              key={burstSeq}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-30"
            >
              {CELEBRATION_SPARKS.map((sp, i) => (
                <span
                  key={i}
                  className="animate-quiz-spark-pop absolute rounded-full bg-amber-200 shadow-[0_0_14px_rgba(253,224,71,0.95)]"
                  style={
                    {
                      width: sp.size,
                      height: sp.size,
                      marginLeft: -sp.size / 2,
                      marginTop: -sp.size / 2,
                      animationDelay: sp.delay,
                      '--sx': sp.sx,
                      '--sy': sp.sy,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {/* Subtle inner gold-foil hairline frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-200/12"
          />

          {/* Top Emblem & Step Indicator */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="mb-3 flex items-center gap-2 text-amber-200/80">
              <span className="h-[1px] w-8 bg-gradient-to-r from-transparent to-amber-200/60" />
              <Sparkles size={15} className="animate-spin-slow text-amber-300" />
              <span
                className="text-[11px] uppercase tracking-[0.32em]"
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
              >
                Per Chiara · Natale 2026
              </span>
              <Sparkles size={15} className="animate-spin-slow text-amber-300" />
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
                          ? 'w-10 animate-pulse bg-gradient-to-r from-amber-200 via-amber-300 to-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                          : 'w-5 bg-white/15'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Question Content Area */}
          <div key={`${step}-${finalReply ? 'done' : 'ask'}`} className="relative z-10 animate-quiz-step-in">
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

              <div ref={pickerContainerRef} className="space-y-3 text-left">
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {/* Custom Luxury Giorno Picker */}
                  <div className="flex flex-col gap-1.5">
                    <span className="pl-1 text-[10px] uppercase tracking-[0.22em] text-amber-200/65">
                      Giorno
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenPicker((prev) => (prev === 'day' ? null : 'day'))}
                      className={`flex h-[46px] w-full items-center justify-between rounded-xl border px-3.5 text-sm font-semibold text-amber-50 transition-all ${
                        openPicker === 'day'
                          ? 'border-amber-300 bg-amber-300/15 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                          : 'border-amber-200/25 bg-white/[0.06] hover:border-amber-200/55 hover:bg-white/[0.1]'
                      }`}
                    >
                      <span className="mx-auto pl-2">{selectedDay}</span>
                      <ChevronDown
                        size={15}
                        className={`shrink-0 text-amber-200/75 transition-transform duration-200 ${
                          openPicker === 'day' ? 'rotate-180 text-amber-200' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Custom Luxury Mese Picker */}
                  <div className="flex flex-col gap-1.5">
                    <span className="pl-1 text-[10px] uppercase tracking-[0.22em] text-amber-200/65">
                      Mese
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenPicker((prev) => (prev === 'month' ? null : 'month'))}
                      className={`flex h-[46px] w-full items-center justify-between rounded-xl border px-3 text-sm font-semibold text-amber-50 transition-all ${
                        openPicker === 'month'
                          ? 'border-amber-300 bg-amber-300/15 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                          : 'border-amber-200/25 bg-white/[0.06] hover:border-amber-200/55 hover:bg-white/[0.1]'
                      }`}
                    >
                      <span className="mx-auto truncate pl-1">{selectedMonthLabel}</span>
                      <ChevronDown
                        size={15}
                        className={`shrink-0 text-amber-200/75 transition-transform duration-200 ${
                          openPicker === 'month' ? 'rotate-180 text-amber-200' : ''
                        }`}
                      />
                    </button>
                  </div>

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

                {/* Inline Expanding Luxury Mini-Calendar Day Grid (1..31, ZERO overlap!) */}
                {openPicker === 'day' && (
                  <div className="animate-quiz-picker-expand rounded-2xl border border-amber-200/30 bg-[#081024] p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.65),0_0_24px_rgba(251,191,36,0.12)]">
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span
                        className="text-[10px] uppercase tracking-[0.26em] text-amber-200/75"
                        style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                      >
                        Scegli il giorno
                      </span>
                      <span className="text-[11px] font-medium text-amber-300/90">
                        {selectedDay} {selectedMonthLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d, i) => {
                        const active = d === selectedDay;
                        return (
                          <button
                            key={d}
                            type="button"
                            style={{ animationDelay: `${i * 11}ms` }}
                            onClick={() => {
                              setSelectedDay(d);
                              setErrorMessage('');
                              setOpenPicker(null);
                            }}
                            className={`animate-quiz-option flex h-9 items-center justify-center rounded-xl border text-xs font-semibold transition-all duration-150 hover:scale-105 active:scale-95 ${
                              active
                                ? 'border-amber-300 bg-gradient-to-b from-amber-300/35 to-amber-400/20 text-white shadow-[0_0_14px_rgba(251,191,36,0.4)]'
                                : 'border-white/5 bg-white/[0.04] text-amber-50/85 hover:border-amber-200/50 hover:bg-amber-200/15 hover:text-white'
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Inline Expanding Luxury 3x4 Italian Months Grid (ZERO overlap!) */}
                {openPicker === 'month' && (
                  <div className="animate-quiz-picker-expand rounded-2xl border border-amber-200/30 bg-[#081024] p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.65),0_0_24px_rgba(251,191,36,0.12)]">
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span
                        className="text-[10px] uppercase tracking-[0.26em] text-amber-200/75"
                        style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                      >
                        Scegli il mese
                      </span>
                      <span className="text-[11px] font-medium text-amber-300/90">2026</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MONTHS_IT.map((m, i) => {
                        const active = m.value === selectedMonth;
                        return (
                          <button
                            key={m.value}
                            type="button"
                            style={{ animationDelay: `${i * 22}ms` }}
                            onClick={() => {
                              setSelectedMonth(m.value);
                              setErrorMessage('');
                              setOpenPicker(null);
                            }}
                            className={`animate-quiz-option flex h-10 items-center justify-center rounded-xl border px-2 text-xs font-semibold transition-all duration-150 hover:scale-[1.03] active:scale-95 ${
                              active
                                ? 'border-amber-300 bg-gradient-to-b from-amber-300/35 to-amber-400/20 text-white shadow-[0_0_14px_rgba(251,191,36,0.4)]'
                                : 'border-white/5 bg-white/[0.04] text-amber-50/85 hover:border-amber-200/50 hover:bg-amber-200/15 hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isAdvancing}
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-full border border-amber-200/55 bg-gradient-to-r from-amber-400/20 via-amber-300/30 to-amber-400/20 px-7 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-amber-50 shadow-[0_0_28px_rgba(251,191,36,0.2)] transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-200/90 hover:from-amber-400/30 hover:via-amber-300/40 hover:to-amber-400/30 hover:shadow-[0_0_38px_rgba(251,191,36,0.38)] active:scale-[0.98] disabled:opacity-60"
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
              >
                <span
                  aria-hidden="true"
                  className="animate-quiz-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-100/35 to-transparent"
                />
                <span className="relative z-10">Conferma la data</span>
                <ChevronRight size={16} className="relative z-10 transition-transform duration-300 group-hover:translate-x-1" />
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
                      style={{ animationDelay: `${65 + idx * 55}ms` }}
                      onClick={() => handleSelectFood(opt)}
                      className={`animate-quiz-option group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium transition-all duration-250 hover:-translate-y-0.5 active:scale-[0.98] ${
                        isCorrect
                          ? 'border-emerald-300/80 bg-emerald-400/20 text-emerald-50 shadow-[0_0_24px_rgba(52,211,153,0.35)] scale-[1.01]'
                          : isWrong
                            ? 'border-rose-400/70 bg-rose-500/15 text-rose-100'
                            : 'border-white/15 bg-white/[0.04] text-amber-50/90 hover:border-amber-200/60 hover:bg-amber-200/[0.1] hover:text-white hover:shadow-[0_6px_24px_rgba(251,191,36,0.14)]'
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
                      style={{ animationDelay: `${65 + idx * 65}ms` }}
                      onClick={() => handleSelectFirstMove(opt)}
                      className={`animate-quiz-option group flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-sm font-medium transition-all duration-250 hover:-translate-y-0.5 active:scale-[0.98] ${
                        isCorrect
                          ? 'border-emerald-300/80 bg-emerald-400/20 text-emerald-50 shadow-[0_0_24px_rgba(52,211,153,0.35)] scale-[1.01]'
                          : isWrong
                            ? 'border-rose-400/70 bg-rose-500/15 text-rose-100'
                            : 'border-white/15 bg-white/[0.04] text-amber-50/90 hover:border-amber-200/60 hover:bg-amber-200/[0.1] hover:text-white hover:shadow-[0_6px_24px_rgba(251,191,36,0.14)]'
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
                      style={{ animationDelay: `${65 + idx * 60}ms` }}
                      onClick={() => handleSelectMissYou(opt)}
                      className={`animate-quiz-option group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium transition-all duration-250 hover:-translate-y-0.5 active:scale-[0.98] ${
                        isWrong
                          ? 'border-rose-400/70 bg-rose-500/15 text-rose-100'
                          : 'border-white/15 bg-white/[0.04] text-amber-50/90 hover:border-amber-200/60 hover:bg-amber-200/[0.1] hover:text-white hover:shadow-[0_6px_24px_rgba(251,191,36,0.14)]'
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
              <div className="animate-heart-glow mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-200/55 bg-amber-300/15 text-amber-200">
                <Heart size={26} className="fill-amber-300/85 text-amber-200" />
              </div>

              <div className="space-y-2">
                <p className="animate-quiz-option text-[11px] uppercase tracking-[0.28em] text-amber-200/70">
                  Tutte le risposte corrette!
                </p>
                <p
                  className="animate-quiz-step-in text-xl sm:text-2xl italic font-semibold leading-relaxed text-amber-50"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    textShadow: '0 0 22px rgba(251, 191, 36, 0.35)',
                    animationDelay: '0.12s',
                  }}
                >
                  “{finalReply}”
                </p>
              </div>

              <div
                className="mx-auto h-[1px] w-36 opacity-0"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.8), transparent)',
                  animation: 'cinemaFlareExpand 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.2s forwards',
                }}
              />

              <button
                type="button"
                onClick={handleProceedToVideo}
                style={{ fontFamily: '"Cinzel", Georgia, serif', animationDelay: '0.28s' }}
                className="animate-quiz-option group relative inline-flex w-full items-center justify-center gap-2.5 overflow-hidden rounded-full border border-amber-200/70 bg-gradient-to-r from-amber-400/25 via-amber-300/40 to-amber-400/25 px-7 py-3.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-white shadow-[0_0_36px_rgba(251,191,36,0.32)] transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.01] hover:border-amber-100 hover:shadow-[0_0_48px_rgba(251,191,36,0.52)] active:scale-[0.98]"
              >
                <span
                  aria-hidden="true"
                  className="animate-quiz-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />
                <Sparkles size={15} className="relative z-10 text-amber-200" />
                <span className="relative z-10">Guarda il tuo video</span>
                <ChevronRight size={16} className="relative z-10 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
            </div>
          )}

          {/* Feedback Area (Wrong playful message OR brief golden success confirmation) */}
          {!finalReply && (errorMessage || successNote) && (
            <div className="mt-5 min-h-[28px]">
              {errorMessage && (
                <p
                  className="animate-quiz-option text-sm sm:text-[15px] italic font-medium text-rose-200"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {errorMessage}
                </p>
              )}
              {successNote && (
                <p
                  className="animate-quiz-option text-sm sm:text-[15px] italic font-medium text-amber-200"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {successNote}
                </p>
              )}
            </div>
          )}

          {/* Discreet Staged Video Preload Progress Indicator (preloads incrementally per quiz question!) */}
          <div className="mt-6 flex flex-col items-center gap-1.5 border-t border-white/[0.07] pt-4">
            <div className="flex w-full items-center justify-between text-[10px] tracking-[0.18em] uppercase text-amber-200/60">
              <span>{videoReady ? 'Sorpresa pronta ✨' : 'Caricamento sorpresa in corso…'}</span>
              <span className="font-mono text-amber-200/80">{Math.round(videoBufferPct)}%</span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300/70 via-amber-200 to-emerald-300/90 transition-all duration-500"
                style={{ width: `${Math.max(4, Math.min(100, videoBufferPct))}%` }}
              />
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
});

ChristmasQuizGate.displayName = 'ChristmasQuizGate';
