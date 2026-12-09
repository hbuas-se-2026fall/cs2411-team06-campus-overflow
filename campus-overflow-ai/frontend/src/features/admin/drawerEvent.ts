/** 侧栏 / 页面按钮打开治理助手抽屉的共用事件名（放在独立模块，避免侧栏引入整块抽屉组件） */
export const OPEN_DRAWER_EVENT = "co-open-governance-drawer";

export interface OpenDrawerDetail {
  /** 打开后落在哪一签：chat / runs / env */
  tab?: string;
}

export function openGovernanceDrawer(tab?: string): void {
  window.dispatchEvent(new CustomEvent<OpenDrawerDetail>(OPEN_DRAWER_EVENT, { detail: { tab } }));
}
