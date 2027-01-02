import React, { useState } from 'react';
import { api } from '../../lib/api.ts';
import { Sheet, toast } from '../../record/ui.tsx';

const REASONS = [['gambling_recruitment', '赌博招募 / 私局拉人'], ['spam', '垃圾广告'], ['harassment', '骚扰或攻击他人'], ['inappropriate', '不当内容'], ['other', '其他']];

export default function ReportModal({ open, onClose, targetType, targetId, onDone }) {
  const [reason, setReason] = useState(''), [detail, setDetail] = useState(''), [busy, setBusy] = useState(false);
  if (!open) return null;
  const submit = async () => {
    setBusy(true);
    try { await api('POST', '/reports', { type: targetType, id: targetId, reason, detail }); toast('已举报，你不会再看到它'); setReason(''); setDetail(''); onClose(); onDone?.(); }
    catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet title="举报内容" onClose={onClose}>
      <fieldset className="radios"><legend className="sr-only">举报原因</legend>{REASONS.map(([v, t]) => <label key={v}><input type="radio" name="reason" value={v} checked={reason === v} onChange={() => setReason(v)} />{t}</label>)}</fieldset>
      <label className="field"><span>补充说明（选填）</span><textarea rows={2} maxLength={200} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
      <button className="btn pri" disabled={!reason || busy} onClick={submit}>{busy ? '提交中…' : '提交举报'}</button>
    </Sheet>
  );
}
