import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../api';
import type { LedgerEntry, ReputationProfile } from '../types';

export function ProfilePage() {
  const { me, refresh } = useAuth();
  const [college, setCollege] = useState(me?.college ?? '');
  const [className, setClassName] = useState(me?.className ?? '');
  const [profile, setProfile] = useState<ReputationProfile | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!me) return;
    api.reputation(me.id).then(setProfile).catch(() => undefined);
    api.reputationLedger(me.id).then((p) => setLedger(p.items)).catch(() => undefined);
  }, [me]);

  if (!me) return <p className="muted">加载中…</p>;

  const save = async () => {
    setSaving(true); setMsg(''); setError('');
    try {
      await api.updateProfile({ college, className });
      await refresh();
      setMsg('资料已更新');
    } catch (e: any) {
      setError(e.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="form-page narrow">
      <h1>个人资料</h1>
      <p className="muted">{me.displayName} · {me.username} · {me.role}</p>

      <label>学院<input value={college} onChange={(e) => setCollege(e.target.value)} /></label>
      <label>班级<input value={className} onChange={(e) => setClassName(e.target.value)} /></label>

      <section>
        <h3>声誉</h3>
        {profile ? (
          <>
            <p>
              声誉值：<b>{profile.reputation}</b>
              {profile.availablePoints != null && <> · 可用积分 {profile.availablePoints}</>}
              {profile.frozenPoints != null && <> · 冻结 {profile.frozenPoints}</>}
            </p>
            {profile.badges.length > 0 && (
              <div className="tagrow">
                {profile.badges.map((b) => <span key={b.code} className="tag" title={b.description}>{b.name}</span>)}
              </div>
            )}
          </>
        ) : <p className="muted">暂无声誉数据。</p>}
        {ledger.length > 0 && (
          <ul className="plain">
            {ledger.slice(0, 10).map((e) => (
              <li key={e.id}>
                <span className={e.delta >= 0 ? 'ok' : 'err'}>{e.delta > 0 ? `+${e.delta}` : e.delta}</span>
                {' '}{e.reasonLabel || e.reason}
                <span className="muted"> · {new Date(e.createdAt).toLocaleString('zh-CN')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {msg && <p className="ok">{msg}</p>}
      {error && <p className="err">{error}</p>}
      <button className="primary" onClick={save} disabled={saving}>
        {saving ? '保存中…' : '保存'}
      </button>
    </div>
  );
}
