import {useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {GraduationCap, Lock, User} from 'lucide-react';
import {toast} from 'sonner';
import {getHomeRouteForRole} from '@/src/components/layout/RouteGuards';
import {useAuth} from '@/src/hooks/useAuth';
import {parseApiError} from '@/src/lib/errorParser';
import {km} from '@/src/lib/i18n/km';
import type {Role} from '@/src/types';

const loginSchema = z.object({
  username: z.string().trim().min(1, km.auth.usernameRequired),
  password: z.string().min(1, km.auth.passwordRequired),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function canRoleVisitPath(role: Role, path: string): boolean {
  if (path.startsWith('/admin')) return role === 'ADMIN';
  if (path.startsWith('/teacher')) return role === 'TEACHER';
  if (path.startsWith('/student')) return role === 'STUDENT';
  return path !== '/' && path !== '/dashboard';
}

export function LoginPage() {
  const {login} = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);

  const from = (location.state as {from?: {pathname?: string}} | null)?.from?.pathname;

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {username: '', password: ''},
  });

  const onLoginSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      const signedInUser = await login(values.username, values.password);
      toast.success(km.auth.signedInSuccess);
      const target =
        from && canRoleVisitPath(signedInUser.role, from)
          ? from
          : getHomeRouteForRole(signedInUser.role);
      navigate(target, {replace: true});
    } catch (err) {
      const parsed = parseApiError(err, km.auth.invalidCredentials);
      setFormError(parsed.status === 401 ? km.auth.invalidCredentials : parsed.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="flex flex-col items-center justify-center gap-2 mb-7 text-center">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#4F5DF5] text-white flex items-center justify-center shadow-xs">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-display font-bold text-2xl tracking-tight text-slate-900">
              {km.brand.name}
            </span>
          </div>
          <p className="text-xs text-slate-500">{km.brand.highSchoolSubtitle}</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-7 shadow-xs">
          <h1 className="font-display text-xl font-bold text-slate-900">{km.auth.title}</h1>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{km.auth.subtitle}</p>

          {formError ? (
            <div
              role="alert"
              className="mt-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
            >
              {formError}
            </div>
          ) : null}

          <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {km.auth.usernameLabel}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  {...loginForm.register('username')}
                  placeholder={km.auth.usernamePlaceholder}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                />
              </div>
              {loginForm.formState.errors.username ? (
                <p className="mt-1 text-xs text-red-600">
                  {loginForm.formState.errors.username.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {km.auth.passwordLabel}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  placeholder={km.auth.passwordPlaceholder}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                />
              </div>
              {loginForm.formState.errors.password ? (
                <p className="mt-1 text-xs text-red-600">
                  {loginForm.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={loginForm.formState.isSubmitting}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#4F5DF5] hover:bg-[#434EE4] rounded-lg transition-colors disabled:opacity-50"
            >
              {loginForm.formState.isSubmitting ? km.common.loggingIn : km.common.login}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
