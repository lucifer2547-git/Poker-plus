import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { checkPost } from '../../utils/contentFilter';
import { api } from '../../lib/api.ts';
import { nav } from '../../lib/router.ts';
import { Bar, toast } from '../../record/ui.tsx';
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
    if ((type === 'discussion' || title.trim()) && title.trim().length < 3) { setError('标题至少 3 个字符'); return; }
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

  const count = (max, cur) => cur > max * 0.8 && <small>{cur}/{max}</small>; // 快写满才提示

  return (
    <main className="rec page">
      <Bar title={isEditing ? '编辑帖子' : '发起讨论'} onBack={onBack} right={<button className="btn pri btn-s" disabled={submitting} onClick={handleSubmit}>{submitting ? (isEditing ? '保存中…' : '发布中…') : isEditing ? '保存' : '发布'}</button>} />
      {error && <p className="err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      <input className="line" style={{ font: '600 23px/1.5 var(--song)', margin: '12px 0 20px' }} autoComplete="off" aria-label="标题" value={title} onChange={e => setTitle(e.target.value)} placeholder={type === 'discussion' ? '标题' : '标题，可以不填'} maxLength={100} />
      <textarea className="line" aria-label="正文" value={body} onChange={e => setBody(e.target.value)} placeholder={type === 'discussion' ? '想聊点什么？' : '补充说明，可以不填'} maxLength={5000} rows={10} />{count(5000, body.length)}
      <div className="field sec">
        <label htmlFor="cp-tag" className="sr-only">标签</label>
        {tags.length > 0 && <div className="picks">{tags.map(tag => <button key={tag} type="button" aria-label={`删掉标签 ${tag}`} onClick={() => removeTag(tag)} className="inline-flex items-center gap-1.5">#{tag}<X size={15} aria-hidden /></button>)}</div>}
        {tags.length < MAX_TAGS && <div className="mkf"><input id="cp-tag" autoCapitalize="none" autoCorrect="off" autoComplete="off" enterKeyHint="done" maxLength={20} value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && (e.preventDefault(), addTag())} placeholder="加标签" />{tagInput.trim() && <button type="button" className="btn" onClick={addTag}>添加</button>}</div>}
      </div>
    </main>
  );
}
