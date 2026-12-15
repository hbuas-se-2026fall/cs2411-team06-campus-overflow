import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import type { QuestionDetail } from '../types';

export function QuestionDetailPage() {
  const { id } = useParams();
  const questionId = Number(id);
  const navigate = useNavigate();
  const { me } = useAuth();
  const [q, setQ] = useState<QuestionDetail | null>(null);
  const [related, setRelated] = useState<{ id: number; title: string }[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.question(questionId).then(setQ).catch((e) => setError(e.message));
  }, [questionId]);

  useEffect(() => {
    load();
    api.related(questionId).then(setRelated).catch(() => undefined);
  }, [load, questionId]);

  const act = (fn: () => Promise<unknown>) => fn().then(load).catch((e) => setError(e.message));

  if (!q) return <p className="muted">{error || '加载中…'}</p>;

  const canManage = q.permissions.canManage;

  const removeQuestion = async () => {
    if (!window.confirm('确定删除这个问题吗？')) return;
    try {
      await api.deleteQuestion(q.id);
      navigate('/');
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="layout">
      <article>
        <h1>{q.title}</h1>
        <p className="muted">
          {q.author.displayName} · {new Date(q.createdAt).toLocaleString('zh-CN')} · {q.viewCount} 次浏览
          {q.course && <> · 课程 {q.course.name}</>}
        </p>

        <div className="post">
          <div className="votebox">
            <button disabled={!me} onClick={() => act(() => api.vote('QUESTION', q.id, q.myVote === 1 ? 0 : 1))}>▲</button>
            <b>{q.score}</b>
            <button disabled={!me} onClick={() => act(() => api.vote('QUESTION', q.id, q.myVote === -1 ? 0 : -1))}>▼</button>
          </div>
          <div className="body">
            {/* 正文由后端渲染并经 commonmark + OWASP Sanitizer 双重净化 */}
            <div dangerouslySetInnerHTML={{ __html: q.bodyHtml }} />
            <div className="tagrow">{q.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
            <div className="actions">
              {q.permissions.canEdit && <QuestionEditor question={q} onDone={load} />}
              {q.permissions.canDelete && <button onClick={removeQuestion}>删除问题</button>}
            </div>
            <CommentList comments={q.comments} targetType="QUESTION" targetId={q.id} onDone={load} canComment={!!me} />
            {canManage && <BountyForm questionId={q.id} onDone={load} />}
          </div>
        </div>

        <h2>{q.answerCount} 个回答</h2>
        {q.answers.map((a) => (
          <div className={`post ${q.acceptedAnswerId === a.id ? 'is-accepted' : ''}`} key={a.id} id={`answer-${a.id}`}>
            <div className="votebox">
              <button disabled={!me} onClick={() => act(() => api.vote('ANSWER', a.id, a.myVote === 1 ? 0 : 1))}>▲</button>
              <b>{a.score}</b>
              <button disabled={!me} onClick={() => act(() => api.vote('ANSWER', a.id, a.myVote === -1 ? 0 : -1))}>▼</button>
              {q.acceptedAnswerId === a.id && <span className="check-mark" title="已采纳">✔</span>}
            </div>
            <div className="body">
              <div dangerouslySetInnerHTML={{ __html: a.bodyHtml }} />
              <p className="muted">
                {a.author.displayName}
                {a.endorsedBy && <span className="endorsed">教师认证 · {a.endorsedBy.displayName}</span>}
                · {new Date(a.createdAt).toLocaleString('zh-CN')}
              </p>
              <div className="actions">
                {q.permissions.canAccept && !q.acceptedAnswerId &&
                  <button onClick={() => act(() => api.accept(q.id, a.id))}>采纳此回答</button>}
                {canManage && !a.endorsedBy && <button onClick={() => act(() => api.endorse(a.id))}>教师认证</button>}
                {a.canEdit && <AnswerEditor answerId={a.id} initial={a.body} onDone={load} />}
              </div>
              <CommentList comments={a.comments} targetType="ANSWER" targetId={a.id} onDone={load} canComment={!!me} />
            </div>
          </div>
        ))}

        {me ? (
          <section className="answer-form">
            <h3>写回答</h3>
            <textarea rows={8} value={draft} onChange={(e) => setDraft(e.target.value)}
                      placeholder="支持 Markdown，代码请使用 ``` 包裹" />
            <button className="primary" onClick={() => act(async () => {
              await api.answer(q.id, draft);
              setDraft('');
            })}>提交回答
            </button>
          </section>
        ) : <p className="muted"><Link to="/login">登录</Link>后可以回答与投票。</p>}
        {error && <p className="error">{error}</p>}
      </article>

      <aside>
        <h3>相关问题</h3>
        <ul className="plain">
          {related.map((r) => <li key={r.id}><Link to={`/questions/${r.id}`}>{r.title}</Link></li>)}
          {related.length === 0 && <li className="muted">暂无</li>}
        </ul>
      </aside>
    </div>
  );
}

function QuestionEditor({ question, onDone }: { question: QuestionDetail; onDone: () => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(question.title);
  const [body, setBody] = useState(question.body);
  const [tags, setTags] = useState(question.tags.join(' '));
  const [error, setError] = useState('');

  const reset = () => {
    setEditing(false);
    setTitle(question.title);
    setBody(question.body);
    setTags(question.tags.join(' '));
    setError('');
  };

  const save = async () => {
    try {
      await api.editQuestion(question.id, {
        title,
        body,
        tags: tags.split(/[,，\s]+/).filter(Boolean),
      });
      setEditing(false);
      onDone();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!editing) return <button className="link" onClick={() => setEditing(true)}>编辑问题</button>;

  return (
    <div className="bounty-form">
      <label>标题
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>正文
        <textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <label>标签（1–5 个，空格或逗号分隔）
        <input value={tags} onChange={(e) => setTags(e.target.value)} />
      </label>
      {error && <p className="err">{error}</p>}
      <div className="row">
        <button className="primary" onClick={save}>保存修改</button>
        <button onClick={reset}>取消</button>
      </div>
    </div>
  );
}

function AnswerEditor({ answerId, initial, onDone }: { answerId: number; initial: string; onDone: () => void }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(initial);
  const [error, setError] = useState('');

  const save = async () => {
    try {
      await api.editAnswer(answerId, body);
      setEditing(false);
      onDone();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!editing) return <button className="link" onClick={() => setEditing(true)}>编辑回答</button>;

  return (
    <div className="comment-form">
      <textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
      {error && <p className="err">{error}</p>}
      <div className="row">
        <button className="primary" onClick={save}>保存修改</button>
        <button onClick={() => { setEditing(false); setBody(initial); }}>取消</button>
      </div>
    </div>
  );
}

function CommentList({ comments, targetType, targetId, onDone, canComment }: {
  comments: { id: number; author: { displayName: string }; body: string; createdAt: string }[];
  targetType: 'QUESTION' | 'ANSWER';
  targetId: number;
  onDone: () => void;
  canComment: boolean;
}) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  return (
    <div className="comments">
      {comments.map((c) => (
        <div className="comment" key={c.id}>
          <span>{c.body}</span>
          <span className="muted"> — {c.author.displayName}</span>
        </div>
      ))}
      {canComment && (open ? (
        <div className="comment-form">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="评论，可用 @昵称 提醒他人" />
          <button onClick={() => api.comment(targetType, targetId, text).then(() => { setText(''); setOpen(false); onDone(); })}>
            发表
          </button>
        </div>
      ) : <button className="link" onClick={() => setOpen(true)}>添加评论</button>)}
    </div>
  );
}

function BountyForm({ questionId, onDone }: { questionId: number; onDone: () => void }) {
  const [points, setPoints] = useState(50);
  const [days, setDays] = useState(7);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  if (!open) {
    return <button className="link" onClick={() => setOpen(true)}>发起悬赏</button>;
  }

  return (
    <div className="bounty-form">
      <label>悬赏积分（10–500）
        <input type="number" min={10} max={500} value={points} onChange={(e) => setPoints(Number(e.target.value))} />
      </label>
      <label>有效天数（1–14）
        <input type="number" min={1} max={14} value={days} onChange={(e) => setDays(Number(e.target.value))} />
      </label>
      {error && <p className="err">{error}</p>}
      <div className="row">
        <button className="primary" onClick={async () => {
          try {
            await api.bounty(questionId, points, days);
            setOpen(false);
            onDone();
          } catch (e: any) {
            setError(e.message);
          }
        }}>确认发起</button>
        <button onClick={() => setOpen(false)}>取消</button>
      </div>
    </div>
  );
}
