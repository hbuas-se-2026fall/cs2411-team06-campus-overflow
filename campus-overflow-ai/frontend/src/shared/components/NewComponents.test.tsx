import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Alert, Dropdown, Separator, Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tooltip } from "./index";

afterEach(cleanup);

describe("Tooltip", () => {
  it("默认不显示；悬停后显示提示文本", () => {
    render(
      <Tooltip content="复制问题链接">
        <button type="button">复制</button>
      </Tooltip>,
    );
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.mouseEnter(screen.getByText("复制").parentElement!.parentElement!);
    expect(screen.getByRole("tooltip").textContent).toBe("复制问题链接");
  });

  it("打开时建立 aria-describedby 关联", () => {
    render(
      <Tooltip content="投票后不可撤销">
        <button type="button">投票</button>
      </Tooltip>,
    );
    const wrapper = screen.getByText("投票").parentElement!;
    expect(wrapper.getAttribute("aria-describedby")).toBeNull();

    fireEvent.mouseEnter(wrapper.parentElement!);
    const describedBy = wrapper.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toBe("投票后不可撤销");
  });

  it("decorative 时不建立关联", () => {
    render(
      <Tooltip content="装饰性提示" decorative>
        <button type="button">按钮</button>
      </Tooltip>,
    );
    const wrapper = screen.getByText("按钮").parentElement!;
    fireEvent.mouseEnter(wrapper.parentElement!);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    expect(wrapper.getAttribute("aria-describedby")).toBeNull();
  });
});

describe("Switch", () => {
  it("渲染 role=switch 并按 checked 播报状态", () => {
    render(<Switch checked={false} onChange={() => {}} label="计划内并行" />);
    const control = screen.getByRole("switch");
    expect(control.getAttribute("aria-checked")).toBe("false");
  });

  it("点击时以取反值回调", () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} label="计划内并行" />);
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("禁用时不可切换", () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} label="计划内并行" disabled />);
    const control = screen.getByRole("switch") as HTMLButtonElement;
    expect(control.disabled).toBe(true);
    fireEvent.click(control);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("描述文本与开关建立关联", () => {
    render(
      <Switch checked onChange={() => {}} label="治理开关" description="开启后高风险动作需人工确认" />,
    );
    const control = screen.getByRole("switch");
    const descId = control.getAttribute("aria-describedby");
    expect(descId).toBeTruthy();
    expect(document.getElementById(descId!)?.textContent).toBe("开启后高风险动作需人工确认");
  });
});

describe("Dropdown", () => {
  const items = [
    { id: "edit", label: "编辑", onSelect: vi.fn() },
    { id: "del", label: "删除", onSelect: vi.fn(), danger: true, separated: true },
  ];

  it("默认收起；点击触发按钮展开菜单", () => {
    render(<Dropdown trigger="操作" items={items} label="行操作" />);
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "行操作" }));
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  });

  it("选择项后执行回调并收起菜单", () => {
    const onSelect = vi.fn();
    render(
      <Dropdown
        trigger="操作"
        items={[{ id: "edit", label: "编辑", onSelect }]}
        label="行操作"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "行操作" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "编辑" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Escape 收起菜单", () => {
    render(<Dropdown trigger="操作" items={items} label="行操作" />);
    fireEvent.click(screen.getByRole("button", { name: "行操作" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("点击外部收起菜单", () => {
    render(
      <div>
        <Dropdown trigger="操作" items={items} label="行操作" />
        <span>外部区域</span>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "行操作" }));
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.mouseDown(screen.getByText("外部区域"));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("禁用项不可点击", () => {
    const onSelect = vi.fn();
    render(
      <Dropdown
        trigger="操作"
        items={[{ id: "x", label: "不可用", onSelect, disabled: true }]}
        label="行操作"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "行操作" }));
    const item = screen.getByRole("menuitem", { name: "不可用" }) as HTMLButtonElement;
    expect(item.disabled).toBe(true);
    fireEvent.click(item);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("Alert", () => {
  it("danger 语气用 role=alert 立即播报", () => {
    render(<Alert tone="danger" title="提交失败">请稍后重试</Alert>);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("提交失败")).toBeTruthy();
  });

  it("info 语气用 role=status，不打断", () => {
    render(<Alert tone="info">这是一条说明</Alert>);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});

describe("Separator", () => {
  it("默认水平，声明 separator 角色", () => {
    render(<Separator />);
    const el = screen.getByRole("separator");
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("vertical 时声明纵向", () => {
    render(<Separator orientation="vertical" />);
    expect(screen.getByRole("separator").getAttribute("aria-orientation")).toBe("vertical");
  });
});

describe("Table", () => {
  it("渲染语义表格结构与内容", () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>运行 ID</TableHead>
            <TableHead align="right">耗时</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>run-001</TableCell>
            <TableCell align="right">1.2s</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "运行 ID" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "run-001" })).toBeTruthy();
  });
});
