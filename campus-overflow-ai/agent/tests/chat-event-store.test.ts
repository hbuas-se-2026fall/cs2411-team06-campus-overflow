// 聊天事件库：seq 必须由队列分配，否则并发追加（步骤 + 正文）会撞号并丢事件。
import { describe, expect, it } from "vitest";

import { ChatEventStore, ChatStreamPersistenceError } from "../src/chat/event-store";
import type { UserInternalClient } from "../src/internal-client";
import { chatStreamStub } from "./helpers/chat-stream-stub";

const REQUEST_ID = "44444444-4444-4444-8444-444444444444";

const setup = () => {
  const stub = chatStreamStub();
  const client = stub.apply({} as UserInternalClient);
  return { client, store: new ChatEventStore(client, REQUEST_ID, "trace-store" as never) };
};

describe("聊天事件库", () => {
  it("并发追加按队列分配序号，不撞号也不丢事件", async () => {
    const { client, store } = setup();
    await client.ensureChatStream(REQUEST_ID, { agent_run_id: "run", trace_id: "trace-store" }, "trace-store");
    const seqs = await Promise.all([
      store.append("step", { step: { id: "plan", status: "running" } }),
      store.append("delta", { text: "回答" }),
      store.append("done", { finishReason: "stop" }),
    ]);
    expect(seqs).toEqual([1, 2, 3]);
    expect(store.snapshotAfter(0).map((event) => event.eventType)).toEqual(["step", "delta", "done"]);
  });

  it("落库失败抛持久化错误并关闭订阅", async () => {
    const { client, store } = setup();
    // 未创建聊天流：后端按 404 处理，事件库必须立刻停止追加
    await expect(store.append("delta", { text: "回答" })).rejects.toBeInstanceOf(ChatStreamPersistenceError);
    expect(store.isClosed).toBe(true);
    expect(client).toBeTruthy();
  });
});
