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

  const count = (max, cur) => cur > max * 0.8 && <small>{cur}/{max}</small>; // 快写满才提示

  return (
    <main className="rec page">
      <Bar title={isEditing ? '编辑帖子' : '发起讨论'} onBack={onBack} right={<button className="btn pri btn-s" disabled={submitting} onClick={handleSubmit}>{submitting ? (isEditing ? '保存中…' : '发布中…') : isEditing ? '保存' : '发布'}</button>} />
      {error && <p className="err" role="alert">{error}</p>}
      <label className="field"><span>标题</span><input autoComplete="off" value={title} onChange={e => setTitle(e.target.value)} placeholder="一句话说清想聊什么" maxLength={100} />{count(100, title.length)}</label>
      <label className="field"><span>正文{type !== 'discussion' && '（选填）'}</span><textarea value={body} onChange={e => setBody(e.target.value)} placeholder={type === 'discussion' ? '详细说说你的问题或想法…' : '补充这手牌的背景和你的思考…'} maxLength={5000} rows={7} />{count(5000, body.length)}</label>
      <div className="field">
        <label htmlFor="cp-tag" className="mute">标签（最多 {MAX_TAGS} 个，选填）</label>
        {tags.length > 0 && <div className="picks">{tags.map(tag => <button key={tag} type="button" aria-label={`删掉标签 ${tag}`} onClick={() => removeTag(tag)} className="inline-flex items-center gap-1.5">#{tag}<X size={15} aria-hidden /></button>)}</div>}
        {tags.length < MAX_TAGS && <div className="mkf"><input id="cp-tag" autoComplete="off" enterKeyHint="done" maxLength={20} value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && (e.preventDefault(), addTag())} placeholder="比如：翻牌圈" /><button type="button" className="btn" disabled={!tagInput.trim()} onClick={addTag}>添加</button></div>}
      </div>
    </main>
  );
}
