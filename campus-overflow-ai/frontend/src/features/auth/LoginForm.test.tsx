import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// 测试密码：运行时生成（避免源码硬编码凭据）
const TEST_PASSWORD = `Aa1!${crypto.randomUUID().slice(0, 8)}`;

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  signIn: vi.fn(),
  appealLogin: vi.fn(),
}));

vi.mock("@/api/auth", () => ({ appealLogin: mocks.appealLogin }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));

vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (selector: (state: { signIn: typeof mocks.signIn }) => unknown) =>
    selector({ signIn: mocks.signIn }),
  homePathFor: (role: string) =>
    role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/",
}));

import { ApiError } from "@/api/client";
import { toInternalPath } from "@/shared/utils/redirect";

import { LoginForm } from "./LoginForm";

afterEach(() => {
  cleanup();
  mocks.replace.mockReset();
  mocks.signIn.mockReset();
  mocks.appealLogin.mockReset();
});

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText("账号"), { target: { value: "stu001" } });
  fireEvent.change(screen.getByLabelText("密码"), { target: { value: TEST_PASSWORD } });
  fireEvent.click(screen.getByRole("button", { name: "登录" }));
}

describe("LoginForm", () => {
  it.each(["账号", "密码"])("修改%s后取消申诉入口", async (label) => {
    mocks.signIn.mockRejectedValue(new ApiError(403, "账号已被封禁"));
    render(<LoginForm />);
    fillAndSubmit();
    await screen.findByText("进入封禁申诉");
    fireEvent.change(screen.getByLabelText(label), { target: { value: "" } });
    expect(screen.queryByText("进入封禁申诉")).toBeNull();
    expect(mocks.appealLogin).not.toHaveBeenCalled();
  });

  it("申诉验证期间普通登录不显示加载文案", async () => {
    mocks.signIn.mockRejectedValue(new ApiError(403, "账号已被封禁"));
    mocks.appealLogin.mockReturnValue(new Promise(() => {}));
    render(<LoginForm />);
    fillAndSubmit();
    fireEvent.click(await screen.findByText("进入封禁申诉"));
    expect(screen.getByText("验证申诉身份中…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "登录" }).hasAttribute("disabled")).toBe(true);
  });
  it("登录成功后回到站内 returnTo", async () => {
    mocks.signIn.mockResolvedValue({ id: 1, role: "student" });
    render(<LoginForm returnTo="/me" />);

    fillAndSubmit();

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/me"));
  });

  it("returnTo 为站外地址时回落到角色首页（防开放重定向）", async () => {
    mocks.signIn.mockResolvedValue({ id: 1, role: "teacher" });
    render(<LoginForm returnTo="//evil.com" />);

    fillAndSubmit();

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/teacher"));
    expect(mocks.replace).not.toHaveBeenCalledWith("//evil.com");
  });

  it("无 returnTo 时按角色分流到对应端首页", async () => {
    mocks.signIn.mockResolvedValue({ id: 1, role: "admin" });
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/admin"));
  });

  it("提交中重复点击只发起一次登录", async () => {
    let resolveSignIn: (value: { id: number; role: string }) => void = () => undefined;
    mocks.signIn.mockReturnValue(new Promise((resolve) => {
      resolveSignIn = resolve;
    }));
    render(<LoginForm />);
    const submit = screen.getByRole("button", { name: "登录" });

    fillAndSubmit();
    fireEvent.click(submit);

    expect(mocks.signIn).toHaveBeenCalledTimes(1);
    resolveSignIn({ id: 1, role: "student" });
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/"));
  });

  it("账号或密码为空时失焦即行内提示，且不发起登录", () => {
    render(<LoginForm />);

    fireEvent.blur(screen.getByLabelText("账号"));
    fireEvent.blur(screen.getByLabelText("密码"));

    expect(screen.getByText("请输入账号")).toBeTruthy();
    expect(screen.getByText("请输入密码")).toBeTruthy();
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("401 时行内展示固定文案「账号或密码不正确」且不跳转", async () => {
    mocks.signIn.mockRejectedValue(new ApiError(401, "账号或密码错误"));
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("账号或密码不正确"));
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("非 401 错误透传后端中文 message（如封禁提示）", async () => {
    mocks.signIn.mockRejectedValue(new ApiError(403, "账号已被封禁，请联系管理员。"));
    render(<LoginForm />);

    fillAndSubmit();

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("账号已被封禁，请联系管理员。"),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("封禁登录失败后可验证申诉身份并进入申诉页", async () => {
    mocks.signIn.mockRejectedValue(new ApiError(403, "账号已被封禁，请联系管理员。"));
    mocks.appealLogin.mockResolvedValue({ token_type: "bearer" });
    render(<LoginForm />);

    fillAndSubmit();
    const appealButton = await screen.findByRole("button", { name: "进入封禁申诉" });
    fireEvent.click(appealButton);

    await waitFor(() => expect(mocks.appealLogin).toHaveBeenCalledWith({
      account: "stu001", password: TEST_PASSWORD,
    }));
    expect(mocks.replace).toHaveBeenCalledWith("/appeals/new");
  });

  it("明文切换按钮可切换密码输入框类型", () => {
    render(<LoginForm />);

    const passwordInput = screen.getByLabelText("密码") as HTMLInputElement;
    expect(passwordInput.type).toBe("password");

    fireEvent.click(screen.getByRole("button", { name: "显示密码" }));
    expect(passwordInput.type).toBe("text");

    fireEvent.click(screen.getByRole("button", { name: "隐藏密码" }));
    expect(passwordInput.type).toBe("password");
  });
});
