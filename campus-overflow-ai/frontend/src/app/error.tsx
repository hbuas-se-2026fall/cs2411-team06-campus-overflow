"use client";

import Link from "next/link";

import { Button } from "@/shared/components/Button";

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <main className="co-grid-bg grid min-h-dvh w-full place-items-center px-5">
      <section role="alert" className="w-full max-w-lg rounded-[14px] border border-line bg-canvas p-8">
        <p className="co-kicker text-brand">页面异常</p>
        <h1 className="co-display mt-3 font-editorial text-3xl font-medium">页面加载失败</h1>
        <p className="my-4 text-ink-muted">可以重新加载页面，或先返回问题广场。</p>
        <div className="flex flex-wrap items-center gap-4">
          <Button onClick={reset}>重新加载</Button>
          <Link href="/" className="co-focusable font-medium text-brand hover:text-brand-strong">
            返回问题广场
          </Link>
        </div>
      </section>
    </main>
  );
}
