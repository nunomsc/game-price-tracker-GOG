/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Lock, Mail, ArrowRight, UserPlus, LogIn, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabaseSim';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'pt' | 'en';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, language }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const t = {
    pt: {
      signInTitle: 'Acessar Conta',
      signUpTitle: 'Criar uma Conta',
      signInSub: 'Entre para salvar seus jogos favoritos na lista de desejos.',
      signUpSub: 'Cadastre-se para receber alertas de queda de preço e históricos.',
      emailLabel: 'Endereço de E-mail',
      pwdLabel: 'Senha Segura',
      signInBtn: 'Entrar Agora',
      signUpBtn: 'Criar Conta',
      switchSignUp: 'Não tem conta? Cadastre-se gratuitamente',
      switchSignIn: 'Já possui cadastro? Faça o login',
      errorHeading: 'Ocorreu um erro',
      defaultSuccess: 'Conta criada com sucesso!',
      loading: 'Processando...'
    },
    en: {
      signInTitle: 'Access Account',
      signUpTitle: 'Create an Account',
      signInSub: 'Sign in to save your favorite games to your wishlist.',
      signUpSub: 'Register to receive price drop alerts and trend history.',
      emailLabel: 'Email Address',
      pwdLabel: 'Secure Password',
      signInBtn: 'Sign In Now',
      signUpBtn: 'Create Account',
      switchSignUp: "Don't have an account? Sign up free",
      switchSignIn: 'Already registered? Log in here',
      errorHeading: 'An error occurred',
      defaultSuccess: 'Account created successfully!',
      loading: 'Processing...'
    }
  }[language];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setErrorMsg(error.message);
        } else {
          // Success
          onClose();
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setErrorMsg(error.message);
        } else {
          // Success
          onClose();
        }
      }
    } catch (err) {
      setErrorMsg('Ocorreu uma falha na conexão.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
          />

          {/* Modal Box */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 30 }}
            className="relative w-full max-w-md bg-slate-900 border border-slate-800/80 rounded-2xl shadow-2xl p-6 overflow-hidden z-10"
          >
            {/* Corner Decorative Lights */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Close button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/40 text-slate-400 hover:text-white hover:bg-slate-800 transition-all duration-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header Content */}
            <div className="text-center mt-2">
              <div className="mx-auto w-12 h-12 rounded-xl bg-sky-950/40 border border-sky-800/30 flex items-center justify-center mb-4">
                {isSignUp ? (
                  <UserPlus className="w-5 h-5 text-sky-400" />
                ) : (
                  <LogIn className="w-5 h-5 text-sky-400" />
                )}
              </div>
              <h2 className="font-display font-bold text-xl tracking-tight text-white">
                {isSignUp ? t.signUpTitle : t.signInTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-2 px-4 leading-relaxed">
                {isSignUp ? t.signUpSub : t.signInSub}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Error Callout */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-300 flex gap-2 text-xs"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block">{t.errorHeading}</span>
                      <span>{errorMsg}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-400 font-mono tracking-wide block">
                  {t.emailLabel}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    required
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-600 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/30 transition-all text-sm font-sans"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-400 font-mono tracking-wide block">
                  {t.pwdLabel}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-600 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/30 transition-all text-sm font-sans"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-500/10 hover:shadow-sky-500/20 active:scale-98 disabled:opacity-50"
              >
                {isLoading ? t.loading : isSignUp ? t.signUpBtn : t.signInBtn}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Toggle Signin/Signup */}
            <div className="mt-5 pt-4 border-t border-slate-800/40 text-center">
              <button
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setErrorMsg(null);
                }}
                className="text-xs text-sky-400 hover:text-sky-300 font-medium transition-all duration-150 cursor-pointer"
              >
                {isSignUp ? t.switchSignIn : t.switchSignUp}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
