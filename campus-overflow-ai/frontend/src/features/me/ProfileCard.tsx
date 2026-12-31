"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { updateMe } from "@/api/users";
import {
  Avatar,
  Button,
  Input,
  Textarea,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { OrnateRuleDivider, ScholarSealMark } from "@/shared/components/EditorialArt";
import {
  ArrowRightIcon,
  BellIcon,
  ScaleIcon,
  SparklesIcon,
} from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage } from "@/shared/hooks/useAsyncData";
import { useSessionStore } from "@/shared/stores/session-store";
import type { UserMe } from "@/shared/types/auth";

interface ToastState {
  tone: ToastTone;
  message: string;
}

const ROLE_SEAL: Record<UserMe["role"], { tone: "brand" | "warning" | "slate"; label: string; title: string }> = {
  teacher: { tone: "brand", label: "师", title: "认证教师" },
  admin: { tone: "warning", label: "管", title: "治理管理员" },
  student: { tone: "slate", label: "学", title: "在校学者" },
};

// 快捷入口（§2.12）：通知中心恒显示；AI 记忆跳到本页记忆区；封禁申诉仅封禁态显示
function QuickEntries({ isBanned }: { isBanned: boolean }) {
  return (
    <div className="mt-5">
      <OrnateRuleDivider className="mb-4" />
      <h3 className="co-kicker text-ink-muted">快捷入口</h3>
      <ul className="mt-2.5 flex flex-col gap-1.5">
        <li>
          <Link
            href="/notifications"
            className="co-focusable group/entry flex items-center justify-between rounded-[10px] border border-transparent px-3 py-2 text-[14px] text-ink transition-[background-color,border-color,color,transform] duration-200 ease-pop hover:-translate-y-0.5 hover:border-brand-line/60 hover:bg-highlight-soft/90 hover:text-brand"
          >
            <span className="inline-flex items-center gap-2">
              <BellIcon className="size-4 text-brand" />
              通知中心
            </span>
            <ArrowRightIcon className="size-3.5 text-ink-subtle transition-transform duration-200 ease-pop group-hover/entry:translate-x-1 group-hover/entry:text-brand" />
          </Link>
        </li>
        <li>
          <a
            href="#memory"
            className="co-focusable group/entry flex items-center justify-between rounded-[10px] border border-transparent px-3 py-2 text-[14px] text-ink transition-[background-color,border-color,color,transform] duration-200 ease-pop hover:-translate-y-0.5 hover:border-brand-line/60 hover:bg-highlight-soft/90 hover:text-brand"
          >
            <span className="inline-flex items-center gap-2">
              <SparklesIcon className="size-4 text-brand" />
              我的 AI 记忆
            </span>
            <ArrowRightIcon className="size-3.5 text-ink-subtle transition-transform duration-200 ease-pop group-hover/entry:translate-x-1 group-hover/entry:text-brand" />
          </a>
        </li>
        {isBanned ? (
          <li>
            <Link
              href="/appeals/new"
              className="co-focusable group/entry flex items-center justify-between rounded-[10px] border border-danger-line/70 bg-danger-soft/50 px-3 py-2 text-[14px] font-medium text-danger transition-[background-color,transform] duration-200 ease-pop hover:-translate-y-0.5 hover:bg-danger-soft"
            >
              <span className="inline-flex items-center gap-2">
                <ScaleIcon className="size-4 text-danger" />
                封禁申诉
              </span>
              <ArrowRightIcon className="size-3.5 text-danger transition-transform duration-200 ease-pop group-hover/entry:translate-x-1" />
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

// 学者档案名片（§2.12 左 5 列）：头像 + 印章 + 声望速览 + 昵称/简介编辑 + 保存 + 快捷入口
// 保存成功后经 loadMe 同步 session-store 的 me，顶栏昵称立即联动
export function ProfileCard({ me }: { me: UserMe }) {
  const loadMe = useSessionStore((state) => state.loadMe);

  const [nickname, setNickname] = useState(me.username);
  const [bio, setBio] = useState(me.bio ?? "");
  const [nicknameError, setNicknameError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Toast 自动消失：倒计时回调里 setState，不在 effect 同步路径上
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function handleNicknameChange(value: string) {
    setNickname(value);
    if (nicknameError) setNicknameError("");
  }

  async function handleSave() {
    const trimmedNickname = nickname.trim();
    // 空昵称行内拦截：不发请求
    if (!trimmedNickname) {
      setNicknameError("昵称不能为空");
      return;
    }
    setIsSaving(true);
    try {
      await updateMe({
        username: trimmedNickname,
        bio: bio === "" ? null : bio,
      });
      setToast({ tone: "success", message: "资料已保存" });
      await loadMe();
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
    } finally {
      setIsSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleSave();
  }

  const seal = me.role === "student" && me.identity_type === "postgraduate"
    ? { tone: "brand" as const, label: "研", title: "研究生学者" }
    : ROLE_SEAL[me.role];

  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      filigree
      tilt
      className="co-surface co-filigree-card group relative overflow-hidden p-5 sm:p-6"
    >
      {toast ? (
        <div className="fixed left-1/2 top-20 z-50 w-[min(90vw,360px)] -translate-x-1/2">
          <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="co-kicker text-brand">学者档案</p>
          <h2 className="co-heading mt-0.5 text-[18px] text-ink">我的资料</h2>
        </div>
        <ScholarSealMark tone={seal.tone} label={seal.label} className="size-11" />
      </div>

      <OrnateRuleDivider className="my-3.5" />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex items-center gap-4 rounded-[12px] border border-line/80 bg-highlight-soft/75 p-3">
          <div className="rounded-full border border-brand-line/70 bg-canvas p-0.5 shadow-card">
            <Avatar name={me.username} src={me.avatar_url ?? undefined} size="lg" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink">{me.username}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-brand-line/70 bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-strong">
                {seal.title}
              </span>
              <span className="co-number-rise rounded-full border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-ink-muted">
                声望 {me.reputation_score}
              </span>
            </div>
          </div>
        </div>

        <Input
          label="昵称"
          value={nickname}
          onChange={(event) => handleNicknameChange(event.target.value)}
          error={nicknameError || undefined}
          maxLength={50}
        />
        <Textarea
          label="简介"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          rows={4}
          maxLength={500}
          hint="最多 500 字"
        />
        <div>
          <Button type="submit" isLoading={isSaving} className="co-btn-sheen">
            保存
          </Button>
        </div>
      </form>

      <QuickEntries isBanned={me.status === "banned"} />
    </SpotlightSurface>
  );
}
