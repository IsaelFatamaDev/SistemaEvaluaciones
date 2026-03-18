import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
     AlertCircle,
     ArrowLeft,
     CheckCircle2,
     ListChecks,
     SendHorizontal,
     ShieldCheck,
     Sparkles,
     Timer,
} from 'lucide-react';

import { supabase } from '../config/supabase';

const FALLBACK_QUESTIONS = [
     {
          id: 'q1',
          type: 'single',
          text: '¿Cuál es la principal ventaja de Docker frente a una VM tradicional?',
          points: 2,
          options: [
               { id: 'a', text: 'Docker arranca más rápido y consume menos recursos', is_correct: true },
               { id: 'b', text: 'Docker instala un SO completo por contenedor', is_correct: false },
               { id: 'c', text: 'Docker reemplaza por completo a Kubernetes', is_correct: false },
          ],
     },
     {
          id: 'q2',
          type: 'single',
          text: '¿Qué comando lista contenedores en ejecución?',
          points: 2,
          options: [
               { id: 'a', text: 'docker images', is_correct: false },
               { id: 'b', text: 'docker ps', is_correct: true },
               { id: 'c', text: 'docker build', is_correct: false },
          ],
     },
     {
          id: 'q3',
          type: 'multiple',
          text: 'Selecciona características de un contenedor Docker:',
          points: 2,
          options: [
               { id: 'a', text: 'Ligero', is_correct: true },
               { id: 'b', text: 'Aislado', is_correct: true },
               { id: 'c', text: 'Portable', is_correct: true },
               { id: 'd', text: 'Necesita Guest OS completo', is_correct: false },
          ],
     },
     {
          id: 'q4',
          type: 'text',
          text: 'Completa: El archivo para definir cómo construir una imagen se llama ____.',
          points: 2,
          accepted_answers: ['dockerfile', 'docker file'],
     },
     {
          id: 'q5',
          type: 'single',
          text: '¿Cuál es el propósito principal de Docker Hub?',
          points: 2,
          options: [
               { id: 'a', text: 'Repositorio de imágenes', is_correct: true },
               { id: 'b', text: 'Servidor de logs', is_correct: false },
               { id: 'c', text: 'Firewall de contenedores', is_correct: false },
          ],
     },
     {
          id: 'q6',
          type: 'multiple',
          text: '¿Qué comandos pertenecen al ciclo de vida básico?',
          points: 2,
          options: [
               { id: 'a', text: 'docker run', is_correct: true },
               { id: 'b', text: 'docker stop', is_correct: true },
               { id: 'c', text: 'docker rm', is_correct: true },
               { id: 'd', text: 'docker ping', is_correct: false },
          ],
     },
     {
          id: 'q7',
          type: 'text',
          text: 'Completa: Para exponer un puerto se usa la opción ____ en docker run.',
          points: 2,
          accepted_answers: ['-p', 'p'],
     },
     {
          id: 'q8',
          type: 'single',
          text: '¿Qué opción mantiene datos fuera del contenedor para persistencia?',
          points: 2,
          options: [
               { id: 'a', text: 'Volúmenes', is_correct: true },
               { id: 'b', text: 'Etiquetas', is_correct: false },
               { id: 'c', text: 'Layers', is_correct: false },
          ],
     },
     {
          id: 'q9',
          type: 'text',
          text: 'Escribe una imagen base ligera recomendada en clase.',
          points: 2,
          accepted_answers: ['alpine', 'alpine linux'],
     },
     {
          id: 'q10',
          type: 'multiple',
          text: 'Buenas prácticas al usar Docker:',
          points: 2,
          options: [
               { id: 'a', text: 'Usar --name en contenedores', is_correct: true },
               { id: 'b', text: 'Un proceso por contenedor', is_correct: true },
               { id: 'c', text: 'Evitar .dockerignore', is_correct: false },
               { id: 'd', text: 'Evitar imágenes ligeras', is_correct: false },
          ],
     },
];

const DEFAULT_ACTIVITY_CONFIG = {
     id: 'docker-intro',
     name: 'Introducción a Docker',
     description: 'Evalúa tus conocimientos sobre Docker, contenedores y buenas prácticas.',
     timeLimit: 45,
     maxAttempts: 1,
     totalPoints: 20,
     totalQuestions: 10,
     startsAt: null,
     endsAt: null,
     questions: FALLBACK_QUESTIONS,
};

