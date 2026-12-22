import { NewQuestionPanel } from "./NewQuestionPanel";

type QuestionNewSearchParams = Record<string, string | string[] | undefined>;

// ?course_id= 预填（课程详情页"我要提问"入口）；非法值忽略
function parseCourseId(params: QuestionNewSearchParams): number | null {
  const raw = params.course_id;
  const value = typeof raw === "string" ? Number(raw) : Number.NaN;
  return Number.isInteger(value) && value > 0 ? value : null;
}

// 发布问题页（P-S06，页面控件级设计说明 §2.6）：Server 壳只解析预填参数，
// 表单、相似问题右栏与草稿交互在 NewQuestionPanel（client）；未登录由 proxy 跳登录
export default async function NewQuestionPage({
  searchParams,
}: {
  searchParams: Promise<QuestionNewSearchParams>;
}) {
  const params = await searchParams;
  const initialCourseId = parseCourseId(params);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-8">
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-1 border-b-2 border-ink pb-4">
          <p className="co-kicker text-brand">Ask / 发布问题</p>
          <h1 className="co-heading mt-1 text-[32px] text-ink">发布问题</h1>
          <p className="mt-1 max-w-[60ch] text-[13px] leading-relaxed text-ink-muted">
            把问题说清楚：标题一句话概括困惑，正文补充课程背景、复现步骤或报错信息。
          </p>
        </header>
        <NewQuestionPanel initialCourseId={initialCourseId} />
      </div>
    </main>
  );
}
