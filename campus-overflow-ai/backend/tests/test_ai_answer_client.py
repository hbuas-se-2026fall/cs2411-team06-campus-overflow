# qa/ai_answer._call_answer_assist 单测：Agent 503/504 退避重试，其余错误不重试
import asyncio

import httpx
import pytest

from app.modules.qa import ai_answer


class FakeResponse:
    def __init__(self, status_code: int):
        self.status_code = status_code
        self._payload = {
            "code": 200,
            "data": {
                "answerMarkdown": "参考答案",
                "sources": [{"kind": "question", "id": 1, "title": "t"}],
                "note": "",
            },
        }

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(
                f"HTTP {self.status_code}",
                request=httpx.Request("POST", "http://agent/agent/tasks/answer_assist"),
                response=self,
            )

    def json(self) -> dict:
        return self._payload


def _install_fake_client(monkeypatch, status_codes: list[int]) -> list[int]:
    """把 httpx.AsyncClient 换成按序回预置状态码的假客户端；返回调用计数。"""
    calls: list[int] = []

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def post(self, *args, **kwargs):
            calls.append(1)
            return FakeResponse(status_codes[len(calls) - 1])

    monkeypatch.setattr(ai_answer.httpx, "AsyncClient", FakeClient)
    monkeypatch.setattr(ai_answer, "AGENT_BUSY_BACKOFF_S", 0.0)
    return calls


def test_call_answer_assist_retries_on_503_then_succeeds(monkeypatch) -> None:
    """503 按退避重试，成功后正常返回 data。"""
    calls = _install_fake_client(monkeypatch, [503, 503, 200])
    data = asyncio.run(ai_answer._call_answer_assist("Bearer t", {"questionTitle": "x"}))
    assert data["answerMarkdown"] == "参考答案"
    assert len(calls) == 3


def test_call_answer_assist_gives_up_after_retries(monkeypatch) -> None:
    """503 持续存在时重试 AGENT_BUSY_RETRIES 次后仍失败，不再无限重试。"""
    calls = _install_fake_client(monkeypatch, [503, 503, 503])
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(ai_answer._call_answer_assist("", {}))
    assert len(calls) == 3


def test_call_answer_assist_does_not_retry_non_503(monkeypatch) -> None:
    """非 503/504（如 500 计划校验失败）不重试，直接抛出。"""
    calls = _install_fake_client(monkeypatch, [500])
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(ai_answer._call_answer_assist("", {}))
    assert len(calls) == 1


def test_call_answer_assist_retries_on_504_upstream_timeout(monkeypatch) -> None:
    """504（上游模型偶发超时）同样按退避重试，第二次成功。"""
    calls = _install_fake_client(monkeypatch, [504, 200])
    data = asyncio.run(ai_answer._call_answer_assist("Bearer t", {"questionTitle": "x"}))
    assert data["answerMarkdown"] == "参考答案"
    assert len(calls) == 2
