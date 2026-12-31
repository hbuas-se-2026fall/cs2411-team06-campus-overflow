import Link from "next/link";

export default function NotFound() {
  return (
    <main className="co-grid-bg grid min-h-dvh place-items-center px-5">
      <section className="w-full max-w-lg rounded-[14px] border border-line bg-canvas p-8">
        <p className="co-kicker text-brand">页面未找到</p>
        <h1 className="co-display mt-3 font-editorial text-3xl font-medium">找不到这个页面</h1>
        <p className="my-4 text-ink-muted">请检查链接，或回到问题广场搜索相关内容。</p>
        <Link href="/" className="co-focusable font-medium text-brand hover:text-brand-strong">
          返回问题广场
        </Link>
      </section>
    </main>
  );
}
