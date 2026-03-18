import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, githubProvider } from '../config/firebase';
import { Github, GraduationCap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { isAllowedEmail, isTutorEmail } from '../config/accessControl';

export default function Login() {
  const navigate = useNavigate();

  const handleGitHubLogin = async () => {
    try {
      const result = await signInWithPopup(auth, githubProvider);
      const userEmail = (result.user.email || '').toLowerCase();

      if (!isAllowedEmail(userEmail)) {
        await signOut(auth);
        toast.error('Tu correo no esta autorizado para ingresar a FUI-Laboratorios.');
        return;
      }

      if (isTutorEmail(userEmail)) {
        navigate('/select-role');
      } else {
        navigate('/dashboard');
      }
    } catch (error) {
      console.error('Error signing in with GitHub', error);
      toast.error(`Error al iniciar sesion: ${error.message}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 px-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-linear-to-br from-primary-500/20 to-transparent rounded-full blur-3xl opacity-50"></div>
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-linear-to-tl from-blue-500/20 to-transparent rounded-full blur-3xl opacity-50"></div>
      </div>

      <div className="z-10 w-full max-w-md glass p-10 rounded-2xl flex flex-col items-center">
        <div className="bg-primary-500/10 p-4 rounded-full mb-6">
          <GraduationCap className="w-12 h-12 text-primary-400" />
        </div>

        <h1 className="text-3xl font-bold text-white mb-2 text-center">FUI-Laboratorios</h1>
        <p className="text-slate-400 mb-8 text-center text-sm">
          Curso: Fundamentos de Redes Inalámbricas
        </p>

        <button
          onClick={handleGitHubLogin}
          className="w-full relative group overflow-hidden rounded-xl bg-slate-800 border border-slate-700 hover:border-slate-500 transition-all duration-300 px-6 py-4 flex items-center justify-center gap-3"
        >
          <div className="absolute inset-0 w-full h-full bg-linear-to-r from-slate-700 to-slate-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <Github className="w-6 h-6 text-white z-10" />
          <span className="text-white font-medium z-10 text-lg">Ingresar con GitHub</span>
        </button>

      </div>
    </div>
  );
}
