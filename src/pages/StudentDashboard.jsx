import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import toast from 'react-hot-toast';
import {
     AlertCircle,
     ArrowRight,
     CalendarDays,
     BookOpen,
     CheckCircle2,
     Clock,
     Layers,
     LogOut,
     RefreshCw,
     Target,
} from 'lucide-react';

import { auth } from '../config/firebase';
import { supabase } from '../config/supabase';

const FALLBACK_ACTIVITIES = [
     {
          activity_id: 'docker-intro',
          activity_name: 'Introduccion a Docker',
          description: 'Conceptos basicos de contenedores, comandos y ciclo de vida.',
          is_active: true,
          max_attempts: 1,
          time_limit_minutes: 45,
          total_points: 20,
          total_questions: 10,
     },
];

export default function StudentDashboard({ user }) {
     const navigate = useNavigate();

     const [loading, setLoading] = useState(true);
     const [refreshing, setRefreshing] = useState(false);
     const [activities, setActivities] = useState([]);
     const [attemptsByActivity, setAttemptsByActivity] = useState({});
     const [evaluationHistory, setEvaluationHistory] = useState([]);

     const loadDashboardData = useCallback(async ({ manual = false, showSuccessToast = false, showErrorToast = true } = {}) => {
          if (manual) {
               setRefreshing(true);
          } else {
               setLoading(true);
          }

          try {
               const [activitiesResponse, evaluationsResponse] = await Promise.all([
                    supabase.from('activities_public').select('*').order('created_at', { ascending: false }),
                    supabase
                         .from('evaluations')
                         .select('id, activity_id, activity_name, score, total_points, attempt_number, submitted_at, created_at')
                         .eq('student_email', user?.email),
               ]);

               if (activitiesResponse.error) {
                    console.warn('No se pudo leer la vista activities_public, usando fallback:', activitiesResponse.error.message);
               }

               if (evaluationsResponse.error) {
                    throw evaluationsResponse.error;
               }

               const activityList =
                    activitiesResponse.data && activitiesResponse.data.length > 0
                         ? activitiesResponse.data
                         : FALLBACK_ACTIVITIES;

               const attemptsMap = (evaluationsResponse.data || []).reduce((acc, row) => {
                    const activityId = row.activity_id;
                    acc[activityId] = (acc[activityId] || 0) + 1;
                    return acc;
               }, {});

               const orderedHistory = [...(evaluationsResponse.data || [])].sort((a, b) => {
                    const aDate = new Date(a.submitted_at || a.created_at || 0).getTime();
                    const bDate = new Date(b.submitted_at || b.created_at || 0).getTime();
                    return bDate - aDate;
               });

               setActivities(activityList);
               setAttemptsByActivity(attemptsMap);
               setEvaluationHistory(orderedHistory);

               if (showSuccessToast) {
                    toast.success('Panel actualizado correctamente.');
               }
          } catch (error) {
               console.error('Error loading student dashboard:', error);
               setActivities(FALLBACK_ACTIVITIES);
               setAttemptsByActivity({});
               setEvaluationHistory([]);

               if (showErrorToast) {
                    toast.error('No se pudieron cargar tus evaluaciones.');
               }
          } finally {
               setLoading(false);
               setRefreshing(false);
          }
     }, [user?.email]);

     useEffect(() => {
          if (!user?.email) return;
          loadDashboardData({ manual: false, showErrorToast: false });
     }, [user?.email, loadDashboardData]);

     const availableActivities = useMemo(() => {
          const now = Date.now();

          return activities.filter((activity) => {
               const isActive = activity.is_active ?? true;
               if (!isActive) return false;

               const startsAt = activity.starts_at ? new Date(activity.starts_at).getTime() : null;
               const endsAt = activity.ends_at ? new Date(activity.ends_at).getTime() : null;

               if (startsAt && now < startsAt) return false;
               if (endsAt && now >= endsAt) return false;

               const maxAttempts = Number(activity.max_attempts ?? 1);
               const usedAttempts = attemptsByActivity[activity.activity_id] || 0;
               return usedAttempts < maxAttempts;
          });
     }, [activities, attemptsByActivity]);

     const activeActivities = useMemo(
          () => activities.filter((activity) => activity.is_active ?? true),
          [activities]
     );

     const completedCount = useMemo(() => {
          return activeActivities.filter((activity) => {
               const maxAttempts = Number(activity.max_attempts ?? 1);
               const usedAttempts = attemptsByActivity[activity.activity_id] || 0;
               return usedAttempts >= maxAttempts;
          }).length;
     }, [activeActivities, attemptsByActivity]);

     const pendingCount = availableActivities.length;

     const totalPendingQuestions = availableActivities.reduce(
          (acc, activity) => acc + Number(activity.total_questions ?? 10),
          0
     );

     const totalResults = evaluationHistory.length;

     const handleRefresh = () => {
          loadDashboardData({ manual: true, showSuccessToast: true, showErrorToast: true });
     };

     const handleLogout = async () => {
          try {
               await signOut(auth);
               toast.success('Sesion cerrada. Hasta luego.');
          } catch (error) {
               console.error(error);
               toast.error('No se pudo cerrar sesion. Intentalo nuevamente.');
          }
     };

     const handleOpenActivity = (activity) => {
          toast.success(`Ingresando a ${activity.activity_name || activity.activity_id}...`, { duration: 1800 });
          navigate(`/evaluations/${encodeURIComponent(activity.activity_id)}`);
     };

     const formatResultDate = (evaluation) => {
          const rawDate = evaluation.submitted_at || evaluation.created_at;
          if (!rawDate) return 'Sin fecha';

          const date = new Date(rawDate);
          if (Number.isNaN(date.getTime())) return 'Sin fecha';
          return date.toLocaleString('es-PE');
     };

     return (
          <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden">
               <div className="fixed inset-0 pointer-events-none -z-10">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(20,184,166,0.14),transparent_42%),radial-gradient(circle_at_80%_0%,rgba(59,130,246,0.16),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(14,165,233,0.12),transparent_35%)]" />
                    <div className="absolute -top-20 -left-16 h-72 w-72 rounded-full bg-primary-500/10 blur-[80px] animate-float-slow" />
                    <div className="absolute -bottom-16 right-0 h-80 w-80 rounded-full bg-blue-500/10 blur-[90px] animate-float-slower" />
               </div>

               <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <nav className="glass rounded-2xl px-5 py-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border border-slate-700/70 shadow-2xl">
                         <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-full bg-primary-500/20 border border-primary-400/40 flex items-center justify-center text-primary-200 font-bold overflow-hidden">
                                   {user?.photoURL ? <img src={user.photoURL} alt="Avatar" /> : user?.email?.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                   <h2 className="text-white font-semibold text-lg leading-tight">{user?.displayName || 'Alumno'}</h2>
                                   <p className="text-xs text-slate-400">{user?.email}</p>
                              </div>
                         </div>

                         <div className="flex items-center gap-2">
                              <button
                                   onClick={handleRefresh}
                                   disabled={loading || refreshing}
                                   className="inline-flex items-center gap-2 rounded-xl border border-slate-600/80 bg-slate-800/70 px-3.5 py-2 text-sm text-slate-200 hover:bg-slate-700/70 transition-colors disabled:opacity-60"
                              >
                                   <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                                   Actualizar
                              </button>

                              <button
                                   onClick={handleLogout}
                                   className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2 text-sm text-rose-200 hover:bg-rose-500/20 transition-colors"
                              >
                                   <LogOut className="w-4 h-4" />
                                   Cerrar Sesion
                              </button>
                         </div>
                    </nav>

                    <main className="mt-8">
                         <section className="mb-8 glass rounded-3xl border border-slate-700/70 p-6 sm:p-8 shadow-2xl overflow-hidden relative">
                              <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary-500/10 blur-3xl" />
                              <p className="text-primary-300 text-sm font-medium tracking-wide">Panel del Estudiante</p>
                              <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-2 mb-2">Mis Evaluaciones</h1>
                              <p className="text-slate-300 max-w-2xl">
                                   Plataforma de laboratorio: solo veras actividades activas y pendientes.
                                   Cuando completes el maximo de intentos, desapareceran automaticamente.
                              </p>
                         </section>

                         <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                              <div className="glass rounded-2xl border border-slate-700/70 p-5">
                                   <div className="flex items-center justify-between">
                                        <p className="text-sm text-slate-400">Pendientes</p>
                                        <Target className="w-5 h-5 text-cyan-300" />
                                   </div>
                                   <p className="text-3xl font-bold mt-2 text-white">{pendingCount}</p>
                              </div>

                              <div className="glass rounded-2xl border border-slate-700/70 p-5">
                                   <div className="flex items-center justify-between">
                                        <p className="text-sm text-slate-400">Completadas</p>
                                        <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                                   </div>
                                   <p className="text-3xl font-bold mt-2 text-white">{completedCount}</p>
                              </div>

                              <div className="glass rounded-2xl border border-slate-700/70 p-5">
                                   <div className="flex items-center justify-between">
                                        <p className="text-sm text-slate-400">Preguntas pendientes</p>
                                        <Layers className="w-5 h-5 text-blue-300" />
                                   </div>
                                   <p className="text-3xl font-bold mt-2 text-white">{totalPendingQuestions}</p>
                              </div>
                         </section>

                         <section className="glass rounded-3xl border border-slate-700/70 p-6 sm:p-8 mb-8 shadow-2xl overflow-hidden relative">
                              <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-blue-500/10 blur-3xl" />

                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                                   <div>
                                        <p className="text-blue-300 text-sm font-medium tracking-wide">Historial académico</p>
                                        <h2 className="text-2xl font-bold text-white mt-1">Resultados por actividad</h2>
                                   </div>
                                   <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-200 text-sm">
                                        <CalendarDays className="w-4 h-4" />
                                        {totalResults} resultado(s)
                                   </span>
                              </div>

                              {loading ? (
                                   <div className="text-slate-400 text-sm">Cargando resultados...</div>
                              ) : totalResults === 0 ? (
                                   <p className="text-slate-300 text-sm">Aún no tienes evaluaciones enviadas. Tus resultados aparecerán aquí con la fecha de envío.</p>
                              ) : (
                                   <div className="overflow-x-auto rounded-2xl border border-slate-700/70">
                                        <table className="w-full text-sm text-left text-slate-300">
                                             <thead className="text-xs text-slate-400 uppercase bg-slate-800/70">
                                                  <tr>
                                                       <th className="px-4 py-3 font-medium">Actividad</th>
                                                       <th className="px-4 py-3 font-medium">Nota</th>
                                                       <th className="px-4 py-3 font-medium">Intento</th>
                                                       <th className="px-4 py-3 font-medium">Fecha</th>
                                                  </tr>
                                             </thead>
                                             <tbody>
                                                  {evaluationHistory.map((evaluation, index) => {
                                                       const totalPoints = Number(evaluation.total_points ?? 20);
                                                       const score = Number(evaluation.score ?? 0);
                                                       const approved = score >= Math.ceil(totalPoints * 0.65);

                                                       return (
                                                            <tr
                                                                 key={evaluation.id || `${evaluation.activity_id}-${evaluation.attempt_number || 1}-${index}`}
                                                                 className="border-t border-slate-700/60 hover:bg-slate-800/45"
                                                            >
                                                                 <td className="px-4 py-3">
                                                                      <div className="font-medium text-white">{evaluation.activity_name || evaluation.activity_id || 'Actividad'}</div>
                                                                 </td>
                                                                 <td className="px-4 py-3">
                                                                      <span className={`font-bold ${approved ? 'text-emerald-300' : 'text-rose-300'}`}>
                                                                           {score}/{totalPoints}
                                                                      </span>
                                                                 </td>
                                                                 <td className="px-4 py-3">{evaluation.attempt_number || 1}</td>
                                                                 <td className="px-4 py-3 text-slate-400">{formatResultDate(evaluation)}</td>
                                                            </tr>
                                                       );
                                                  })}
                                             </tbody>
                                        </table>
                                   </div>
                              )}
                         </section>

                         {loading ? (
                              <div className="glass p-10 rounded-2xl text-center border border-slate-700/60">
                                   <div className="mx-auto mb-4 h-10 w-10 rounded-full border-2 border-primary-500/30 border-t-primary-400 animate-spin" />
                                   <p className="text-slate-300">Cargando actividades...</p>
                              </div>
                         ) : availableActivities.length === 0 ? (
                              <div className="glass rounded-3xl border border-emerald-500/20 p-8 sm:p-10 text-center">
                                   <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                                        <AlertCircle className="w-8 h-8 text-emerald-300" />
                                   </div>
                                   <h3 className="text-2xl font-bold text-white mb-2">No tienes actividades pendientes</h3>
                                   <p className="text-slate-300 max-w-xl mx-auto mb-6">
                                        Ya completaste todas tus actividades activas o todavia no se han publicado nuevas evaluaciones.
                                   </p>
                                   <button
                                        onClick={handleRefresh}
                                        className="inline-flex items-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-500 px-5 py-2.5 font-medium text-white transition-colors"
                                   >
                                        <RefreshCw className="w-4 h-4" />
                                        Volver a verificar
                                   </button>
                              </div>
                         ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                   {availableActivities.map((activity) => {
                                        const usedAttempts = attemptsByActivity[activity.activity_id] || 0;
                                        const maxAttempts = Number(activity.max_attempts ?? 1);
                                        const attemptsLeft = Math.max(maxAttempts - usedAttempts, 0);

                                        return (
                                             <article
                                                  key={activity.activity_id}
                                                  className="glass rounded-3xl border border-slate-700/70 p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-primary-400/40 hover:shadow-[0_20px_40px_rgba(2,6,23,0.45)]"
                                             >
                                                  <div className="flex items-start justify-between gap-4 mb-4">
                                                       <div className="h-12 w-12 rounded-xl border border-cyan-400/25 bg-cyan-400/10 flex items-center justify-center">
                                                            <BookOpen className="w-6 h-6 text-cyan-300" />
                                                       </div>
                                                       <span className="px-2.5 py-1 rounded-full text-xs border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                                                            Activa
                                                       </span>
                                                  </div>

                                                  <h3 className="text-xl font-bold text-white mb-1.5 line-clamp-2">
                                                       {activity.activity_name || activity.activity_id}
                                                  </h3>
                                                  <p className="text-sm text-slate-300 mb-5 line-clamp-3">
                                                       {activity.description || 'Evaluacion publicada por el tutor.'}
                                                  </p>

                                                  <div className="space-y-2.5 mb-6 text-xs text-slate-300">
                                                       <div className="flex items-center gap-2">
                                                            <Clock className="w-3.5 h-3.5 text-primary-300" />
                                                            <span>{activity.time_limit_minutes ?? 45} minutos</span>
                                                       </div>
                                                       <div className="flex items-center gap-2">
                                                            <Layers className="w-3.5 h-3.5 text-primary-300" />
                                                            <span>{activity.total_questions ?? 10} preguntas</span>
                                                       </div>
                                                       <div className="flex items-center gap-2">
                                                            <Target className="w-3.5 h-3.5 text-primary-300" />
                                                            <span>{attemptsLeft} intento(s) disponible(s)</span>
                                                       </div>
                                                  </div>

                                                  <p className="text-[11px] text-slate-500 mb-4">
                                                       Horario: {activity.starts_at ? new Date(activity.starts_at).toLocaleString('es-PE') : 'Sin inicio'} - {activity.ends_at ? new Date(activity.ends_at).toLocaleString('es-PE') : 'Sin cierre'}
                                                  </p>

                                                  <button
                                                       onClick={() => handleOpenActivity(activity)}
                                                       className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-500 px-4 py-2.5 font-semibold text-white transition-colors"
                                                  >
                                                       Ingresar evaluacion
                                                       <ArrowRight className="w-4 h-4" />
                                                  </button>
                                             </article>
                                        );
                                   })}
                              </div>
                         )}
                    </main>
               </div>
          </div>
     );
}
