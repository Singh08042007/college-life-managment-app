import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Loader2,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  ShieldCheck,
  Check,
  X,
} from 'lucide-react';
import ThemeSelector from './ThemeSelector';
import {
  signInSchema,
  signUpSchema,
  checkPasswordStrength,
  getFirstZodError,
} from '@/lib/validation';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

const AuthPage = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    confirmPassword: '',
  });
  const navigate = useNavigate();

  useEffect(() => {
    if (lockoutSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setLockoutSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSecondsLeft]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const passwordStrength = checkPasswordStrength(formData.password);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSecondsLeft > 0) {
      toast.error(`Too many failed attempts. Please wait ${lockoutSecondsLeft}s.`);
      return;
    }

    const parsed = signInSchema.safeParse({
      email: formData.email,
      password: formData.password,
    });
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        if (nextFailed >= MAX_FAILED_ATTEMPTS) {
          setLockoutSecondsLeft(LOCKOUT_SECONDS);
          setFailedAttempts(0);
          toast.error(`Too many failed attempts. Sign in locked for ${LOCKOUT_SECONDS}s.`);
        } else if (error.message.toLowerCase().includes('rate')) {
          toast.error('Too many requests. Please wait a moment before trying again.');
        } else {
          toast.error('Invalid email or password. Please try again.');
        }
      } else {
        setFailedAttempts(0);
        toast.success('Welcome back to Campus Nexus!');
        navigate('/');
      }
    } catch {
      toast.error('Unable to reach authentication service. Check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = signUpSchema.safeParse({
      fullName: formData.fullName,
      email: formData.email,
      password: formData.password,
      confirmPassword: formData.confirmPassword,
    });
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            full_name: parsed.data.fullName,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes('rate')) {
          toast.error('Too many signup requests. Please wait a moment.');
        } else {
          toast.error('Unable to create account. Verify your email or try signing in.');
        }
      } else {
        toast.success('Account created! Please check your email to confirm your account.');
        navigate('/');
      }
    } catch {
      toast.error('An unexpected signup error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailCheck = signInSchema.shape.email.safeParse(resetEmail);
    if (!emailCheck.success) {
      toast.error(emailCheck.error.issues[0]?.message || 'Enter a valid email address');
      return;
    }

    setIsResetting(true);
    try {
      await supabase.auth.resetPasswordForEmail(emailCheck.data, {
        redirectTo: `${window.location.origin}/`,
      });
      toast.success('If an account exists for that email, a reset link has been sent.');
      setForgotOpen(false);
      setResetEmail('');
    } catch {
      toast.error('Unable to send reset request right now.');
    } finally {
      setIsResetting(false);
    }
  };

  const strengthColors = [
    'bg-slate-200 dark:bg-slate-700',
    'bg-red-500',
    'bg-amber-500',
    'bg-indigo-500',
    'bg-emerald-500',
  ];

  return (
    <div className="relative min-h-[100dvh] w-full bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center py-8 px-3 sm:p-6 overflow-x-clip transition-colors duration-200">
      {/* Subtle Theme Toggle */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeSelector />
      </div>

      {/* Subtle Ambient Light-Theme & Dark-Theme Accents */}
      <div className="absolute -top-24 -left-24 w-80 h-80 bg-indigo-200/50 dark:bg-indigo-600/15 rounded-full blur-[110px] pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-blue-200/40 dark:bg-purple-600/15 rounded-full blur-[110px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center h-16 w-16 bg-white rounded-2xl shadow-md ring-1 ring-slate-200/80 dark:ring-slate-700/80 p-1 overflow-hidden">
            <img
              src="/campus-nexus-logo.png"
              alt="Campus Nexus Logo"
              className="h-full w-full rounded-xl object-cover"
            />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Campus Nexus
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 flex items-center justify-center gap-1.5 font-medium">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              Your all-in-one smart student operating system
            </p>
          </div>
        </div>

        {/* Main Auth Card */}
        <Card className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-200/60 dark:shadow-black/40 rounded-2xl overflow-hidden">
          <CardHeader className="text-center pb-2 px-4 sm:px-6 pt-5 sm:pt-6">
            <CardTitle className="text-xl font-bold text-slate-900 dark:text-white">
              Welcome Student
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">
              Sign in or create an account to access your encrypted workspace
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 sm:p-6">
            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700/50">
                <TabsTrigger
                  value="signin"
                  className="rounded-lg text-slate-600 dark:text-slate-300 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-semibold text-xs sm:text-sm transition-all"
                >
                  Sign In
                </TabsTrigger>
                <TabsTrigger
                  value="signup"
                  className="rounded-lg text-slate-600 dark:text-slate-300 data-[state=active]:bg-indigo-600 data-[state=active]:text-white font-semibold text-xs sm:text-sm transition-all"
                >
                  Sign Up
                </TabsTrigger>
              </TabsList>

              {/* SIGN IN FORM */}
              <TabsContent value="signin">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-email" className="text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm">
                      College Email
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        id="signin-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="student@college.edu"
                        value={formData.email}
                        onChange={handleInputChange}
                        className="pl-10 h-10 sm:h-10 text-base sm:text-sm bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="signin-password" className="text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm">
                        Password
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(formData.email);
                          setForgotOpen(true);
                        }}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        id="signin-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={handleInputChange}
                        className="pl-10 pr-10 h-10 text-base sm:text-sm bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md shadow-indigo-600/20 rounded-xl transition-all duration-200"
                    disabled={isLoading || lockoutSecondsLeft > 0}
                  >
                    {lockoutSecondsLeft > 0 ? (
                      `Locked (${lockoutSecondsLeft}s)`
                    ) : isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      'Sign In to Campus'
                    )}
                  </Button>
                </form>
              </TabsContent>

              {/* SIGN UP FORM */}
              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name" className="text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm">
                      Full Name
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        id="signup-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="Alex Morgan"
                        value={formData.fullName}
                        onChange={handleInputChange}
                        className="pl-10 h-10 text-base sm:text-sm bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email" className="text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm">
                      College Email
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        id="signup-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="student@college.edu"
                        value={formData.email}
                        onChange={handleInputChange}
                        className="pl-10 h-10 text-base sm:text-sm bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password" className="text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm">
                      Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        id="signup-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="8+ chars, upper, lower, number, symbol"
                        value={formData.password}
                        onChange={handleInputChange}
                        className="pl-10 pr-10 h-10 text-base sm:text-sm bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {/* Live Password Strength Meter */}
                    {formData.password.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4].map((level) => (
                            <div
                              key={level}
                              className={`h-1.5 flex-1 rounded-full transition-colors ${
                                passwordStrength.score >= level
                                  ? strengthColors[passwordStrength.score]
                                  : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                            />
                          ))}
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1.5">
                            {passwordStrength.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1">
                            {passwordStrength.checks.minLength ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <X className="h-3 w-3 text-slate-400" />
                            )}
                            8+ characters
                          </span>
                          <span className="flex items-center gap-1">
                            {passwordStrength.checks.hasUpper && passwordStrength.checks.hasLower ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <X className="h-3 w-3 text-slate-400" />
                            )}
                            Upper & lowercase
                          </span>
                          <span className="flex items-center gap-1">
                            {passwordStrength.checks.hasNumber ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <X className="h-3 w-3 text-slate-400" />
                            )}
                            Number
                          </span>
                          <span className="flex items-center gap-1">
                            {passwordStrength.checks.hasSpecial ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <X className="h-3 w-3 text-slate-400" />
                            )}
                            Special symbol
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirm-password" className="text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm">
                      Confirm Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <Input
                        id="confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        value={formData.confirmPassword}
                        onChange={handleInputChange}
                        className="pl-10 pr-10 h-10 text-base sm:text-sm bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 rounded-xl"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md shadow-indigo-600/20 rounded-xl transition-all duration-200"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating Account...
                      </>
                    ) : (
                      'Create Free Account'
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Security Badge */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium text-center">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Secured with PKCE Auth & AES-256-GCM Field Encryption</span>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Reset Password
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Enter your college email to receive a password reset link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotPassword} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="reset-email" className="text-xs font-medium">
                Email Address
              </Label>
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="student@college.edu"
                className="h-10 text-base sm:text-sm rounded-xl"
                required
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={isResetting}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
              >
                {isResetting ? 'Sending...' : 'Send Reset Link'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setForgotOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AuthPage;
