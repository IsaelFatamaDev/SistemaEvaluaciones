import { useEffect, useMemo, useState } from 'react';
import { auth } from '../config/firebase';
import { supabase } from '../config/supabase';
import { signOut } from 'firebase/auth';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import {
  Activity,
  BookOpen,
  Clock,
  Download,
  Eye,
  FileQuestion,
  GraduationCap,
  ListChecks,
  LogOut,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Type,
  Users,
  X,
} from 'lucide-react';

const QUESTION_TYPES = [
  { value: 'single', label: 'Única respuesta', icon: ListChecks },
  { value: 'multiple', label: 'Varias respuestas', icon: ListChecks },
  { value: 'text', label: 'Texto libre', icon: Type },
];

const createDefaultQuestion = (index, type = 'single') => ({
  id: `q${index + 1}`,
  type,
  text: `Pregunta ${index + 1}`,
  points: 2,
  options: type === 'text'
    ? []
    : [
      { id: 'a', text: 'Opción A', is_correct: true },
      { id: 'b', text: 'Opción B', is_correct: false },
      { id: 'c', text: 'Opción C', is_correct: false },
    ],
  accepted_answers: type === 'text' ? ['respuesta'] : [],
});

const createDefaultQuestions = (count = 10) => {
  const types = ['single', 'single', 'multiple', 'text', 'single', 'multiple', 'text', 'single', 'text', 'multiple'];
  return Array.from({ length: count }, (_, index) => createDefaultQuestion(index, types[index] || 'single'));
};

