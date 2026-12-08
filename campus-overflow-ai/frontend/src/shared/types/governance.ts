// 治理（审批中心与申诉）共享类型（T-15-D）：与后端 governance 蛇形契约一致。
// 列表条目不含快照与决策正文；详情接口返回完整 ModerationCaseItem。
export interface ModerationCaseListItem {
  id: number;
  target_type: string;
  target_id: number;
  risk_level: string;
  source: string;
  reason: string;
  status: string;
  decision_source: string | null;
  resolution: string | null;
  resolved_by: number | null;
  resolved_at: string | null;
  trace_id: string | null;
  agent_run_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModerationCaseItem extends ModerationCaseListItem {
  snapshot: string | null;
  manager_feedback: string | null;
  agent_decision: string | null;
  decision_trace: string | null;
}

export interface ModerationCaseList {
  items: ModerationCaseListItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface TeacherModerationCaseItem extends ModerationCaseListItem {
  course_id: number;
  course_name: string;
}

export interface TeacherModerationCaseList {
  items: TeacherModerationCaseItem[];
  total: number;
  page: number;
  page_size: number;
}

// 管理端总览：5 个计数一次聚合返回，短 TTL 缓存
export interface AdminOverview {
  users: number;
  today_questions: number;
  pending_cases: number;
  agent_proposed_cases: number;
  pending_appeals: number;
}

export type RecentGovernanceEventType =
  | "ban"
  | "unban"
  | "case_resolved"
  | "appeal_submitted"
  | "appeal_accepted"
  | "appeal_rejected";

export interface RecentGovernanceEvent {
  id: string;
  event_type: RecentGovernanceEventType;
  title: string;
  summary: string;
  target_type: string;
  target_id: number;
  actor_id: number | null;
  trace_id: string | null;
  created_at: string;
}

export interface RecentGovernanceEventList {
  items: RecentGovernanceEvent[];
}

export interface ClassChangeListItem {
  request_id: string;
  course_id: number;
  course_name: string;
  action: "add" | "remove";
  status: string;
  student_count: number;
  expires_at: string;
}

export interface ClassChangeList {
  items: ClassChangeListItem[];
}

export interface AppealItem {
  id: number;
  case_id: number;
  user_id: number;
  reason: string;
  status: string;
  resolution_note: string | null;
  resolved_by: number | null;
  resolved_at: string | null;
  created_at: string;
}

export interface AppealList {
  items: AppealItem[];
  total: number;
  page: number;
  page_size: number;
}
