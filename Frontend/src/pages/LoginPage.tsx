import {useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import {toast} from 'sonner';
import {getHomeRouteForRole} from '@/src/components/layout/RouteGuards';
import {useAuth} from '@/src/hooks/useAuth';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {LanguageSwitcher} from '@/src/components/common/LanguageSwitcher';
import {parseApiError} from '@/src/lib/errorParser';
import type {Role} from '@/src/types';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Please enter a username / សូមបញ្ចូលឈ្មោះគណនី'),
  password: z.string().min(1, 'Please enter a password / សូមបញ្ចូលពាក្យសម្ងាត់'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function canRoleVisitPath(role: Role, path: string): boolean {
  if (path.startsWith('/admin')) return role === 'ADMIN';
  if (path.startsWith('/teacher')) return role === 'TEACHER';
  if (path.startsWith('/student')) return role === 'STUDENT';
  return path !== '/' && path !== '/dashboard';
}

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    username: 'yornthanon',
    password: '12345678',
    icon: ShieldCheck,
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200/80 hover:bg-indigo-100/80',
  },
  {
    role: 'Teacher',
    username: 'claire.bennett',
    password: 'teacher123',
    icon: UserCheck,
    color: 'text-emerald-700 bg-emerald-50 border-emerald-200/80 hover:bg-emerald-100/80',
  },
  {
    role: 'Student',
    username: 'liam.carter',
    password: 'student123',
    icon: GraduationCap,
    color: 'text-purple-700 bg-purple-50 border-purple-200/80 hover:bg-purple-100/80',
  },
];

export function LoginPage() {
  const {login} = useAuth();
  const {t} = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const from = (location.state as {from?: {pathname?: string}} | null)?.from?.pathname;

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {username: '', password: ''},
  });

  const onLoginSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      const signedInUser = await login(values.username, values.password);
      toast.success(t.auth.signedInSuccess);
      const target =
        from && canRoleVisitPath(signedInUser.role, from)
          ? from
          : getHomeRouteForRole(signedInUser.role);
      navigate(target, {replace: true});
    } catch (err) {
      const parsed = parseApiError(err, t.auth.invalidCredentials);
      setFormError(parsed.status === 401 ? t.auth.invalidCredentials : parsed.message);
    }
  };

  const handleQuickFill = (u: string, p: string) => {
    loginForm.setValue('username', u, {shouldValidate: true});
    loginForm.setValue('password', p, {shouldValidate: true});
    setFormError(null);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 px-4 sm:px-6 relative overflow-hidden">
      {/* Decorative background glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-indigo-100/40 via-indigo-50/20 to-transparent pointer-events-none blur-3xl -z-10" />

      {/* Language Switcher at Top Right */}
      <div className="absolute top-5 right-5 z-20">
        <LanguageSwitcher variant="login" />
      </div>

      <div className="mx-auto w-full max-w-md">
        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center gap-2 mb-8 text-center">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-600 to-indigo-500 text-white flex items-center justify-center shadow-md">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="text-left">
              <span className="font-display font-bold text-2xl tracking-tight text-slate-900 block leading-none">
                {t.brand.name}
              </span>
              <span className="text-[11px] font-semibold text-indigo-600 tracking-wide uppercase mt-1 block">
                ថ្នាក់ទី១ ដល់ទី១២
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2 max-w-xs">{t.brand.highSchoolSubtitle}</p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-7 sm:p-8 shadow-card hover:shadow-card-hover transition-shadow duration-200">
          <div className="border-b border-slate-100 pb-5">
            <h1 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              {t.auth.title}
            </h1>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">{t.auth.subtitle}</p>
          </div>

          <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {t.auth.usernameLabel}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  {...loginForm.register('username')}
                  placeholder={t.auth.usernamePlaceholder}
                  className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg shadow-2xs transition-all placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>
              {loginForm.formState.errors.username ? (
                <p className="mt-1 text-xs text-rose-600 font-medium">
                  {loginForm.formState.errors.username.message}
                </p>
              ) : null}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  {t.auth.passwordLabel}
                </label>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full pl-9 pr-10 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg shadow-2xs transition-all placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {loginForm.formState.errors.password ? (
                <p className="mt-1 text-xs text-rose-600 font-medium">
                  {loginForm.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={loginForm.formState.isSubmitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 rounded-lg shadow-xs transition-all duration-150 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none cursor-pointer mt-2"
            >
              {loginForm.formState.isSubmitting ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  {t.common.loggingIn}
                </>
              ) : (
                t.common.login
              )}
            </button>
          </form>

          {formError ? (
            <div
              role="alert"
              className="mt-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 leading-relaxed"
            >
              {formError}
            </div>
          ) : null}

          {import.meta.env.DEV && (
            <>
              {/* Quick Demo Switcher */}
              <div className="mt-7 pt-5 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  <span>{t.auth.demoAccounts}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const Icon = acc.icon;
                    return (
                      <button
                        key={acc.role}
                        type="button"
                        onClick={() => handleQuickFill(acc.username, acc.password)}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer ${acc.color}`}
                      >
                        <Icon className="w-4 h-4 mb-1" />
                        <span className="text-xs font-semibold leading-tight">{acc.role}</span>
                        <span className="text-[10px] opacity-75 font-mono">{acc.username}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <p className="text-center text-[11px] text-slate-400 mt-6">
          {t.auth.footerText}
        </p>
      </div>
    </div>
  );
}