const toDateTimeLocalValue = (isoValue) => {
  if (!isoValue) return '';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const fromDateTimeLocalValue = (dateTimeLocal) => {
  if (!dateTimeLocal) return null;
  const parsed = new Date(dateTimeLocal);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const buildDefaultSchedule = (timeLimitMinutes = 45) => {
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + Number(timeLimitMinutes || 45) * 60 * 1000);
  return {
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
  };
};

const getScheduleDurationMinutes = (startsAtValue, endsAtValue) => {
  if (!startsAtValue || !endsAtValue) return 0;

  const startsAtMs = new Date(startsAtValue).getTime();
  const endsAtMs = new Date(endsAtValue).getTime();

  if (!Number.isFinite(startsAtMs) || !Number.isFinite(endsAtMs) || endsAtMs <= startsAtMs) {
    return 0;
  }

  return Math.max(1, Math.round((endsAtMs - startsAtMs) / (60 * 1000)));
};

const createActivityDraft = (activityId = '') => {
  const schedule = buildDefaultSchedule(45);

  return {
    ...schedule,
    activity_id: activityId,
    activity_name: '',
    description: '',
    is_active: true,
    time_limit_minutes: getScheduleDurationMinutes(schedule.starts_at, schedule.ends_at),
    max_attempts: 1,
    total_points: 20,
    total_questions: 10,
    questions: createDefaultQuestions(10),
  };
};

const normalizeQuestions = (questions, totalPoints = 20) => {
  const source = Array.isArray(questions) && questions.length > 0 ? questions : createDefaultQuestions(10);
  const fallbackPoints = Math.max(1, Math.round(Number(totalPoints || 20) / source.length));

  return source.map((question, index) => {
    const type = ['single', 'multiple', 'text'].includes(question?.type) ? question.type : 'single';
    const points = Number(question?.points ?? fallbackPoints);

    return {
      id: String(question?.id || `q${index + 1}`),
      type,
      text: String(question?.text || `Pregunta ${index + 1}`),
      points: Number.isFinite(points) && points > 0 ? points : fallbackPoints,
      options: type === 'text'
        ? []
        : (Array.isArray(question?.options) ? question.options : []).map((option, optionIndex) => ({
          id: String(option?.id || String.fromCharCode(97 + optionIndex)),
          text: String(option?.text || `Opción ${optionIndex + 1}`),
          is_correct: Boolean(option?.is_correct ?? option?.isCorrect),
        })),
      accepted_answers: type === 'text'
        ? (Array.isArray(question?.accepted_answers)
          ? question.accepted_answers
          : Array.isArray(question?.acceptedAnswers)
            ? question.acceptedAnswers
            : []).map((item) => String(item)).filter(Boolean)
        : [],
    };
  });
};

const parseAnswersPayload = (answersValue) => {
  if (!answersValue) return {};

  if (typeof answersValue === 'string') {
    try {
      const parsed = JSON.parse(answersValue);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  return typeof answersValue === 'object' && !Array.isArray(answersValue) ? answersValue : {};
};

const compareQuestionIds = (questionIdA, questionIdB) => {
  const matchA = String(questionIdA).match(/^q(\d+)$/i);
  const matchB = String(questionIdB).match(/^q(\d+)$/i);

  if (matchA && matchB) {
    return Number(matchA[1]) - Number(matchB[1]);
  }

  return String(questionIdA).localeCompare(String(questionIdB), 'es', { sensitivity: 'base' });
};

const formatSelectedAnswer = (selectedAnswer) => {
  if (selectedAnswer === null || selectedAnswer === undefined) return 'Sin respuesta';

  if (Array.isArray(selectedAnswer)) {
    return selectedAnswer.length > 0 ? selectedAnswer.join(', ') : 'Sin respuesta';
  }

  if (typeof selectedAnswer === 'object') {
    const keys = Object.keys(selectedAnswer);
    return keys.length > 0 ? JSON.stringify(selectedAnswer) : 'Sin respuesta';
  }

  const textValue = String(selectedAnswer).trim();
  return textValue || 'Sin respuesta';
};

const getQuestionTypeLabel = (questionType) => {
  if (questionType === 'multiple') return 'Múltiple';
  if (questionType === 'text') return 'Texto';
  return 'Única';
};

export default function TutorDashboard() {
  const [evaluations, setEvaluations] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEvaluation, setSelectedEvaluation] = useState(null);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isNewActivity, setIsNewActivity] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState('');
  const [editorData, setEditorData] = useState(createActivityDraft());
  const [editorError, setEditorError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const fetchEvaluations = async () => {
    const { data, error } = await supabase
      .from('evaluations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  };

  const fetchActivities = async () => {
    const { data, error } = await supabase
      .from('activities')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('No se pudo cargar la tabla activities:', error.message);
      return [];
    }

    return (data || []).map((activity) => ({
      ...activity,
      questions: normalizeQuestions(activity.questions, activity.total_points),
      total_questions: Number(activity.total_questions ?? (Array.isArray(activity.questions) ? activity.questions.length : 10)),
    }));
  };

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [evaluationsData, activitiesData] = await Promise.all([
        fetchEvaluations(),
        fetchActivities(),
      ]);

      setEvaluations(evaluationsData);
      setActivities(activitiesData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    signOut(auth);
  };

  const openNewActivityEditor = () => {
    setIsEditorOpen(true);
    setIsNewActivity(true);
    setEditingActivityId('');
    setEditorError('');
    setEditorData(createActivityDraft(`actividad-${Date.now()}`));
  };

  const openEditActivityEditor = (activity) => {
    const scheduleDurationMinutes = getScheduleDurationMinutes(activity.starts_at, activity.ends_at);

    setIsEditorOpen(true);
    setIsNewActivity(false);
    setEditingActivityId(activity.activity_id);
    setEditorError('');
    setEditorData({
      activity_id: activity.activity_id,
      activity_name: activity.activity_name || '',
      description: activity.description || '',
      starts_at: activity.starts_at || null,
      ends_at: activity.ends_at || null,
      is_active: activity.is_active ?? true,
      time_limit_minutes: scheduleDurationMinutes || Number(activity.time_limit_minutes ?? 45),
      max_attempts: Number(activity.max_attempts ?? 1),
      total_points: Number(activity.total_points ?? 20),
      total_questions: Number(activity.total_questions ?? 10),
      questions: normalizeQuestions(activity.questions, activity.total_points),
    });
  };

  const closeEditor = () => {
    setIsEditorOpen(false);
    setIsNewActivity(false);
    setEditingActivityId('');
    setEditorError('');
  };

  const updateEditorField = (field, value) => {
    setEditorData((prev) => {
      const next = { ...prev, [field]: value };

      if (field === 'starts_at' || field === 'ends_at') {
        next.time_limit_minutes = getScheduleDurationMinutes(next.starts_at, next.ends_at);
      }

      return next;
    });
  };

  const updateQuestion = (questionIndex, updater) => {
    setEditorData((prev) => {
      const questions = [...prev.questions];
      questions[questionIndex] = updater(questions[questionIndex]);
      return {
        ...prev,
        questions,
        total_questions: questions.length,
      };
    });
  };

  const addQuestion = (type = 'single') => {
    setEditorData((prev) => {
      const questions = [...prev.questions, createDefaultQuestion(prev.questions.length, type)];
      return { ...prev, questions, total_questions: questions.length };
    });
  };

  const removeQuestion = (questionIndex) => {
    setEditorData((prev) => {
      const questions = prev.questions.filter((_, index) => index !== questionIndex)
        .map((question, index) => ({ ...question, id: `q${index + 1}` }));
      return { ...prev, questions, total_questions: questions.length };
    });
  };

  const changeQuestionType = (questionIndex, newType) => {
    updateQuestion(questionIndex, (question) => {
      if (newType === 'text') {
        return {
          ...question,
          type: 'text',
          options: [],
          accepted_answers: question.accepted_answers?.length ? question.accepted_answers : ['respuesta'],
        };
      }

      return {
        ...question,
        type: newType,
        options: question.options?.length
          ? question.options
          : [
            { id: 'a', text: 'Opción A', is_correct: true },
            { id: 'b', text: 'Opción B', is_correct: false },
          ],
        accepted_answers: [],
      };
    });
  };

  const addOption = (questionIndex) => {
    updateQuestion(questionIndex, (question) => {
      const options = [...(question.options || [])];
      const nextOptionId = String.fromCharCode(97 + options.length);
      options.push({ id: nextOptionId, text: `Opción ${options.length + 1}`, is_correct: false });
      return { ...question, options };
    });
  };

  const removeOption = (questionIndex, optionIndex) => {
    updateQuestion(questionIndex, (question) => {
      const options = (question.options || [])
        .filter((_, idx) => idx !== optionIndex)
        .map((option, idx) => ({ ...option, id: String.fromCharCode(97 + idx) }));
      return { ...question, options };
    });
  };

  const updateOptionText = (questionIndex, optionIndex, text) => {
    updateQuestion(questionIndex, (question) => {
      const options = [...(question.options || [])];
      options[optionIndex] = { ...options[optionIndex], text };
      return { ...question, options };
    });
  };

  const toggleOptionCorrect = (questionIndex, optionIndex) => {
    updateQuestion(questionIndex, (question) => {
      const options = [...(question.options || [])];

      if (question.type === 'single') {
        const updated = options.map((option, idx) => ({ ...option, is_correct: idx === optionIndex }));
        return { ...question, options: updated };
      }

      options[optionIndex] = {
        ...options[optionIndex],
        is_correct: !options[optionIndex].is_correct,
      };

      return { ...question, options };
    });
  };

  const setAcceptedAnswers = (questionIndex, value) => {
    const acceptedAnswers = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    updateQuestion(questionIndex, (question) => ({
      ...question,
      accepted_answers: acceptedAnswers,
    }));
  };

  const validateEditor = () => {
    if (!editorData.activity_id?.trim()) return 'Debes definir un ID único para la actividad.';
    if (!editorData.activity_name?.trim()) return 'Debes definir el nombre de la actividad.';
    if (!Number.isFinite(Number(editorData.max_attempts)) || Number(editorData.max_attempts) <= 0) {
      return 'El máximo de intentos debe ser mayor a 0.';
    }
    if (!Number.isFinite(Number(editorData.total_points)) || Number(editorData.total_points) <= 0) {
      return 'Los puntos totales deben ser mayor a 0.';
    }
    if (!editorData.starts_at || !editorData.ends_at) {
      return 'Debes definir hora de inicio y hora de cierre para la actividad.';
    }
    if (new Date(editorData.starts_at).getTime() >= new Date(editorData.ends_at).getTime()) {
      return 'La hora de cierre debe ser mayor a la hora de inicio.';
    }

    if (getScheduleDurationMinutes(editorData.starts_at, editorData.ends_at) <= 0) {
      return 'No se pudo calcular el tiempo límite desde la hora de inicio y cierre.';
    }

    if (!Array.isArray(editorData.questions) || editorData.questions.length === 0) {
      return 'La actividad debe tener al menos 1 pregunta.';
    }

    for (let i = 0; i < editorData.questions.length; i += 1) {
      const question = editorData.questions[i];
      if (!question.text?.trim()) return `La pregunta ${i + 1} no tiene enunciado.`;
      if (!Number.isFinite(Number(question.points)) || Number(question.points) <= 0) {
        return `La pregunta ${i + 1} debe tener puntaje mayor a 0.`;
      }

      if (question.type === 'text') {
        if (!Array.isArray(question.accepted_answers) || question.accepted_answers.length === 0) {
          return `La pregunta ${i + 1} (texto) debe tener respuestas válidas.`;
        }
      } else {
        if (!Array.isArray(question.options) || question.options.length < 2) {
          return `La pregunta ${i + 1} debe tener al menos 2 opciones.`;
        }

        const correctCount = question.options.filter((option) => option.is_correct).length;
        if (question.type === 'single' && correctCount !== 1) {
          return `La pregunta ${i + 1} (única) debe tener exactamente 1 opción correcta.`;
        }

        if (question.type === 'multiple' && correctCount < 1) {
          return `La pregunta ${i + 1} (múltiple) debe tener al menos 1 opción correcta.`;
        }
      }
    }

    return null;
  };

  const saveEditor = async () => {
    const validationError = validateEditor();
    if (validationError) {
      setEditorError(validationError);
      return;
    }

    setSaving(true);
    setEditorError('');

    const calculatedTimeLimitMinutes = getScheduleDurationMinutes(editorData.starts_at, editorData.ends_at);

    const payload = {
      activity_id: editorData.activity_id.trim(),
      activity_name: editorData.activity_name.trim(),
      description: editorData.description?.trim() || '',
      starts_at: editorData.starts_at,
      ends_at: editorData.ends_at,
      is_active: Boolean(editorData.is_active),
      time_limit_minutes: calculatedTimeLimitMinutes,
      max_attempts: Number(editorData.max_attempts),
      total_points: Number(editorData.total_points),
      total_questions: editorData.questions.length,
      questions: editorData.questions.map((question, index) => ({
        ...question,
        id: `q${index + 1}`,
      })),
      updated_at: new Date().toISOString(),
    };

    try {
      let result;

      if (isNewActivity) {
        result = await supabase.from('activities').insert([payload]);
      } else {
        result = await supabase
          .from('activities')
          .update(payload)
          .eq('activity_id', editingActivityId);
      }

      if (result.error) throw result.error;

      await loadDashboardData();
      closeEditor();
    } catch (error) {
      console.error('Error al guardar actividad:', error);
      setEditorError(`No se pudo guardar: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  const filtered = evaluations.filter((evaluation) =>
    evaluation.student_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    evaluation.student_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    evaluation.activity_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    evaluation.activity_id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getResolvedAt = (evaluation) => evaluation.submitted_at || evaluation.created_at;

  const uniqueStudents = new Set(evaluations.map((item) => item.student_email)).size;

  const scoreAverage = useMemo(() => {
    if (evaluations.length === 0) return '0.0';
    const sum = evaluations.reduce((acc, current) => acc + Number(current.score || 0), 0);
    return (sum / evaluations.length).toFixed(1);
  }, [evaluations]);

  const studentsByActivity = useMemo(() => {
    const activityMap = new Map();

    evaluations.forEach((evaluation) => {
      const activityId = evaluation.activity_id || 'sin-actividad';
      const activityName = evaluation.activity_name || activityId;
      const resolvedAt = getResolvedAt(evaluation);
      const resolvedAtMs = resolvedAt ? new Date(resolvedAt).getTime() : 0;
      const studentKey = (evaluation.student_email || `${evaluation.student_name || 'sin-nombre'}-${evaluation.id}`).toLowerCase();

      if (!activityMap.has(activityId)) {
        activityMap.set(activityId, {
          activityId,
          activityName,
          totalSubmissions: 0,
          studentsMap: new Map(),
        });
      }

      const currentActivity = activityMap.get(activityId);
      currentActivity.totalSubmissions += 1;

      const previousStudent = currentActivity.studentsMap.get(studentKey);

      if (!previousStudent || resolvedAtMs > previousStudent.resolvedAtMs) {
        currentActivity.studentsMap.set(studentKey, {
          studentName: evaluation.student_name || 'Sin nombre',
          studentEmail: evaluation.student_email || 'Sin correo',
          score: Number(evaluation.score || 0),
          totalPoints: Number(evaluation.total_points || 20),
          attempt: evaluation.attempt_number || 1,
          resolvedAt,
          resolvedAtMs,
        });
      }
    });

    return Array.from(activityMap.values())
      .map((activity) => ({
        activityId: activity.activityId,
        activityName: activity.activityName,
        totalSubmissions: activity.totalSubmissions,
        students: Array.from(activity.studentsMap.values()).sort((a, b) =>
          a.studentName.localeCompare(b.studentName, 'es', { sensitivity: 'base' })
        ),
      }))
      .sort((a, b) => {
        if (b.students.length !== a.students.length) {
          return b.students.length - a.students.length;
        }

        return a.activityName.localeCompare(b.activityName, 'es', { sensitivity: 'base' });
      });
  }, [evaluations]);

  const formatDateTime = (value) => {
    if (!value) return 'Sin fecha';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Sin fecha';
    return date.toLocaleString('es-PE');
  };

  const formatDuration = (secondsValue) => {
    const seconds = Number(secondsValue);
    if (!Number.isFinite(seconds) || seconds < 0) return 'No registrado';

    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  const openAnswersViewer = (evaluation) => {
    setSelectedEvaluation(evaluation);
  };

  const closeAnswersViewer = () => {
    setSelectedEvaluation(null);
  };

  const selectedEvaluationAnswers = useMemo(() => {
    if (!selectedEvaluation) return [];

    const parsedAnswers = parseAnswersPayload(selectedEvaluation.answers);

    return Object.entries(parsedAnswers)
      .map(([questionId, detail]) => ({
        questionId,
        ...(detail && typeof detail === 'object' && !Array.isArray(detail) ? detail : {}),
      }))
      .sort((a, b) => compareQuestionIds(a.questionId, b.questionId));
  }, [selectedEvaluation]);

  const handleExportExcel = () => {
    if (evaluations.length === 0) {
      toast.error('No hay datos para exportar.');
      return;
    }

    const rows = evaluations.map((item, index) => {
      const resolvedAt = getResolvedAt(item);
      const score = Number(item.score || 0);
      const totalPoints = Number(item.total_points || 20);

      return {
        '#': index + 1,
        'Estudiante': item.student_name || 'Sin nombre',
        'Correo': item.student_email || 'Sin correo',
        'Actividad': item.activity_name || item.activity_id || 'Sin actividad',
        'Nota': `${score}/${totalPoints}`,
        'Intento': item.attempt_number || 1,
        'Fecha y hora de resolución': formatDateTime(resolvedAt),
        'Tiempo empleado (min:seg)': formatDuration(item.time_spent_seconds),
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 5 },
      { wch: 28 },
      { wch: 34 },
      { wch: 30 },
      { wch: 12 },
      { wch: 10 },
      { wch: 25 },
      { wch: 20 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Reporte');

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    XLSX.writeFile(workbook, `reporte_estudiantes_${timestamp}.xlsx`);
    toast.success('Reporte Excel descargado correctamente.');
  };

  return (
    <div className="min-h-screen bg-slate-900 p-6 flex flex-col">
      <nav className="w-full flex justify-between items-center bg-slate-800/50 backdrop-blur border border-slate-700/50 rounded-2xl px-6 py-4 mb-8 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="bg-primary-500/20 p-2 rounded-xl border border-primary-500/30">
            <GraduationCap className="w-6 h-6 text-primary-400" />
          </div>
          <div>
            <h2 className="text-white font-bold text-lg">Panel de Tutor</h2>
            <p className="text-xs text-primary-400">{auth.currentUser?.email || 'Tutor autorizado'}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="text-slate-400 hover:text-white flex items-center gap-2 transition-colors px-3 py-2 rounded-lg hover:bg-slate-700"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </nav>

      <main className="flex-1 w-full flex flex-col gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="glass p-6 rounded-2xl flex items-center gap-4">
            <div className="p-4 bg-primary-500/10 rounded-xl">
              <BookOpen className="w-8 h-8 text-primary-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Actividades Publicadas</p>
              <h3 className="text-3xl font-bold text-white">{activities.length}</h3>
            </div>
          </div>

          <div className="glass p-6 rounded-2xl flex items-center gap-4">
            <div className="p-4 bg-blue-500/10 rounded-xl">
              <Activity className="w-8 h-8 text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Envíos Registrados</p>
              <h3 className="text-3xl font-bold text-white">{evaluations.length}</h3>
            </div>
          </div>

          <div className="glass p-6 rounded-2xl flex items-center gap-4">
            <div className="p-4 bg-green-500/10 rounded-xl">
              <Users className="w-8 h-8 text-green-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Estudiantes con Envío</p>
              <h3 className="text-3xl font-bold text-white">{uniqueStudents}</h3>
            </div>
          </div>

          <div className="glass p-6 rounded-2xl flex items-center gap-4 sm:col-span-2 lg:col-span-3">
            <div className="p-4 bg-emerald-500/10 rounded-xl">
              <Activity className="w-8 h-8 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-400">Promedio General</p>
              <h3 className="text-3xl font-bold text-white">{scoreAverage}/20</h3>
            </div>
          </div>
        </div>

        <div className="glass rounded-2xl border border-slate-700/50 overflow-hidden">
          <div className="p-6 border-b border-slate-700/50 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h3 className="text-xl font-bold text-white">Gestión de Actividades</h3>
              <p className="text-sm text-slate-400 mt-1">
                Desde aquí puedes editar nombre, tiempo, intentos, puntaje y preguntas (única, múltiple y texto).
              </p>
            </div>

            <button
              onClick={openNewActivityEditor}
              className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nueva actividad
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {loading ? (
              <div className="md:col-span-2 xl:col-span-3 text-slate-400">Cargando actividades...</div>
            ) : activities.length === 0 ? (
              <div className="md:col-span-2 xl:col-span-3 text-slate-400">No se encontraron actividades publicadas.</div>
            ) : (
              activities.map((activity) => {
                const activitySubmissions = evaluations.filter((ev) => ev.activity_id === activity.activity_id);
                const average =
                  activitySubmissions.length > 0
                    ? (activitySubmissions.reduce((acc, row) => acc + Number(row.score || 0), 0) / activitySubmissions.length).toFixed(1)
                    : '0.0';
                const activityDurationMinutes = getScheduleDurationMinutes(activity.starts_at, activity.ends_at) || activity.time_limit_minutes;

                return (
                  <div key={activity.activity_id} className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h4 className="text-white font-semibold">{activity.activity_name || activity.activity_id}</h4>
                      <span className={`text-[11px] px-2 py-1 rounded-full border ${activity.is_active ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' : 'bg-slate-700/80 text-slate-300 border-slate-600'}`}>
                        {activity.is_active ? 'Activa' : 'Inactiva'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 mb-3 line-clamp-2">
                      {activity.description || 'Sin descripción registrada.'}
                    </p>

                    <div className="flex flex-wrap gap-2 text-xs mb-3">
                      <span className="px-2 py-1 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
                        ID: {activity.activity_id}
                      </span>
                      <span className="px-2 py-1 rounded-full bg-violet-500/10 text-violet-300 border border-violet-500/20">
                        Preguntas: {activity.total_questions ?? activity.questions?.length ?? 0}
                      </span>
                      <span className="px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        Envíos: {activitySubmissions.length}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400 mb-4">
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{activityDurationMinutes ?? '-'} min</span>
                      <span>Promedio: {average}/20</span>
                    </div>

                    <p className="text-[11px] text-slate-500 mb-4">
                      Ventana: {activity.starts_at ? new Date(activity.starts_at).toLocaleString('es-PE') : 'Sin inicio'} - {activity.ends_at ? new Date(activity.ends_at).toLocaleString('es-PE') : 'Sin cierre'}
                    </p>

                    <button
                      onClick={() => openEditActivityEditor(activity)}
                      className="w-full inline-flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-sm transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                      Editar actividad
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="glass rounded-2xl border border-slate-700/50 overflow-hidden">
          <div className="p-6 border-b border-slate-700/50">
            <h3 className="text-xl font-bold text-white">Listado por Actividad</h3>
            <p className="text-sm text-slate-400 mt-1">
              Aqui puedes ver por cada actividad que estudiantes respondieron, su ultima nota e instante de resolucion.
            </p>
          </div>

          {loading ? (
            <div className="p-6 text-slate-400">Cargando listado de estudiantes por actividad...</div>
          ) : studentsByActivity.length === 0 ? (
            <div className="p-6 text-slate-400">Aun no hay respuestas registradas para mostrar por actividad.</div>
          ) : (
            <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-4">
              {studentsByActivity.map((activity) => (
                <article key={activity.activityId} className="bg-slate-800/55 border border-slate-700/60 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h4 className="text-white font-semibold">{activity.activityName}</h4>
                      <p className="text-xs text-slate-400">ID: {activity.activityId}</p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-emerald-300">{activity.students.length} estudiante(s)</p>
                      <p className="text-xs text-slate-400">{activity.totalSubmissions} envio(s)</p>
                    </div>
                  </div>

                  <div className="border border-slate-700/60 rounded-lg overflow-hidden max-h-72 overflow-y-auto">
                    {activity.students.map((student, index) => (
                      <div
                        key={`${activity.activityId}-${student.studentEmail}-${index}`}
                        className="px-3 py-2.5 border-t first:border-t-0 border-slate-700/60 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm text-white font-medium">{student.studentName}</p>
                          <p className="text-xs text-slate-400">{student.studentEmail}</p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={`text-sm font-semibold ${student.score >= 13 ? 'text-emerald-300' : 'text-rose-300'}`}>
                            {student.score}/{student.totalPoints}
                          </p>
                          <p className="text-[11px] text-slate-400">Intento {student.attempt}</p>
                          <p className="text-[11px] text-slate-500">{formatDateTime(student.resolvedAt)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {isEditorOpen && (
          <div className="glass rounded-2xl border border-slate-700/50 overflow-hidden">
            <div className="p-6 border-b border-slate-700/50 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {isNewActivity ? 'Crear actividad' : `Editar actividad: ${editingActivityId}`}
                </h3>
                <p className="text-sm text-slate-400 mt-1">Aquí defines toda la evaluación: tiempo, intentos, estado y banco de preguntas.</p>
              </div>

              <button
                onClick={closeEditor}
                className="inline-flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-sm transition-colors"
              >
                <X className="w-4 h-4" />
                Cerrar
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 border-b border-slate-700/50">
              <div>
                <label className="text-xs text-slate-400">ID de actividad</label>
                <input
                  value={editorData.activity_id}
                  onChange={(event) => updateEditorField('activity_id', event.target.value.toLowerCase().trim())}
                  disabled={!isNewActivity}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Nombre de actividad</label>
                <input
                  value={editorData.activity_name}
                  onChange={(event) => updateEditorField('activity_name', event.target.value)}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs text-slate-400">Descripción</label>
                <textarea
                  rows={2}
                  value={editorData.description}
                  onChange={(event) => updateEditorField('description', event.target.value)}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Hora de inicio</label>
                <input
                  type="datetime-local"
                  value={toDateTimeLocalValue(editorData.starts_at)}
                  onChange={(event) => updateEditorField('starts_at', fromDateTimeLocalValue(event.target.value))}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Hora de cierre</label>
                <input
                  type="datetime-local"
                  value={toDateTimeLocalValue(editorData.ends_at)}
                  onChange={(event) => updateEditorField('ends_at', fromDateTimeLocalValue(event.target.value))}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Tiempo límite (min)</label>
                <input
                  type="number"
                  min="1"
                  value={editorData.time_limit_minutes}
                  disabled
                  readOnly
                  className="mt-1 w-full bg-slate-800/70 border border-slate-600 rounded-lg px-3 py-2 text-slate-300 disabled:cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-500 mt-1">Se calcula automáticamente según inicio y cierre.</p>
              </div>

              <div>
                <label className="text-xs text-slate-400">Máximo de intentos</label>
                <input
                  type="number"
                  min="1"
                  value={editorData.max_attempts}
                  onChange={(event) => updateEditorField('max_attempts', Number(event.target.value || 0))}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Puntaje total</label>
                <input
                  type="number"
                  min="1"
                  value={editorData.total_points}
                  onChange={(event) => updateEditorField('total_points', Number(event.target.value || 0))}
                  className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Estado</label>
                <div className="mt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-white">
                    <input
                      type="checkbox"
                      checked={editorData.is_active}
                      onChange={(event) => updateEditorField('is_active', event.target.checked)}
                    />
                    Actividad activa (visible para estudiantes)
                  </label>
                </div>
              </div>
            </div>

            <div className="p-6 border-b border-slate-700/50">
              <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
                <h4 className="text-lg font-semibold text-white flex items-center gap-2">
                  <FileQuestion className="w-5 h-5 text-primary-400" />
                  Preguntas ({editorData.questions.length})
                </h4>

                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => addQuestion('single')}
                    className="bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-sm"
                  >
                    + Única
                  </button>
                  <button
                    onClick={() => addQuestion('multiple')}
                    className="bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-sm"
                  >
                    + Múltiple
                  </button>
                  <button
                    onClick={() => addQuestion('text')}
                    className="bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-sm"
                  >
                    + Texto
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {editorData.questions.map((question, questionIndex) => (
                  <div key={`${question.id}-${questionIndex}`} className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
                      <div className="md:col-span-2">
                        <label className="text-xs text-slate-400">Enunciado</label>
                        <input
                          value={question.text}
                          onChange={(event) => updateQuestion(questionIndex, (current) => ({ ...current, text: event.target.value }))}
                          className="mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-slate-400">Tipo</label>
                        <select
                          value={question.type}
                          onChange={(event) => changeQuestionType(questionIndex, event.target.value)}
                          className="mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
                        >
                          {QUESTION_TYPES.map((item) => (
                            <option key={item.value} value={item.value}>{item.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className="flex gap-2">
                        <div className="flex-1">
                          <label className="text-xs text-slate-400">Puntos</label>
                          <input
                            type="number"
                            min="1"
                            value={question.points}
                            onChange={(event) => updateQuestion(questionIndex, (current) => ({ ...current, points: Number(event.target.value || 0) }))}
                            className="mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
                          />
                        </div>

                        <button
                          onClick={() => removeQuestion(questionIndex)}
                          className="self-end bg-rose-600/80 hover:bg-rose-500 text-white p-2 rounded-lg"
                          title="Eliminar pregunta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {question.type === 'text' ? (
                      <div>
                        <label className="text-xs text-slate-400">Respuestas válidas (separadas por coma)</label>
                        <input
                          value={(question.accepted_answers || []).join(', ')}
                          onChange={(event) => setAcceptedAnswers(questionIndex, event.target.value)}
                          className="mt-1 w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-slate-400">Opciones</p>
                          <button
                            onClick={() => addOption(questionIndex)}
                            className="text-xs bg-slate-700 hover:bg-slate-600 text-white px-2 py-1 rounded"
                          >
                            + Opción
                          </button>
                        </div>

                        {(question.options || []).map((option, optionIndex) => (
                          <div key={`${question.id}-opt-${option.id}`} className="grid grid-cols-12 gap-2 items-center">
                            <div className="col-span-8">
                              <input
                                value={option.text}
                                onChange={(event) => updateOptionText(questionIndex, optionIndex, event.target.value)}
                                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"
                              />
                            </div>

                            <button
                              onClick={() => toggleOptionCorrect(questionIndex, optionIndex)}
                              className={`col-span-3 text-xs px-2 py-2 rounded-lg border ${option.is_correct ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-slate-800 text-slate-300 border-slate-600'}`}
                            >
                              Correcta
                            </button>

                            <button
                              onClick={() => removeOption(questionIndex, optionIndex)}
                              className="col-span-1 bg-rose-600/80 hover:bg-rose-500 text-white p-2 rounded-lg"
                              title="Eliminar opción"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 flex items-center justify-between gap-4 flex-wrap">
              <div>
                {editorError ? <p className="text-rose-300 text-sm">{editorError}</p> : <p className="text-slate-400 text-sm">Guarda para publicar cambios en la plataforma.</p>}
              </div>

              <button
                onClick={saveEditor}
                disabled={saving}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Guardando...' : 'Guardar actividad'}
              </button>
            </div>
          </div>
        )}

        <div className="glass rounded-2xl flex-1 flex flex-col overflow-hidden border border-slate-700/50">
          <div className="p-6 border-b border-slate-700/50 flex flex-col sm:flex-row justify-between items-center gap-4">
            <h3 className="text-xl font-bold text-white">Resultados de Alumnos</h3>

            <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                onClick={handleExportExcel}
                className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
              >
                <Download className="w-4 h-4" />
                Descargar Excel
              </button>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por nombre o correo..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-600 text-white text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block pl-10 p-2.5 placeholder-slate-400"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-300">
              <thead className="text-xs text-slate-400 uppercase bg-slate-800/50">
                <tr>
                  <th scope="col" className="px-6 py-4 font-medium">Estudiante</th>
                  <th scope="col" className="px-6 py-4 font-medium">Actividad</th>
                  <th scope="col" className="px-6 py-4 font-medium">Nota</th>
                  <th scope="col" className="px-6 py-4 font-medium">Intento</th>
                  <th scope="col" className="px-6 py-4 font-medium">Fecha</th>
                  <th scope="col" className="px-6 py-4 font-medium">Respuestas</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="6" className="px-6 py-8 text-center text-slate-400">Cargando datos...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan="6" className="px-6 py-8 text-center text-slate-400">No hay registros de evaluaciones.</td></tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="border-b border-slate-700/50 hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-white">{item.student_name}</div>
                        <div className="text-xs text-slate-400">{item.student_email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="bg-slate-700 text-slate-200 text-xs px-2.5 py-1 rounded-full border border-slate-600">
                          {item.activity_name || item.activity_id}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className={`font-bold text-lg ${Number(item.score) >= 13 ? 'text-green-400' : 'text-red-400'}`}>
                          {item.score}/{item.total_points || 20}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-300">{item.attempt_number || 1}</td>
                      <td className="px-6 py-4 text-slate-400">
                        {formatDateTime(getResolvedAt(item))}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => openAnswersViewer(item)}
                          className="inline-flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-xs font-medium transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Ver respuestas
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {selectedEvaluation && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-5xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-5 border-b border-slate-700/60 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">Respuestas del estudiante</h3>
                <p className="text-sm text-slate-400 mt-1">
                  {selectedEvaluation.student_name || 'Sin nombre'} - {selectedEvaluation.student_email || 'Sin correo'}
                </p>

                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                    Actividad: {selectedEvaluation.activity_name || selectedEvaluation.activity_id || 'Sin actividad'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                    Nota: {selectedEvaluation.score}/{selectedEvaluation.total_points || 20}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/30">
                    Intento: {selectedEvaluation.attempt_number || 1}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-300 border border-violet-500/30">
                    Fecha: {formatDateTime(getResolvedAt(selectedEvaluation))}
                  </span>
                </div>
              </div>

              <button
                onClick={closeAnswersViewer}
                className="inline-flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-lg text-sm transition-colors"
              >
                <X className="w-4 h-4" />
                Cerrar
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {selectedEvaluationAnswers.length === 0 ? (
                <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 text-slate-300">
                  No se encontraron respuestas detalladas para este envio.
                </div>
              ) : (
                selectedEvaluationAnswers.map((answerDetail, index) => {
                  const answerStatus = answerDetail.is_correct === true
                    ? { label: 'Correcta', className: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' }
                    : answerDetail.is_correct === false
                      ? { label: 'Incorrecta', className: 'bg-rose-500/10 text-rose-300 border-rose-500/30' }
                      : { label: 'Sin calificar', className: 'bg-slate-700/80 text-slate-300 border-slate-600' };

                  return (
                    <article
                      key={`${selectedEvaluation.id}-${answerDetail.questionId}-${index}`}
                      className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <p className="text-xs text-slate-400">Pregunta {index + 1} ({answerDetail.questionId})</p>
                          <h4 className="text-sm font-semibold text-white mt-1">
                            {answerDetail.question_text || 'Sin enunciado registrado'}
                          </h4>
                        </div>

                        <span className={`text-xs px-2.5 py-1 rounded-full border ${answerStatus.className}`}>
                          {answerStatus.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                        <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-3">
                          <p className="text-[11px] uppercase tracking-wide text-slate-400">Tipo</p>
                          <p className="text-sm text-white mt-1">{getQuestionTypeLabel(answerDetail.question_type)}</p>
                        </div>

                        <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-3 md:col-span-2">
                          <p className="text-[11px] uppercase tracking-wide text-slate-400">Respuesta enviada</p>
                          <p className="text-sm text-white mt-1 wrap-break-word">{formatSelectedAnswer(answerDetail.selected_answer)}</p>
                        </div>

                        <div className="bg-slate-900/70 border border-slate-700/70 rounded-lg p-3">
                          <p className="text-[11px] uppercase tracking-wide text-slate-400">Puntaje obtenido</p>
                          <p className="text-sm text-white mt-1">
                            {Number(answerDetail.earned_points || 0)}/{Number(answerDetail.max_points || 0)}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
