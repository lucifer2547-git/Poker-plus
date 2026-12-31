import React, { useEffect, useState } from 'react';
import { ArrowLeft, X, Loader2 } from 'lucide-react';
import { checkPost } from '../../utils/contentFilter';
import { api } from '../../lib/api.ts';
import { nav } from '../../lib/router.ts';
import { toast } from '../../record/ui.tsx';
import { ls, uid } from '../../lib/store.ts';

const MAX_TAGS = 5;

export default function CreatePost({ onBack, onSuccess, initialData }) {

  // Edit mode: initialData.editPost contains the existing post object
  const editPost = initialData?.editPost || null;
  const isEditing = !!editPost;

  const type = editPost?.type || 'discussion';
  const [id] = useState(() => editPost?.id || ls.get('pp_talk', {})?.id || uid()); // 固定编号，网络重试或刷新重发都不会发两遍
  const kept = editPost && ls.get('pp_edit', null), draft = (kept?.id === id ? kept : editPost) || ls.get('pp_talk', {});
  const [title, setTitle]       = useState(draft.title || '');
  const [body, setBody]         = useState(draft.body || '');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags]         = useState(draft.tags || []);
  // 写到一半离开或登录过期，内容不丢
  useEffect(() => { if (editPost) ls.set('pp_edit', title !== editPost.title || body !== editPost.body || tags.join() !== (editPost.tags || []).join() ? { id, title, body, tags } : null); else ls.set('pp_talk', title || body || tags.length ? { id, title, body, tags } : null); }, [title, body, tags]);
  const [error, setError]       = useState('');
  const [submitting, setSubmitting] = useState(false);

  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, '');
    if (!t || tags.includes(t) || tags.length >= MAX_TAGS) return;
    setTags(prev => [...prev, t]);
    setTagInput('');
  };

  const removeTag = (tag) => setTags(prev => prev.filter(t => t !== tag));

  const handleSubmit = async () => {
    if (!title.trim()) { setError('请填写标题（至少 3 个字符）'); return; }
    if (title.length < 3) { setError('标题至少 3 个字符'); return; }
    if (type === 'discussion' && body.trim().length < 10) { setError('正文至少 10 个字符'); return; }

    // 内容过滤
    const check = checkPost({ title, body });
    if (!check.isClean) { setError(check.message); return; }

    setSubmitting(true); setError('');

    try {
      await api('POST', '/posts', { id, title, body, tags });
      ls.set(isEditing ? 'pp_edit' : 'pp_talk', null);
      onSuccess?.(id);
    } catch (err) {
      if (err.status === 401) { ls.set('pp_after', isEditing ? `/p/${id}` : '/talk'); nav('/login'); toast('登录已过期，重新登录后接着发'); return; }
      setError(err.message || (isEditing ? '保存失败，请稍后重试' : '发布失败，请稍后重试'));
    } finally {
      setSubmitting(false);
    }
  };

  const charCount = (max, cur) => (
    <span className={`text-[10px] ${cur > max * 0.9 ? 'text-amber-400' : 'text-gray-600'}`}>
      {cur}/{max}
    </span>
  );

  return (
    <div className="flex flex-col min-h-screen bg-felt-700 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-4">
        <button onClick={onBack} className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 active:scale-95 transition-transform">
          <ArrowLeft size={18} color="#222226" />
        </button>
        <h1 className="text-ink font-bold text-lg">{isEditing ? '编辑帖子' : '发起讨论'}</h1>
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className={`px-5 py-2 rounded-full font-bold text-sm transition-all active:scale-95 ${
            submitting ? 'bg-gray-800 text-gray-600' : 'bg-blue-600 text-white'
          }`}
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : (isEditing ? '保存' : '发布')}
        </button>
      </div>

      <div className="px-4 flex flex-col gap-4">
        {/* 标题 */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-gray-400 text-xs font-bold ">标题</label>
            {charCount(100, title.length)}
          </div>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="简短描述这手牌或讨论主题…"
            maxLength={100}
            className="w-full bg-gray-800 border border-gray-700 rounded-2xl px-4 py-3 text-ink text-sm focus:outline-none focus:border-blue-500 placeholder-gray-600"
          />
        </div>

        {/* 正文 */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-gray-400 text-xs font-bold ">
              正文{type === 'discussion' ? '（必填）' : '（选填）'}
            </label>
            {charCount(5000, body.length)}
          </div>
          <textarea
            value={body}
            onChange={e => setBody(e.target.value)}
            placeholder={type === 'discussion'
              ? '详细说说你的问题或想法…'
              : '补充描述这手牌的背景和你的思考…'
            }
            maxLength={5000}
            rows={6}
            className="w-full bg-gray-800 border border-gray-700 rounded-2xl px-4 py-3 text-ink text-sm focus:outline-none focus:border-blue-500 placeholder-gray-600 resize-none leading-relaxed"
          />
        </div>

        {/* 标签 */}
        <div>
          <label className="text-gray-400 text-xs font-bold  mb-1.5 block">
            标签（最多 {MAX_TAGS} 个）
          </label>
          <div className="flex flex-wrap gap-2 mb-2">
            {tags.map(tag => (
              <span key={tag} className="flex items-center gap-1 text-xs bg-gray-800 text-gray-300 px-3 py-1.5 rounded-full">
                #{tag}
                <button onClick={() => removeTag(tag)}>
                  <X size={11} className="text-gray-500 hover:text-ink" />
                </button>
              </span>
            ))}
          </div>
          {tags.length < MAX_TAGS && (
            <div className="flex gap-2">
              <input
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                placeholder="添加标签（回车确认）"
                className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-ink text-sm focus:outline-none focus:border-blue-500 placeholder-gray-600"
              />
              <button onClick={addTag} className="px-4 py-2 bg-gray-800 text-gray-400 rounded-xl text-sm font-bold">
                添加
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-blue-900 border border-blue-900 rounded-xl px-4 py-3">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}
