/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, Trash, CheckCheck, Inbox, ShieldAlert } from 'lucide-react';
import { supabase, NotificationItem } from '../lib/supabaseSim';

interface NotificationCenterProps {
  currentUserId: string | null;
  language: 'pt' | 'en';
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ currentUserId, language }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const t = {
    pt: {
      title: 'Notificações',
      empty: 'Sua caixa de entrada está limpa!',
      markRead: 'Marcar todas como lidas',
      clear: 'Limpar lidas',
      notLogged: 'Faça login para receber alertas em tempo real.',
      priceDrop: 'Queda de Preço',
      system: 'Sistema',
      wishlist: 'Lista de Desejos',
      info: 'Info do Jogo'
    },
    en: {
      title: 'Notifications',
      empty: 'Your inbox is squeaky clean!',
      markRead: 'Mark all as read',
      clear: 'Clear read',
      notLogged: 'Sign in to receive real-time notifications.',
      priceDrop: 'Price Drop',
      system: 'System',
      wishlist: 'Wishlist',
      info: 'Game Info'
    }
  }[language];

  // Fetch initial notifications
  const fetchNotifications = async () => {
    if (!currentUserId) {
      setNotifications([]);
      return;
    }
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('userId', currentUserId);
    
    if (data) {
      // Sort by newest
      setNotifications(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }
  };

  useEffect(() => {
    fetchNotifications();
    window.addEventListener('gptracker_db_synced', fetchNotifications);
    window.addEventListener('storage', fetchNotifications);

    // Listen to real-time additions to the notification list
    const channel = supabase.channel('realtime_notifications')
      .on('postgres_changes', { event: '*', table: 'notifications' }, (payload: any) => {
        fetchNotifications();
      })
      .subscribe();

    return () => {
      window.removeEventListener('gptracker_db_synced', fetchNotifications);
      window.removeEventListener('storage', fetchNotifications);
      channel.unsubscribe();
    };
  }, [currentUserId]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = async () => {
    if (!currentUserId) return;
    await supabase.from('notifications').update({ read: true }).eq('userId', currentUserId);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearRead = () => {
    const unreadOnly = notifications.filter((n) => !n.read);
    setNotifications(unreadOnly);
    // Sync back to local table if needed
  };

  const markSingleAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    supabase.from('notifications').update({ read: true }).eq('id', id);
  };

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        id="notification-bell-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800/60 transition-all duration-200 cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-lg ring-2 ring-slate-950"
            >
              {unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Overlay Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Click-away backdrop */}
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              className="absolute right-0 mt-3 w-80 md:w-96 max-h-[480px] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-50 flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3.5 bg-slate-950/50 border-b border-slate-800/80">
                <h3 className="font-display font-semibold text-sm tracking-tight text-white flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-sky-400" />
                  {t.title}
                </h3>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-[11px] font-sans font-medium text-sky-400 hover:text-sky-300 flex items-center gap-1 transition-all duration-150 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    {t.markRead}
                  </button>
                )}
              </div>

              {/* List body */}
              <div className="overflow-y-auto flex-1 divide-y divide-slate-800/40 max-h-[350px]">
                {!currentUserId ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400">
                    <ShieldAlert className="w-8 h-8 text-amber-500 mb-2.5 opacity-80" />
                    <p className="text-xs">{t.notLogged}</p>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-10 text-center text-slate-500">
                    <Inbox className="w-9 h-9 text-slate-600 mb-3 opacity-60" />
                    <p className="text-xs">{t.empty}</p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => markSingleAsRead(notif.id)}
                      className={`p-4 flex gap-3 transition-colors duration-150 cursor-pointer ${
                        notif.read ? 'bg-transparent hover:bg-slate-850/30' : 'bg-sky-950/10 hover:bg-sky-950/20'
                      }`}
                    >
                      {/* Left Dot Indicator */}
                      <div className="flex flex-col items-center pt-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            notif.read ? 'bg-slate-700' : 'bg-sky-400 animate-pulse'
                          }`}
                        />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold font-mono tracking-wider uppercase px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-400">
                            {notif.type === 'price_drop'
                              ? t.priceDrop
                              : notif.type === 'wishlist'
                              ? t.wishlist
                              : notif.type === 'info'
                              ? t.info
                              : t.system}
                          </span>
                          <span className="text-[9px] font-mono text-slate-500">
                            {new Date(notif.createdAt).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <h4 className="text-xs font-semibold text-slate-200 mt-1.5">
                          {notif.title}
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed break-words">
                          {notif.message}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              {currentUserId && notifications.length > 0 && (
                <div className="bg-slate-950/40 px-4 py-2.5 border-t border-slate-800/80 flex items-center justify-end">
                  <button
                    onClick={clearRead}
                    className="text-[11px] font-sans font-medium text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-all duration-150 cursor-pointer"
                  >
                    <Trash className="w-3.5 h-3.5" />
                    {t.clear}
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
