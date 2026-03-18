import { useNavigate } from 'react-router-dom';
import { GraduationCap, Users, BookOpen, ArrowRight } from 'lucide-react';

export default function RoleSelector({ user, onSelectRole }) {
  const navigate = useNavigate();

  const handleSelect = (role) => {
    onSelectRole(role);
    if (role === 'tutor') {
      navigate('/tutor');
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 px-4">
      {/* Decorative background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-primary-500/20 to-transparent rounded-full blur-3xl opacity-50"></div>
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-blue-500/20 to-transparent rounded-full blur-3xl opacity-50"></div>
      </div>

      <div className="z-10 w-full max-w-2xl flex flex-col items-center">
        {/* User info */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-primary-500/20 border border-primary-500/30 flex items-center justify-center overflow-hidden">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <span className="text-primary-400 font-bold text-lg">
                {user?.email?.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <h3 className="text-white font-semibold">{user?.displayName || 'Usuario'}</h3>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>

        <h1 className="text-3xl font-bold text-white mb-2 text-center">Selecciona tu Rol</h1>
        <p className="text-slate-400 mb-10 text-center text-sm">
          Tu cuenta tiene acceso dual. Elige cómo deseas ingresar al sistema.
        </p>

        {/* Role cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full">
          {/* Tutor card */}
          <button
            onClick={() => handleSelect('tutor')}
            className="group glass p-8 rounded-2xl flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:border-primary-500/50 hover:shadow-[0_0_30px_rgba(20,184,166,0.15)] border border-slate-700/50"
          >
            <div className="bg-primary-500/10 p-5 rounded-2xl mb-5 border border-primary-500/20 group-hover:bg-primary-500/20 transition-colors">
              <Users className="w-10 h-10 text-primary-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Tutor</h2>
            <p className="text-sm text-slate-400 mb-6">
              Accede al panel de administración para ver las calificaciones y resultados de los alumnos.
            </p>
            <div className="flex items-center gap-2 text-primary-400 text-sm font-medium group-hover:gap-3 transition-all">
              <span>Ingresar como Tutor</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>

          {/* Student card */}
          <button
            onClick={() => handleSelect('student')}
            className="group glass p-8 rounded-2xl flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] border border-slate-700/50"
          >
            <div className="bg-blue-500/10 p-5 rounded-2xl mb-5 border border-blue-500/20 group-hover:bg-blue-500/20 transition-colors">
              <BookOpen className="w-10 h-10 text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Estudiante</h2>
            <p className="text-sm text-slate-400 mb-6">
              Accede como alumno para realizar las evaluaciones del curso asignado.
            </p>
            <div className="flex items-center gap-2 text-blue-400 text-sm font-medium group-hover:gap-3 transition-all">
              <span>Ingresar como Estudiante</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