const normalizeText = (value) =>
     String(value || '')
          .toLowerCase()
          .trim()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/\s+/g, ' ');

const normalizeQuestion = (question, index, fallbackPoints = 2) => {
     const type = ['single', 'multiple', 'text'].includes(question?.type) ? question.type : 'single';
     const points = Number(question?.points ?? fallbackPoints);

     const baseQuestion = {
          id: String(question?.id || `q${index + 1}`),
          type,
          text: String(question?.text || `Pregunta ${index + 1}`),
          points: Number.isFinite(points) && points > 0 ? points : fallbackPoints,
     };

     if (type === 'text') {
          const acceptedAnswers = Array.isArray(question?.accepted_answers)
               ? question.accepted_answers
               : Array.isArray(question?.acceptedAnswers)
                    ? question.acceptedAnswers
                    : [];

          return {
               ...baseQuestion,
               accepted_answers: acceptedAnswers.map((item) => String(item)).filter(Boolean),
          };
     }

     const options = Array.isArray(question?.options)
          ? question.options.map((option, optionIndex) => ({
               id: String(option?.id || String.fromCharCode(97 + optionIndex)),
               text: String(option?.text || `Opción ${optionIndex + 1}`),
               is_correct: Boolean(option?.is_correct ?? option?.isCorrect),
          }))
          : [];

     return {
          ...baseQuestion,
          options,
     };
};

const normalizeQuestions = (rawQuestions, totalPoints) => {
     const list = Array.isArray(rawQuestions) && rawQuestions.length > 0 ? rawQuestions : FALLBACK_QUESTIONS;
     const fallbackPoints = Math.max(1, Math.round(Number(totalPoints || 20) / list.length));
     return list.map((question, index) => normalizeQuestion(question, index, fallbackPoints));
};

const getCorrectOptionIds = (question) =>
     (question.options || [])
          .filter((option) => option.is_correct)
          .map((option) => String(option.id));

const isQuestionAnswered = (question, answer) => {
     if (question.type === 'multiple') return Array.isArray(answer) && answer.length > 0;
     if (question.type === 'text') return String(answer || '').trim().length > 0;
     return Boolean(answer);
};

const formatClock = (seconds) => {
     const safe = Math.max(0, Number(seconds || 0));
     const mins = Math.floor(safe / 60);
     const secs = safe % 60;
     return `${mins}:${String(secs).padStart(2, '0')}`;
};

const formatDateTime = (isoValue) => {
     if (!isoValue) return 'Sin definir';
     const date = new Date(isoValue);
     if (Number.isNaN(date.getTime())) return 'Sin definir';
     return date.toLocaleString('es-PE');
};

