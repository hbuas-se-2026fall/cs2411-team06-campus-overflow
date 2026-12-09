# Agent Tasks

Task handlers live here.

Phase 1 uses task handlers instead of multiple runtime Agents. Handlers:

- `suggest-tags`
- `similar-questions`
- `answer-assist`（需求 5.7 AI 辅助回答：检索站内来源生成参考答案草稿，不自动发布）
- `moderation-scan`
- `weekly-summary`（由 scheduler/weekly-report 承担，未作为独立 task handler）
- `doc-draft`
