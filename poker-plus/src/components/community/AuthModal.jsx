import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { here } from '../../lib/router.ts';
import { ls } from '../../lib/store.ts';

/**
 * 登录引导弹窗：未登录用户点击发帖/评论/点赞时弹出
 */
export default function AuthModal({ open, onClose, onNavigate }) {
  // 登录或注册完回到当前这一页
  const to = (screen) => { ls.set('pp_after', here()); onClose(); onNavigate({ screen }); };
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end"
        >
          <div className="absolute inset-0 bg-black/60" onClick={onClose} />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative w-full max-w-md mx-auto bg-gray-900 rounded-t-3xl px-6 pt-6 pb-10 border-t border-gray-700"
          >
            <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-gray-800">
              <X size={14} className="text-gray-400" />
            </button>

                        <h3 className="text-ink text-xl font-bold mb-1">登录后继续</h3>
            <p className="text-gray-400 text-sm mb-6">写好的内容会留着，登录后接着发</p>

            <div className="flex flex-col gap-3">
              <button onClick={() => to('register')} className="w-full py-3.5 rounded-full bg-blue-600 text-white font-bold text-base active:scale-95 transition-transform">注册新账号</button>
              <button onClick={() => to('login')} className="w-full py-3.5 rounded-full bg-gray-800 text-ink font-semibold text-base active:scale-95 transition-transform">已有账号，去登录</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