export default function DockerEvaluation({ user }) {
     const navigate = useNavigate();
     const { activityId } = useParams();

     const [answers, setAnswers] = useState({});
     const [questions, setQuestions] = useState(DEFAULT_ACTIVITY_CONFIG.questions);
     const [isSubmitting, setIsSubmitting] = useState(false);
     const [hasSubmitted, setHasSubmitted] = useState(false);
     const [blockReason, setBlockReason] = useState(null); // attempts | closed | null
     const [isActivityMissing, setIsActivityMissing] = useState(false);
     const [scoreAchieved, setScoreAchieved] = useState(0);
     const [activityConfig, setActivityConfig] = useState(DEFAULT_ACTIVITY_CONFIG);
     const [openedAtMs, setOpenedAtMs] = useState(null);
     const [currentAttempt, setCurrentAttempt] = useState(1);
     const [attemptsLeft, setAttemptsLeft] = useState(DEFAULT_ACTIVITY_CONFIG.maxAttempts - 1);
     const [loading, setLoading] = useState(true);
     const [awaitingConfirm, setAwaitingConfirm] = useState(false);
     const [currentTimeMs, setCurrentTimeMs] = useState(Date.now());

     const activeActivityId = activityId || DEFAULT_ACTIVITY_CONFIG.id;
     const isBlocked = blockReason !== null;

     const allAnswered = useMemo(
          () => questions.every((question) => isQuestionAnswered(question, answers[question.id])),
          [questions, answers]
     );

     const answeredCount = useMemo(
          () => questions.filter((question) => isQuestionAnswered(question, answers[question.id])).length,
          [questions, answers]
     );

     const completionPercent = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

     const startsAtMs = useMemo(() => {
          if (!activityConfig.startsAt) return null;
          const parsed = new Date(activityConfig.startsAt).getTime();
          return Number.isNaN(parsed) ? null : parsed;
     }, [activityConfig.startsAt]);

     const endsAtMs = useMemo(() => {
          if (!activityConfig.endsAt) return null;
          const parsed = new Date(activityConfig.endsAt).getTime();
          return Number.isNaN(parsed) ? null : parsed;
     }, [activityConfig.endsAt]);

     const windowStatus = useMemo(() => {
          if (startsAtMs && currentTimeMs < startsAtMs) return 'pending';
          if (endsAtMs && currentTimeMs >= endsAtMs) return 'closed';
          return 'open';
     }, [startsAtMs, endsAtMs, currentTimeMs]);

     const secondsToStart = useMemo(() => {
          if (!startsAtMs) return null;
          return Math.max(0, Math.ceil((startsAtMs - currentTimeMs) / 1000));
     }, [startsAtMs, currentTimeMs]);

     const secondsToClose = useMemo(() => {
          if (!endsAtMs) return null;
          return Math.max(0, Math.ceil((endsAtMs - currentTimeMs) / 1000));
     }, [endsAtMs, currentTimeMs]);

     const fetchActivityConfig = useCallback(async (requestedActivityId) => {
          const { data, error } = await supabase
               .from('activities')
               .select('*')
               .eq('activity_id', requestedActivityId)
               .eq('is_active', true)
               .maybeSingle();

          if (error) {
               console.warn('No se pudo cargar configuración desde activities:', error.message);
               if (requestedActivityId !== DEFAULT_ACTIVITY_CONFIG.id) return null;
               return DEFAULT_ACTIVITY_CONFIG;
          }

          if (!data) {
               if (requestedActivityId !== DEFAULT_ACTIVITY_CONFIG.id) return null;
               return DEFAULT_ACTIVITY_CONFIG;
          }

          const totalPoints = Number(data.total_points ?? DEFAULT_ACTIVITY_CONFIG.totalPoints);
          const parsedQuestions = normalizeQuestions(data.questions, totalPoints);

          return {
               id: data.activity_id || requestedActivityId,
               name: data.activity_name || DEFAULT_ACTIVITY_CONFIG.name,
               description: data.description || DEFAULT_ACTIVITY_CONFIG.description,
               timeLimit: Number(data.time_limit_minutes ?? DEFAULT_ACTIVITY_CONFIG.timeLimit),
               maxAttempts: Number(data.max_attempts ?? DEFAULT_ACTIVITY_CONFIG.maxAttempts),
               totalPoints,
               totalQuestions: Number(data.total_questions ?? parsedQuestions.length),
               startsAt: data.starts_at || null,
               endsAt: data.ends_at || null,
               questions: parsedQuestions,
          };
     }, []);

     const fetchUsedAttempts = useCallback(async (requestedActivityId) => {
          const { data, error } = await supabase
               .from('evaluations')
               .select('id')
               .eq('student_email', user?.email)
               .eq('activity_id', requestedActivityId);

          if (error) throw error;
          return (data || []).length;
     }, [user?.email]);

     const initializeEvaluation = useCallback(async () => {
          setLoading(true);
          setAnswers({});
          setHasSubmitted(false);
          setBlockReason(null);
          setIsActivityMissing(false);
          setAwaitingConfirm(false);

          try {
               const config = await fetchActivityConfig(activeActivityId);

               if (!config) {
                    setIsActivityMissing(true);
                    return;
               }

               const now = Date.now();
               setCurrentTimeMs(now);

               setActivityConfig(config);
               setQuestions(config.questions);

               if (config.endsAt) {
                    const endsAt = new Date(config.endsAt).getTime();
                    if (!Number.isNaN(endsAt) && now >= endsAt) {
                         setBlockReason('closed');
                         return;
                    }
               }

               const usedAttempts = await fetchUsedAttempts(config.id);

               if (usedAttempts >= config.maxAttempts) {
                    setBlockReason('attempts');
                    setCurrentAttempt(config.maxAttempts);
                    setAttemptsLeft(0);
               } else {
                    const nextAttempt = usedAttempts + 1;
                    setCurrentAttempt(nextAttempt);
                    setAttemptsLeft(Math.max(config.maxAttempts - nextAttempt, 0));
                    if (config.startsAt && now < new Date(config.startsAt).getTime()) {
                         setOpenedAtMs(null);
                    } else {
                         setOpenedAtMs(now);
                    }
               }
          } catch (error) {
               console.error('Error al inicializar evaluación:', error);
               setIsActivityMissing(true);
               toast.error('No se pudo cargar la actividad.');
          } finally {
               setLoading(false);
          }
     }, [activeActivityId, fetchActivityConfig, fetchUsedAttempts]);

     useEffect(() => {
          if (!user?.email) return;
          initializeEvaluation();
     }, [user?.email, initializeEvaluation]);

     useEffect(() => {
          const interval = setInterval(() => {
               setCurrentTimeMs(Date.now());
          }, 1000);

          return () => clearInterval(interval);
     }, []);

     useEffect(() => {
          if (!awaitingConfirm) return undefined;

          const timeout = setTimeout(() => {
               setAwaitingConfirm(false);
          }, 7000);

          return () => clearTimeout(timeout);
     }, [awaitingConfirm]);

     useEffect(() => {
          if (loading || hasSubmitted || blockReason === 'attempts') return;
          if (windowStatus !== 'closed') return;

          if (blockReason !== 'closed') {
               setBlockReason('closed');
               toast.error('La evaluación se cerró por horario y ya no se puede enviar.');
          }
     }, [blockReason, hasSubmitted, loading, windowStatus]);

     useEffect(() => {
          if (loading || hasSubmitted || isBlocked) return;
          if (windowStatus === 'open' && !openedAtMs) {
               setOpenedAtMs(Date.now());
          }
     }, [hasSubmitted, isBlocked, loading, openedAtMs, windowStatus]);

     const handleSingleOption = (questionId, optionId) => {
          if (hasSubmitted || isBlocked || windowStatus !== 'open') return;
          setAwaitingConfirm(false);
          setAnswers((prev) => ({ ...prev, [questionId]: String(optionId) }));
     };

     const handleMultipleOption = (questionId, optionId) => {
          if (hasSubmitted || isBlocked || windowStatus !== 'open') return;
          setAwaitingConfirm(false);

          setAnswers((prev) => {
               const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];
               const normalizedOptionId = String(optionId);

               if (current.includes(normalizedOptionId)) {
                    return { ...prev, [questionId]: current.filter((item) => item !== normalizedOptionId) };
               }

               return { ...prev, [questionId]: [...current, normalizedOptionId] };
          });
     };

     const handleTextAnswer = (questionId, value) => {
          if (hasSubmitted || isBlocked || windowStatus !== 'open') return;
          setAwaitingConfirm(false);
          setAnswers((prev) => ({ ...prev, [questionId]: value }));
     };

     const calculateScore = () => {
          const maxRawPoints = questions.reduce((sum, question) => sum + Number(question.points || 0), 0);
          let earnedRawPoints = 0;
          const answersDetail = {};

          questions.forEach((question) => {
               const answer = answers[question.id];
               const questionMaxPoints = Number(question.points || 0);
               let isCorrect = false;

               if (question.type === 'text') {
                    const normalizedAnswer = normalizeText(answer);
                    const acceptedAnswers = (question.accepted_answers || []).map(normalizeText);
                    isCorrect = acceptedAnswers.includes(normalizedAnswer);
               } else if (question.type === 'multiple') {
                    const selected = Array.isArray(answer) ? answer.map(String) : [];
                    const correct = getCorrectOptionIds(question);
                    isCorrect = selected.length === correct.length && correct.every((correctId) => selected.includes(correctId));
               } else {
                    const correct = getCorrectOptionIds(question);
                    isCorrect = correct.includes(String(answer));
               }

               const earnedPoints = isCorrect ? questionMaxPoints : 0;
               earnedRawPoints += earnedPoints;

               answersDetail[question.id] = {
                    question_type: question.type,
                    question_text: question.text,
                    selected_answer: answer ?? null,
                    is_correct: isCorrect,
                    earned_points: earnedPoints,
                    max_points: questionMaxPoints,
               };
          });

          const finalScore = maxRawPoints > 0
               ? Math.round((earnedRawPoints / maxRawPoints) * activityConfig.totalPoints)
               : 0;

          return { score: finalScore, answersDetail };
     };

     const handleSubmit = async (event, options = {}) => {
          event?.preventDefault?.();

          const { skipConfirm = false, allowIncomplete = false } = options;

          if (isBlocked || windowStatus !== 'open') {
               toast.error('La evaluación está cerrada por horario.');
               return;
          }

          if (!allowIncomplete && !allAnswered) {
               toast.error('Responde todas las preguntas antes de enviar.');
               return;
          }

          if (!skipConfirm && !awaitingConfirm) {
               setAwaitingConfirm(true);
               toast('Presiona "Enviar respuestas" nuevamente para confirmar.', { icon: '⚠️' });
               return;
          }

          setAwaitingConfirm(false);
          setIsSubmitting(true);

          const { score, answersDetail } = calculateScore();
          const timeSpent = openedAtMs ? Math.round((Date.now() - openedAtMs) / 1000) : null;

          try {
               const payload = {
                    student_email: user?.email,
                    student_name: user?.displayName || 'Alumno sin nombre',
                    activity_id: activityConfig.id,
                    activity_name: activityConfig.name,
                    score,
                    total_points: activityConfig.totalPoints,
                    answers: answersDetail,
                    attempt_number: currentAttempt,
                    time_spent_seconds: timeSpent,
                    submitted_at: new Date().toISOString(),
               };

               let { error } = await supabase.from('evaluations').insert([payload]);

               if (error && String(error.message || '').includes('activity_name')) {
                    const { activity_name: _ACTIVITY_NAME, ...fallbackPayload } = payload;
                    const retry = await supabase.from('evaluations').insert([fallbackPayload]);
                    error = retry.error;
               }

               if (error) throw error;

               setScoreAchieved(score);
               setHasSubmitted(true);
               toast.success('Evaluación enviada correctamente.');
          } catch (error) {
               console.error('Error al guardar la evaluación', error);
               toast.error('No se pudo guardar tu evaluación. Verifica tu conexión.');
          } finally {
               setIsSubmitting(false);
          }
     };

     const antiCheatProps = {
          onCopy: (event) => event.preventDefault(),
          onPaste: (event) => event.preventDefault(),
          onContextMenu: (event) => event.preventDefault(),
          onCut: (event) => event.preventDefault(),
          onDragStart: (event) => event.preventDefault(),
          onDrop: (event) => event.preventDefault(),
          style: { userSelect: 'none', WebkitUserSelect: 'none', msUserSelect: 'none' },
     };

     if (loading) {
          return (
               <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
                    <div className="glass rounded-3xl border border-slate-700/70 max-w-lg w-full p-10 text-center">
                         <div className="mx-auto mb-4 h-10 w-10 rounded-full border-2 border-primary-500/30 border-t-primary-400 animate-spin" />
                         <h2 className="text-2xl font-bold text-white mb-2">Cargando evaluación</h2>
                         <p className="text-slate-400">Verificando actividad, preguntas e intentos disponibles...</p>
                    </div>
               </div>
          );
     }

     if (isActivityMissing) {
          return (
               <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
                    <div className="glass rounded-3xl border border-rose-500/30 max-w-lg w-full p-10 text-center">
                         <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center">
                              <AlertCircle className="w-8 h-8 text-rose-300" />
                         </div>
                         <h2 className="text-3xl font-bold text-white mb-3">Actividad no disponible</h2>
                         <p className="text-slate-300 mb-8">Esta actividad no existe, está inactiva o aún no fue publicada por el tutor.</p>
                         <button
                              onClick={() => navigate('/dashboard')}
                              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-white py-3 font-medium transition-colors"
                         >
                              Volver al inicio
                         </button>
                    </div>
               </div>
          );
     }

     if (blockReason === 'attempts') {
          return (
               <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
                    <div className="glass rounded-3xl border border-amber-500/30 max-w-lg w-full p-10 text-center">
                         <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                              <AlertCircle className="w-8 h-8 text-amber-300" />
                         </div>
                         <h2 className="text-3xl font-bold text-white mb-3">Intentos agotados</h2>
                         <p className="text-slate-300 mb-8">Ya enviaste esta actividad y no tienes más intentos disponibles.</p>
                         <button
                              onClick={() => navigate('/dashboard')}
                              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-white py-3 font-medium transition-colors"
                         >
                              Volver al inicio
                         </button>
                    </div>
               </div>
          );
     }

     if (!hasSubmitted && windowStatus === 'pending') {
          return (
               <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
                    <div className="glass rounded-3xl border border-cyan-500/30 max-w-xl w-full p-10 text-center">
                         <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
                              <Timer className="w-8 h-8 text-cyan-300" />
                         </div>
                         <h2 className="text-3xl font-bold text-white mb-3">Evaluación aún no inicia</h2>
                         <p className="text-slate-300 mb-4">Debes esperar al horario de apertura definido por el tutor.</p>

                         <div className="rounded-2xl border border-slate-700 bg-slate-800/70 p-5 mb-6">
                              <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">Comienza en</p>
                              <p className="text-5xl font-black text-cyan-200">{formatClock(secondsToStart)}</p>
                              <p className="text-xs text-slate-400 mt-3">
                                   Ventana: {formatDateTime(activityConfig.startsAt)} - {formatDateTime(activityConfig.endsAt)}
                              </p>
                         </div>

                         <button
                              onClick={() => navigate('/dashboard')}
                              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-white py-3 font-medium transition-colors"
                         >
                              Volver al panel
                         </button>
                    </div>
               </div>
          );
     }

     if (!hasSubmitted && blockReason === 'closed') {
          return (
               <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
                    <div className="glass rounded-3xl border border-rose-500/30 max-w-xl w-full p-10 text-center">
                         <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center">
                              <AlertCircle className="w-8 h-8 text-rose-300" />
                         </div>
                         <h2 className="text-3xl font-bold text-white mb-3">Evaluación cerrada</h2>
                         <p className="text-slate-300 mb-4">Llegó la hora de cierre y la evaluación se cerró automáticamente.</p>

                         <div className="rounded-2xl border border-slate-700 bg-slate-800/70 p-4 mb-6 text-sm text-slate-300">
                              <p>Inicio: {formatDateTime(activityConfig.startsAt)}</p>
                              <p>Cierre: {formatDateTime(activityConfig.endsAt)}</p>
                         </div>

                         <button
                              onClick={() => navigate('/dashboard')}
                              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-white py-3 font-medium transition-colors"
                         >
                              Volver al panel
                         </button>
                    </div>
               </div>
          );
     }

     if (hasSubmitted) {
          const isApproved = scoreAchieved >= 13;

          return (
               <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center overflow-hidden">
                    <div className="fixed inset-0 pointer-events-none">
                         <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,184,166,0.14),transparent_40%),radial-gradient(circle_at_80%_15%,rgba(59,130,246,0.13),transparent_45%)]" />
                    </div>

                    <div className="glass result-pop rounded-3xl border border-primary-500/30 max-w-xl w-full p-8 text-center relative overflow-hidden">
                         <div className="absolute -top-14 -right-10 h-40 w-40 rounded-full bg-primary-500/20 blur-3xl" />

                         <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center">
                              <Sparkles className="w-8 h-8 text-primary-200" />
                         </div>

                         <h2 className="text-3xl font-extrabold text-white mb-2">¡Evaluación completada!</h2>
                         <p className="text-slate-300 mb-7">Tus respuestas fueron registradas correctamente.</p>

                         <div className={`rounded-2xl p-6 border mb-6 ${isApproved ? 'border-emerald-400/30 bg-emerald-500/10' : 'border-rose-400/30 bg-rose-500/10'}`}>
                              <p className="text-xs uppercase tracking-wider text-slate-300 mb-2">Tu nota final</p>
                              <div className="flex items-end justify-center gap-2">
                                   <span className={`text-6xl font-black score-pulse ${isApproved ? 'text-emerald-300' : 'text-rose-300'}`}>
                                        {scoreAchieved}
                                   </span>
                                   <span className="text-xl text-slate-400 mb-2">/ {activityConfig.totalPoints}</span>
                              </div>
                              <p className={`mt-3 text-sm font-semibold ${isApproved ? 'text-emerald-200' : 'text-rose-200'}`}>
                                   {isApproved ? 'Aprobado' : 'Reforzar contenidos'}
                              </p>
                         </div>

                         <button
                              onClick={() => navigate('/dashboard')}
                              className="w-full rounded-xl bg-primary-600 hover:bg-primary-500 text-white py-3 font-semibold transition-colors"
                         >
                              Volver al panel estudiante
                         </button>
                    </div>
               </div>
          );
     }

     return (
          <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden" {...antiCheatProps}>
               <div className="fixed inset-0 pointer-events-none -z-10">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,184,166,0.13),transparent_40%),radial-gradient(circle_at_80%_15%,rgba(59,130,246,0.14),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(14,165,233,0.11),transparent_35%)]" />
                    <div className="absolute -top-20 -left-16 h-72 w-72 rounded-full bg-primary-500/10 blur-[80px] animate-float-slow" />
                    <div className="absolute -bottom-16 right-0 h-80 w-80 rounded-full bg-blue-500/10 blur-[90px] animate-float-slower" />
               </div>

               <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6">
                    <button
                         onClick={() => navigate('/dashboard')}
                         className="inline-flex items-center gap-2 text-slate-300 hover:text-white mb-6 transition-colors"
                    >
                         <ArrowLeft className="w-4 h-4" />
                         Volver al panel
                    </button>

                    <section className="glass rounded-3xl border border-primary-500/25 p-6 sm:p-8 mb-6 shadow-2xl overflow-hidden relative">
                         <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary-500/15 blur-3xl" />

                         <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                   <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-1">{activityConfig.name}</h1>
                                   <p className="text-slate-300 max-w-2xl">{activityConfig.description}</p>
                              </div>
                              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary-500/15 border border-primary-400/30 text-primary-200 text-sm">
                                   <ShieldCheck className="w-4 h-4" />
                                   Copiar y pegar desactivado
                              </div>
                         </div>

                         <div className="mt-6 grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
                              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                                   <p className="text-xs text-slate-400">Intento</p>
                                   <p className="font-semibold text-white mt-0.5">{currentAttempt}/{activityConfig.maxAttempts}</p>
                              </div>

                              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                                   <p className="text-xs text-slate-400">Restantes</p>
                                   <p className="font-semibold text-white mt-0.5">{attemptsLeft}</p>
                              </div>

                              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                                   <p className="text-xs text-slate-400">Preguntas</p>
                                   <p className="font-semibold text-white mt-0.5">{questions.length}</p>
                              </div>

                              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                                   <p className="text-xs text-slate-400">Progreso</p>
                                   <p className="font-semibold text-white mt-0.5">{answeredCount}/{questions.length}</p>
                              </div>

                              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                                   <p className="text-xs text-slate-400">Cierre en</p>
                                   <p className={`font-semibold mt-0.5 ${secondsToClose !== null && secondsToClose <= 300 ? 'text-rose-300' : 'text-emerald-300'}`}>
                                        {secondsToClose !== null ? formatClock(secondsToClose) : 'Sin cierre'}
                                   </p>
                              </div>
                         </div>

                         <div className="mt-3 text-xs text-slate-400">
                              Ventana: {formatDateTime(activityConfig.startsAt)} - {formatDateTime(activityConfig.endsAt)}
                         </div>

                         <div className="mt-5">
                              <div className="h-2 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
                                   <div
                                        className="h-full bg-linear-to-r from-primary-500 to-cyan-400 transition-all duration-500"
                                        style={{ width: `${completionPercent}%` }}
                                   />
                              </div>
                         </div>
                    </section>

                    <form onSubmit={handleSubmit} className="space-y-5">
                         {questions.map((question, index) => {
                              const answered = isQuestionAnswered(question, answers[question.id]);

                              return (
                                   <article
                                        key={question.id}
                                        className={`glass rounded-2xl border p-5 sm:p-6 transition-all ${answered ? 'border-primary-400/35' : 'border-slate-700/70'}`}
                                   >
                                        <div className="flex items-start justify-between gap-3 mb-4">
                                             <div className="flex items-start gap-3">
                                                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-500/20 border border-primary-400/30 text-primary-200 font-bold text-sm">
                                                       {index + 1}
                                                  </span>
                                                  <div>
                                                       <h3 className="text-lg font-semibold text-white leading-snug">{question.text}</h3>
                                                       <p className="text-xs text-slate-400 mt-1">{question.points} punto(s)</p>
                                                  </div>
                                             </div>

                                             <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border border-slate-600 bg-slate-800/70 text-slate-300">
                                                  <ListChecks className="w-3.5 h-3.5" />
                                                  {question.type === 'multiple' ? 'Múltiple' : question.type === 'text' ? 'Texto' : 'Única'}
                                             </span>
                                        </div>

                                        {question.type === 'text' ? (
                                             <textarea
                                                  value={answers[question.id] || ''}
                                                  onChange={(event) => handleTextAnswer(question.id, event.target.value)}
                                                  placeholder="Escribe tu respuesta aquí..."
                                                  rows={3}
                                                  className="w-full rounded-xl border border-slate-600 bg-slate-800/70 text-slate-100 placeholder-slate-400 p-3 focus:outline-none focus:border-primary-500"
                                             />
                                        ) : (
                                             <div className="space-y-2.5">
                                                  {(question.options || []).map((option) => {
                                                       const isMultiple = question.type === 'multiple';
                                                       const checked = isMultiple
                                                            ? Array.isArray(answers[question.id]) && answers[question.id].includes(option.id)
                                                            : answers[question.id] === option.id;

                                                       return (
                                                            <label
                                                                 key={option.id}
                                                                 className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-all ${checked
                                                                      ? 'bg-primary-500/10 border-primary-500/40'
                                                                      : 'bg-slate-800/50 border-slate-700 hover:border-slate-500'
                                                                      }`}
                                                            >
                                                                 <input
                                                                      type={isMultiple ? 'checkbox' : 'radio'}
                                                                      name={`question-${question.id}`}
                                                                      value={option.id}
                                                                      checked={checked}
                                                                      onChange={() => {
                                                                           if (isMultiple) {
                                                                                handleMultipleOption(question.id, option.id);
                                                                           } else {
                                                                                handleSingleOption(question.id, option.id);
                                                                           }
                                                                      }}
                                                                      className="mt-1 w-4 h-4 accent-teal-500"
                                                                 />

                                                                 <span className={`text-sm ${checked ? 'text-primary-100 font-medium' : 'text-slate-200'}`}>
                                                                      {option.text}
                                                                 </span>
                                                            </label>
                                                       );
                                                  })}
                                             </div>
                                        )}
                                   </article>
                              );
                         })}

                         <section className="glass rounded-2xl border border-slate-700/70 p-5 sm:p-6">
                              {awaitingConfirm && (
                                   <div className="mb-4 rounded-xl border border-amber-400/35 bg-amber-500/10 text-amber-100 px-4 py-3 text-sm flex items-start gap-2">
                                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                                        Confirmación pendiente: vuelve a presionar "Enviar respuestas" en los próximos segundos.
                                   </div>
                              )}

                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                   <p className="text-sm text-slate-300 inline-flex items-center gap-2">
                                        <Timer className="w-4 h-4 text-primary-300" />
                                        Cierre automático en: <span className="font-semibold">{secondsToClose !== null ? formatClock(secondsToClose) : 'Sin cierre'}</span>
                                   </p>

                                   <button
                                        type="submit"
                                        disabled={isSubmitting || !allAnswered || windowStatus !== 'open'}
                                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-500 disabled:opacity-55 disabled:cursor-not-allowed px-6 py-3 font-semibold text-white transition-all"
                                   >
                                        {isSubmitting ? (
                                             <>
                                                  <div className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                                                  Registrando...
                                             </>
                                        ) : awaitingConfirm ? (
                                             <>
                                                  <SendHorizontal className="w-4 h-4" />
                                                  Confirmar envío
                                             </>
                                        ) : (
                                             <>
                                                  <SendHorizontal className="w-4 h-4" />
                                                  Enviar respuestas
                                             </>
                                        )}
                                   </button>
                              </div>
                         </section>
                    </form>
               </div>
          </div>
     );
}
