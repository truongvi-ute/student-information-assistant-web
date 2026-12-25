import assert from "node:assert/strict";
import test from "node:test";
import {
  ChatHistorySyncCoordinator,
  mergeConversationList,
  mergeMessages,
  needsConversationReload,
  needsUnreadRefresh,
  syncConversationClears,
} from "../chat-history-sync.ts";

const STUDENT_ID = "student-1";
const ADVISOR_ID = "advisor-1";
const OTHER_ADVISOR_ID = "advisor-2";
const CONV_ID = "conv-1";

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeServerMessage(index, opts = {}) {
  const num = String(index).padStart(2, "0");
  const senderId = opts.senderId ?? STUDENT_ID;
  const recipientId = senderId === STUDENT_ID ? ADVISOR_ID : STUDENT_ID;
  const baseMs = Date.parse("2026-12-03T01:00:00.000Z");
  return {
    messageId: opts.messageId ?? `msg-${num}`,
    conversationId: opts.conversationId ?? CONV_ID,
    clientMessageId: opts.clientMessageId ?? `cid-${num}`,
    createdAt: new Date(baseMs + index * 1000).toISOString(),
    senderId,
    recipientId,
    message: opts.message ?? `PAG_REVIEW_${num}`,
    messageType: "TEXT",
    forwardedContext: null,
  };
}

function paginateServerMessages(allAsc, page, size = 30) {
  const desc = [...allAsc].reverse();
  const start = page * size;
  const slice = desc.slice(start, start + size);
  const hasNext = start + size < desc.length;
  return {
    conversationId: CONV_ID,
    messages: [...slice].reverse(),
    hasNext,
    partnerLastReadAt: null,
    myLastReadAt: null,
  };
}

function createHarness({ currentUserId = STUDENT_ID, contactId = ADVISOR_ID, fetchHistory, clearedAtByPartner }) {
  let messages = [];
  let state = {
    page: 0,
    hasNext: false,
    isFetchingHistory: false,
    loadedContactId: null,
    historyErrorState: null,
  };
  let fakeNow = 1_000_000;

  const coordinator = new ChatHistorySyncCoordinator({
    currentUserId,
    contactId,
    fetchHistory,
    clearedAtByPartner,
    updateMessages: (updater) => {
      messages = updater(messages);
    },
    onStateChange: (next) => {
      state = next;
    },
    now: () => fakeNow,
  });

  return {
    coordinator,
    getMessages: () => messages,
    setMessages: (next) => {
      messages = next;
    },
    getState: () => state,
    advanceTime: (ms) => {
      fakeNow += ms;
    },
  };
}

test("A recalled message stays hidden when its CHAT event and history arrive late", async () => {
  const recalled = makeServerMessage(1, { senderId: ADVISOR_ID });
  const fresh = makeServerMessage(2, { senderId: ADVISOR_ID });
  const harness = createHarness({
    fetchHistory: async () => paginateServerMessages([recalled], 0),
  });

  harness.coordinator.handleIncomingMessage(recalled);
  await harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_RECALLED",
    messageId: recalled.messageId,
    conversationId: CONV_ID,
    actorId: ADVISOR_ID,
    partnerId: STUDENT_ID,
    occurredAt: recalled.createdAt,
  });

  assert.deepEqual(harness.getMessages(), []);
  harness.coordinator.setActiveContact(OTHER_ADVISOR_ID);
  harness.coordinator.setActiveContact(ADVISOR_ID);
  const refresh = harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "reconnect" });
  assert.equal(harness.coordinator.handleIncomingMessage(recalled), null);
  harness.coordinator.handleIncomingMessage(fresh);
  await refresh;

  assert.deepEqual(harness.getMessages().map((message) => message.messageId), [fresh.messageId]);
});

test("A hide event for the other participant does not hide the message", async () => {
  const message = makeServerMessage(1, { senderId: ADVISOR_ID });
  const harness = createHarness({
    fetchHistory: async () => paginateServerMessages([message], 0),
  });

  await harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_HIDDEN",
    messageId: message.messageId,
    conversationId: CONV_ID,
    actorId: ADVISOR_ID,
    partnerId: STUDENT_ID,
    occurredAt: message.createdAt,
  });
  harness.coordinator.handleIncomingMessage(message);

  assert.deepEqual(harness.getMessages().map((item) => item.messageId), [message.messageId]);
});

test("Pagination boundary: hiding newest message on page 0 then loadOlder shows 01, 02, 03 without skipping 02", async () => {
  const serverAll = Array.from({ length: 32 }, (_, idx) => makeServerMessage(idx + 1));
  const hiddenIds = new Set();

  const harness = createHarness({
    fetchHistory: async (_contactId, page) => {
      const visible = serverAll.filter((m) => !hiddenIds.has(m.messageId));
      return paginateServerMessages(visible, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  assert.equal(harness.getMessages().length, 30);
  assert.equal(harness.getMessages()[0].message, "PAG_REVIEW_03");
  assert.equal(harness.getMessages().at(-1).message, "PAG_REVIEW_32");
  assert.equal(harness.getState().hasNext, true);

  hiddenIds.add("msg-32");
  await harness.coordinator.handleLocalMutationSuccess("hide", "msg-32", ADVISOR_ID);

  assert.equal(harness.getMessages().length, 30);
  assert.equal(harness.getMessages()[0].message, "PAG_REVIEW_02");
  assert.equal(harness.getMessages().at(-1).message, "PAG_REVIEW_31");
  assert.equal(harness.getState().page, 0);
  assert.equal(harness.getState().hasNext, true);

  await harness.coordinator.loadOlder();
  const texts = harness.getMessages().map((m) => m.message);
  assert.equal(texts.length, 31);
  assert.deepEqual(texts.slice(0, 3), ["PAG_REVIEW_01", "PAG_REVIEW_02", "PAG_REVIEW_03"]);
  assert.equal(new Set(texts).size, 31);
  assert.equal(harness.getState().page, 1);
  assert.equal(harness.getState().hasNext, false);
});

test("Pagination boundary: hiding a message when 2+ pages are already loaded resets cleanly and loadOlder shows 01, 02, 03 without duplicates", async () => {
  const serverAll = Array.from({ length: 45 }, (_, idx) => makeServerMessage(idx + 1));
  const hiddenIds = new Set();

  const harness = createHarness({
    fetchHistory: async (_contactId, page) => {
      const visible = serverAll.filter((m) => !hiddenIds.has(m.messageId));
      return paginateServerMessages(visible, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  await harness.coordinator.loadOlder();
  assert.equal(harness.getMessages().length, 45);
  assert.equal(harness.getState().page, 1);

  hiddenIds.add("msg-32");
  await harness.coordinator.handleLocalMutationSuccess("hide", "msg-32", ADVISOR_ID);

  assert.equal(harness.getState().page, 0);
  assert.equal(harness.getState().hasNext, true);
  assert.equal(harness.getMessages().length, 30);
  assert.equal(harness.getMessages().some((m) => m.message === "PAG_REVIEW_32"), false);

  await harness.coordinator.loadOlder();
  const texts = harness.getMessages().map((m) => m.message);
  assert.equal(texts.length, 44);
  assert.deepEqual(texts.slice(0, 3), ["PAG_REVIEW_01", "PAG_REVIEW_02", "PAG_REVIEW_03"]);
  assert.equal(new Set(texts).size, 44);
});

test("Ca A: Advisor offline with >= 2 pages loaded; Student recalls message; Advisor reconnects -> recalled message disappears and does not reappear on loadOlder", async () => {
  const serverAll = Array.from({ length: 40 }, (_, idx) => makeServerMessage(idx + 1));
  const recalledIds = new Set();

  const harness = createHarness({
    currentUserId: ADVISOR_ID,
    contactId: STUDENT_ID,
    fetchHistory: async (_contactId, page) => {
      const visible = serverAll.filter((m) => !recalledIds.has(m.messageId));
      return paginateServerMessages(visible, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });
  await harness.coordinator.loadOlder();
  assert.equal(harness.getMessages().length, 40);
  assert.ok(harness.getMessages().some((m) => m.message === "PAG_REVIEW_05"));

  // While Advisor is offline, Student recalls PAG_REVIEW_05 (on page 1)
  recalledIds.add("msg-05");

  // Reconnect triggers silent reconnect refresh
  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "reconnect" });
  assert.equal(harness.getState().page, 0);
  assert.equal(harness.getState().hasNext, true);
  assert.equal(harness.getMessages().length, 30);
  assert.equal(harness.getMessages().some((m) => m.message === "PAG_REVIEW_05"), false);

  await harness.coordinator.loadOlder();
  assert.equal(harness.getMessages().length, 39);
  assert.equal(harness.getMessages().some((m) => m.message === "PAG_REVIEW_05"), false);
});

test("Ca A failure: Reconnect refresh failure clears stale confirmed history, exposes error, keeps failed/sending local messages, and recovers on retry", async () => {
  const serverAll = Array.from({ length: 5 }, (_, idx) => makeServerMessage(idx + 1));
  let shouldFail = true;

  const harness = createHarness({
    currentUserId: ADVISOR_ID,
    contactId: STUDENT_ID,
    fetchHistory: async (_contactId, page) => {
      if (shouldFail) {
        throw new Error("Network down");
      }
      return paginateServerMessages(serverAll, page, 30);
    },
  });

  shouldFail = false;
  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });

  // Add a local failed message
  harness.setMessages(
    mergeMessages(harness.getMessages(), [
      {
        messageId: "temp:local-fail-1",
        clientMessageId: "local-fail-1",
        senderId: ADVISOR_ID,
        recipientId: STUDENT_ID,
        message: "Unsent draft",
        createdAt: "2026-12-03T01:10:00.000Z",
        type: "CHAT",
        deliveryStatus: "failed",
        errorMessage: "Mất kết nối",
      },
    ]),
  );

  shouldFail = true;
  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "reconnect" });

  assert.equal(harness.getState().historyErrorState?.message, "Không thể đồng bộ lại lịch sử tin nhắn sau khi kết nối lại.");
  assert.equal(harness.getState().hasNext, false);
  assert.equal(harness.getMessages().length, 1);
  assert.equal(harness.getMessages()[0].clientMessageId, "local-fail-1");

  shouldFail = false;
  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });
  assert.equal(harness.getState().historyErrorState, null);
  assert.equal(harness.getMessages().length, 6);
});

test("Ca B1: Stale initial page-0 HTTP response arriving AFTER MESSAGE_RECALLED does not resurrect recalled message", async () => {
  const serverAll = Array.from({ length: 5 }, (_, idx) => makeServerMessage(idx + 1));
  const staleInitialDeferred = createDeferred();
  let callCount = 0;

  const harness = createHarness({
    currentUserId: ADVISOR_ID,
    contactId: STUDENT_ID,
    fetchHistory: async () => {
      callCount++;
      if (callCount === 1) {
        return staleInitialDeferred.promise;
      }
      // Post-recall fresh server data without msg-05
      return paginateServerMessages(serverAll.slice(0, 4), 0, 30);
    },
  });

  const initialPromise = harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });

  // STOMP MESSAGE_RECALLED arrives while initial request is still in-flight
  const mutationPromise = harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_RECALLED",
    messageId: "msg-05",
    conversationId: CONV_ID,
    actorId: STUDENT_ID,
    partnerId: ADVISOR_ID,
    occurredAt: "2026-12-03T01:02:00.000Z",
  });
  await mutationPromise;

  // Now stale page-0 HTTP response resolves containing msg-05
  staleInitialDeferred.resolve(paginateServerMessages(serverAll, 0, 30));
  await initialPromise;

  assert.equal(harness.getMessages().some((m) => m.messageId === "msg-05"), false);
  assert.equal(harness.getMessages().length, 4);
  assert.equal(harness.getState().isFetchingHistory, false);
});

test("Ca B2: Stale loadOlder page-1 HTTP response arriving AFTER MESSAGE_RECALLED is ignored completely and never corrupts messages/page/hasNext", async () => {
  const serverAll = Array.from({ length: 35 }, (_, idx) => makeServerMessage(idx + 1));
  const recalledIds = new Set();
  const staleLoadOlderDeferred = createDeferred();
  let loadOlderIntercepted = false;

  const harness = createHarness({
    currentUserId: ADVISOR_ID,
    contactId: STUDENT_ID,
    fetchHistory: async (_contactId, page) => {
      if (page === 1 && !loadOlderIntercepted) {
        loadOlderIntercepted = true;
        return staleLoadOlderDeferred.promise;
      }
      const visible = serverAll.filter((m) => !recalledIds.has(m.messageId));
      return paginateServerMessages(visible, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });
  const loadOlderPromise = harness.coordinator.loadOlder();
  assert.equal(harness.getState().isFetchingHistory, true);

  // Recall happens on msg-04 (which was inside page 1) before stale page-1 response resolves
  recalledIds.add("msg-04");
  await harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_RECALLED",
    messageId: "msg-04",
    conversationId: CONV_ID,
    actorId: STUDENT_ID,
    partnerId: ADVISOR_ID,
    occurredAt: "2026-12-03T01:02:00.000Z",
  });

  assert.equal(harness.getState().page, 0);
  assert.equal(harness.getState().isFetchingHistory, false);

  // Release stale page-1 HTTP response containing msg-04
  staleLoadOlderDeferred.resolve(paginateServerMessages(serverAll, 1, 30));
  await loadOlderPromise;

  assert.equal(harness.getMessages().some((m) => m.messageId === "msg-04"), false);
  assert.equal(harness.getState().page, 0);
  assert.equal(harness.getState().hasNext, true);
  assert.equal(harness.getState().isFetchingHistory, false);
});

test("REST + STOMP deduplication: both REST-first and STOMP-first trigger only a single refresh", async () => {
  const serverAll = Array.from({ length: 3 }, (_, idx) => makeServerMessage(idx + 1));
  let refreshCount = 0;

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async () => {
      refreshCount++;
      return paginateServerMessages(serverAll, 0, 30);
    },
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  refreshCount = 0;

  // Order 1: REST succeeds first, then STOMP arrives
  await harness.coordinator.handleLocalMutationSuccess("recall", "msg-03", ADVISOR_ID);
  await harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_RECALLED",
    messageId: "msg-03",
    conversationId: CONV_ID,
    actorId: STUDENT_ID,
    partnerId: ADVISOR_ID,
    occurredAt: "2026-12-03T01:02:00.000Z",
  });
  assert.equal(refreshCount, 1);

  harness.advanceTime(6_000);
  refreshCount = 0;

  // Order 2: STOMP arrives first, then REST succeeds
  await harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_HIDDEN",
    messageId: "msg-02",
    conversationId: CONV_ID,
    actorId: STUDENT_ID,
    partnerId: ADVISOR_ID,
    occurredAt: "2026-12-03T01:02:00.000Z",
  });
  await harness.coordinator.handleLocalMutationSuccess("hide", "msg-02", ADVISOR_ID);
  assert.equal(refreshCount, 1);
});

test("Student MESSAGE_HIDDEN never removes messages or resets Advisor multi-page history", async () => {
  const serverAll = Array.from({ length: 35 }, (_, idx) => makeServerMessage(idx + 1));
  let refreshCount = 0;

  const harness = createHarness({
    currentUserId: ADVISOR_ID,
    contactId: STUDENT_ID,
    fetchHistory: async (_contactId, page) => {
      refreshCount++;
      return paginateServerMessages(serverAll, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });
  await harness.coordinator.loadOlder();
  refreshCount = 0;

  await harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_HIDDEN",
    messageId: "msg-35",
    conversationId: CONV_ID,
    actorId: STUDENT_ID,
    partnerId: ADVISOR_ID,
    occurredAt: "2026-12-03T01:02:00.000Z",
  });

  assert.equal(refreshCount, 0);
  assert.equal(harness.getMessages().length, 35);
  assert.equal(harness.getState().page, 1);
  assert.ok(harness.getMessages().some((m) => m.messageId === "msg-35"));
});

test("Contact switch invalidates in-flight initial and loadOlder responses for previous contact", async () => {
  const adv1InitialDeferred = createDeferred();
  const adv1LoadOlderDeferred = createDeferred();
  const adv2Messages = [
    makeServerMessage(1, {
      senderId: OTHER_ADVISOR_ID,
      conversationId: "conv-2",
      message: "From advisor 2",
    }),
  ];

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async (targetContactId, page) => {
      if (targetContactId === ADVISOR_ID) {
        return page === 0 ? adv1InitialDeferred.promise : adv1LoadOlderDeferred.promise;
      }
      return {
        conversationId: "conv-2",
        messages: adv2Messages,
        hasNext: false,
        partnerLastReadAt: null,
        myLastReadAt: null,
      };
    },
  });

  const p1 = harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  harness.coordinator.setActiveContact(OTHER_ADVISOR_ID);
  await harness.coordinator.refreshHistory(OTHER_ADVISOR_ID, { mode: "initial" });

  adv1InitialDeferred.resolve(paginateServerMessages([makeServerMessage(99)], 0, 30));
  await p1;

  assert.equal(harness.getState().loadedContactId, OTHER_ADVISOR_ID);
  assert.equal(harness.getMessages().length, 1);
  assert.equal(harness.getMessages()[0].conversationId, "conv-2");

  // Also test switching contact during in-flight loadOlder
  let adv1Ready = false;
  const adv1OlderHarness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async (targetContactId, page) => {
      if (targetContactId === ADVISOR_ID) {
        if (page === 0 && !adv1Ready) {
          adv1Ready = true;
          return paginateServerMessages(
            Array.from({ length: 35 }, (_, idx) => makeServerMessage(idx + 1)),
            0,
            30,
          );
        }
        return adv1LoadOlderDeferred.promise;
      }
      return {
        conversationId: "conv-2",
        messages: adv2Messages,
        hasNext: false,
        partnerLastReadAt: null,
        myLastReadAt: null,
      };
    },
  });

  await adv1OlderHarness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  const olderPromise = adv1OlderHarness.coordinator.loadOlder();
  adv1OlderHarness.coordinator.setActiveContact(OTHER_ADVISOR_ID);
  await adv1OlderHarness.coordinator.refreshHistory(OTHER_ADVISOR_ID, { mode: "initial" });

  adv1LoadOlderDeferred.resolve(
    paginateServerMessages(
      Array.from({ length: 5 }, (_, idx) => makeServerMessage(idx + 1)),
      0,
      30,
    ),
  );
  await olderPromise;

  assert.equal(adv1OlderHarness.getState().loadedContactId, OTHER_ADVISOR_ID);
  assert.equal(adv1OlderHarness.getMessages().length, 1);
  assert.equal(adv1OlderHarness.getMessages()[0].conversationId, "conv-2");
  assert.equal(adv1OlderHarness.getState().page, 0);
  assert.equal(adv1OlderHarness.getState().hasNext, false);
});

test("Local sending/failed messages persist across refresh and deduplicate by clientMessageId once confirmed", async () => {
  const serverAll = [makeServerMessage(1)];

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async (_contactId, page) => paginateServerMessages(serverAll, page, 30),
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });

  harness.setMessages(
    mergeMessages(harness.getMessages(), [
      {
        messageId: "temp:cid-pending",
        clientMessageId: "cid-pending",
        senderId: STUDENT_ID,
        recipientId: ADVISOR_ID,
        message: "Pending message",
        createdAt: "2026-12-03T01:05:00.000Z",
        type: "CHAT",
        deliveryStatus: "sending",
        errorMessage: null,
      },
    ]),
  );

  // Refresh while still pending
  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "mutation" });
  assert.equal(harness.getMessages().length, 2);
  assert.equal(harness.getMessages()[1].deliveryStatus, "sending");

  // Server confirms it
  serverAll.push(
    makeServerMessage(2, {
      messageId: "msg-confirmed-pending",
      clientMessageId: "cid-pending",
      message: "Pending message",
    }),
  );

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "reconnect" });
  assert.equal(harness.getMessages().length, 2);
  const confirmed = harness.getMessages().find((m) => m.clientMessageId === "cid-pending");
  assert.equal(confirmed.messageId, "msg-confirmed-pending");
  assert.equal(confirmed.deliveryStatus, "sent");
});

test("Live WebSocket CHAT arriving during in-flight page-0 load survives older HTTP snapshot once, while recalled message disappears", async () => {
  const initialMessages = [
    makeServerMessage(1),
    makeServerMessage(2, { messageId: "msg-recalled" }),
    makeServerMessage(3),
  ];
  const reconnectDeferred = createDeferred();
  let modeCall = 0;

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async (_contactId, page) => {
      modeCall++;
      if (modeCall === 1) {
        return paginateServerMessages(initialMessages, page, 30);
      }
      return reconnectDeferred.promise;
    },
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  assert.equal(harness.getMessages().length, 3);

  // Start reconnect page-0 sync (msg-recalled was recalled on server while offline)
  const reconnectPromise = harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "reconnect" });

  // Live CHAT arrives over WebSocket AFTER reconnect started, while HTTP response is still older than it
  const liveMsg = {
    ...makeServerMessage(4, {
      senderId: ADVISOR_ID,
      messageId: "msg-live-new",
      clientMessageId: "cid-live-new",
      message: "Live WS during page-0 load",
    }),
    type: "CHAT",
  };
  harness.coordinator.handleIncomingMessage(liveMsg);

  // Older HTTP page-0 response returns WITHOUT msg-recalled and WITHOUT msg-live-new
  reconnectDeferred.resolve(
    paginateServerMessages([makeServerMessage(1), makeServerMessage(3)], 0, 30),
  );
  await reconnectPromise;

  const ids = harness.getMessages().map((m) => m.messageId);
  assert.equal(ids.includes("msg-recalled"), false);
  assert.equal(ids.filter((id) => id === "msg-live-new").length, 1);
  assert.deepEqual(ids, ["msg-01", "msg-03", "msg-live-new"]);
});

test("Live WebSocket CHAT present in both WS and HTTP page-0 response appears once, and live WS message recalled mid-sync stays gone", async () => {
  const page0FirstDeferred = createDeferred();
  const page0MutationDeferred = createDeferred();
  let fetchCount = 0;

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async () => {
      fetchCount++;
      if (fetchCount === 1) {
        return page0FirstDeferred.promise;
      }
      return page0MutationDeferred.promise;
    },
  });

  const initialPromise = harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });

  // Live WS msg-dup (kept) and msg-temp-recalled arrive while page-0 initial is in flight
  const dupMsg = {
    ...makeServerMessage(2, {
      senderId: ADVISOR_ID,
      messageId: "msg-dup",
      clientMessageId: "cid-dup",
      message: "Live and in HTTP",
    }),
    type: "CHAT",
  };
  const tempRecalledMsg = {
    ...makeServerMessage(3, {
      senderId: ADVISOR_ID,
      messageId: "msg-temp-recalled",
      clientMessageId: "cid-temp-recalled",
      message: "Live then recalled",
    }),
    type: "CHAT",
  };
  harness.coordinator.handleIncomingMessage(dupMsg);
  harness.coordinator.handleIncomingMessage(tempRecalledMsg);

  // Now msg-temp-recalled is recalled via STOMP while initial page-0 is still in flight
  const mutationPromise = harness.coordinator.handleMessageChange({
    eventType: "MESSAGE_RECALLED",
    messageId: "msg-temp-recalled",
    conversationId: CONV_ID,
    actorId: ADVISOR_ID,
    partnerId: STUDENT_ID,
    occurredAt: "2026-12-03T01:02:00.000Z",
  });

  // Stale first HTTP response resolves containing both msg-dup and msg-temp-recalled (should be ignored via seq)
  page0FirstDeferred.resolve(
    paginateServerMessages(
      [
        makeServerMessage(1),
        makeServerMessage(2, {
          senderId: ADVISOR_ID,
          messageId: "msg-dup",
          clientMessageId: "cid-dup",
          message: "Live and in HTTP",
        }),
        makeServerMessage(3, {
          senderId: ADVISOR_ID,
          messageId: "msg-temp-recalled",
          clientMessageId: "cid-temp-recalled",
          message: "Live then recalled",
        }),
      ],
      0,
      30,
    ),
  );
  await initialPromise;

  // Fresh mutation HTTP response contains msg-01 and msg-dup (also buffered in bufferedLiveMessages), without msg-temp-recalled
  page0MutationDeferred.resolve(
    paginateServerMessages(
      [
        makeServerMessage(1),
        makeServerMessage(2, {
          senderId: ADVISOR_ID,
          messageId: "msg-dup",
          clientMessageId: "cid-dup",
          message: "Live and in HTTP",
        }),
      ],
      0,
      30,
    ),
  );
  await mutationPromise;

  const ids = harness.getMessages().map((m) => m.messageId);
  assert.equal(ids.includes("msg-temp-recalled"), false);
  assert.equal(ids.filter((id) => id === "msg-dup").length, 1);
  assert.deepEqual(ids, ["msg-01", "msg-dup"]);
});

test("Failed page-0 resync after hide/recall blocks loadOlder until retry page 0 succeeds, then loads 01, 02, 03 cleanly", async () => {
  const serverAll = Array.from({ length: 32 }, (_, idx) => makeServerMessage(idx + 1));
  const hiddenIds = new Set();
  let failMutationSync = true;
  let page1Calls = 0;

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async (_contactId, page) => {
      if (page === 0 && failMutationSync && hiddenIds.size > 0) {
        throw new Error("Temporary network error during page-0 resync");
      }
      if (page >= 1) {
        page1Calls++;
      }
      const visible = serverAll.filter((m) => !hiddenIds.has(m.messageId));
      return paginateServerMessages(visible, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  assert.equal(harness.getState().hasNext, true);

  hiddenIds.add("msg-32");
  await harness.coordinator.handleLocalMutationSuccess("hide", "msg-32", ADVISOR_ID);

  // Page-0 resync failed: error must show and loadOlder MUST stay blocked
  assert.equal(
    harness.getState().historyErrorState?.message,
    "Không thể tải lịch sử tin nhắn.",
  );
  assert.equal(harness.getState().hasNext, false);

  await harness.coordinator.loadOlder();
  assert.equal(page1Calls, 0);

  // Now retry page 0 succeeds -> unlocks loadOlder and restores exact boundary pagination
  failMutationSync = false;
  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });
  assert.equal(harness.getState().historyErrorState, null);
  assert.equal(harness.getState().hasNext, true);

  await harness.coordinator.loadOlder();
  assert.equal(page1Calls, 1);
  const texts = harness.getMessages().map((m) => m.message);
  assert.deepEqual(texts.slice(0, 3), ["PAG_REVIEW_01", "PAG_REVIEW_02", "PAG_REVIEW_03"]);
  assert.equal(texts.includes("PAG_REVIEW_32"), false);
  assert.equal(new Set(texts).size, 31);
});

test("REST hide/recall callback resolves after user switched conversation -> does not reset newly active conversation", async () => {
  const adv1Messages = Array.from({ length: 5 }, (_, idx) => makeServerMessage(idx + 1));
  const adv2Messages = Array.from({ length: 40 }, (_, idx) =>
    makeServerMessage(idx + 1, {
      senderId: OTHER_ADVISOR_ID,
      conversationId: "conv-2",
      messageId: `adv2-msg-${idx + 1}`,
      message: `ADV2_${idx + 1}`,
    }),
  );
  let adv2Page0Fetches = 0;

  const harness = createHarness({
    currentUserId: STUDENT_ID,
    contactId: ADVISOR_ID,
    fetchHistory: async (targetContactId, page) => {
      if (targetContactId === OTHER_ADVISOR_ID) {
        if (page === 0) adv2Page0Fetches++;
        return paginateServerMessages(adv2Messages, page, 30);
      }
      return paginateServerMessages(adv1Messages, page, 30);
    },
  });

  await harness.coordinator.refreshHistory(ADVISOR_ID, { mode: "initial" });

  // User clicks hide on ADVISOR_ID (captured before switching), REST request is in flight
  const clickedContactId = ADVISOR_ID;
  const targetMessageId = "msg-05";

  // User switches to OTHER_ADVISOR_ID and loads 2 pages before the REST hide resolves
  harness.coordinator.setActiveContact(OTHER_ADVISOR_ID);
  await harness.coordinator.refreshHistory(OTHER_ADVISOR_ID, { mode: "initial" });
  await harness.coordinator.loadOlder();
  assert.equal(harness.getState().page, 1);
  assert.equal(harness.getMessages().length, 40);
  const fetchesBeforeCallback = adv2Page0Fetches;

  // Late REST callback for ADVISOR_ID runs now
  await harness.coordinator.handleLocalMutationSuccess("hide", targetMessageId, clickedContactId);

  assert.equal(adv2Page0Fetches, fetchesBeforeCallback);
  assert.equal(harness.getState().page, 1);
  assert.equal(harness.getState().hasNext, false);
  assert.equal(harness.getMessages().length, 40);
});

test("Pre-disconnect WS message recalled while offline is cleared on reconnect and not resurrected by late request A", async () => {
  const requestADeferred = createDeferred();
  const requestBDeferred = createDeferred();
  let fetchCount = 0;

  const harness = createHarness({
    currentUserId: ADVISOR_ID,
    contactId: STUDENT_ID,
    fetchHistory: async () => {
      fetchCount++;
      if (fetchCount === 1) {
        return requestADeferred.promise;
      }
      return requestBDeferred.promise;
    },
  });

  // 1. Advisor starts loading page 0 (Request A pending)
  const initialPromise = harness.coordinator.refreshHistory(STUDENT_ID, { mode: "initial" });

  // 2. WebSocket receives M while Request A is pending -> M buffered & displayed
  const preDisconnectMsg = {
    ...makeServerMessage(2, {
      senderId: STUDENT_ID,
      messageId: "msg-pre-disconnect",
      clientMessageId: "cid-pre-disconnect",
      message: "Recalled while offline",
    }),
    type: "CHAT",
  };
  harness.coordinator.handleIncomingMessage(preDisconnectMsg);
  assert.ok(harness.getMessages().some((m) => m.messageId === "msg-pre-disconnect"));

  // 3. Advisor disconnects, Student recalls M (Advisor misses MESSAGE_RECALLED), Advisor reconnects -> Request B
  const reconnectPromise = harness.coordinator.refreshHistory(STUDENT_ID, { mode: "reconnect" });

  // 4. Request B resolves first with fresh server history (without M)
  requestBDeferred.resolve(paginateServerMessages([makeServerMessage(1)], 0, 30));
  await reconnectPromise;

  const idsAfterB = harness.getMessages().map((m) => m.messageId);
  assert.equal(idsAfterB.includes("msg-pre-disconnect"), false);
  assert.deepEqual(idsAfterB, ["msg-01"]);

  // 5. Stale Request A resolves afterwards with old snapshot containing M -> must still be ignored
  requestADeferred.resolve(
    paginateServerMessages([makeServerMessage(1), preDisconnectMsg], 0, 30),
  );
  await initialPromise;

  const idsAfterA = harness.getMessages().map((m) => m.messageId);
  assert.equal(idsAfterA.includes("msg-pre-disconnect"), false);
  assert.deepEqual(idsAfterA, ["msg-01"]);
});

function clearEvent(message) {
  return { conversationId: CONV_ID, partnerId: ADVISOR_ID, clearedAt: message.createdAt };
}

function conversation(index, partnerId = ADVISOR_ID) {
  const message = makeServerMessage(index);
  return { conversationId: CONV_ID, partnerId, lastMessageAt: message.createdAt, unreadCount: 1 };
}

test("The list applies a new cutoff to open history before the clear event arrives", () => {
  const cutoffs = new Map();
  const { coordinator, getMessages } = createHarness({ clearedAtByPartner: cutoffs });
  const old = makeServerMessage(1);
  const fresh = makeServerMessage(3);
  const fetched = [{ ...conversation(3), clearedAt: makeServerMessage(2).createdAt }];
  coordinator.handleIncomingMessage(old);
  const applied = [];
  const apply = (event) => {
    applied.push(event);
    coordinator.handleConversationCleared(event);
  };
  syncConversationClears([conversation(1)], fetched, cutoffs, apply);
  assert.deepEqual(getMessages(), []);
  coordinator.handleIncomingMessage(fresh);
  syncConversationClears(fetched, fetched, cutoffs, apply);
  assert.deepEqual(applied, [clearEvent(makeServerMessage(2))]);
  assert.equal(coordinator.handleIncomingMessage(old), null);
  assert.deepEqual(getMessages().map((item) => item.messageId), [fresh.messageId]);
});

test("Repeated receipts for a different contact cannot discard a returning conversation", () => {
  const other = { ...conversation(1, OTHER_ADVISOR_ID), conversationId: "other" };
  const firstReceipt = { ...other, partnerLastReadAt: makeServerMessage(2).createdAt };
  const secondReceipt = { ...other, partnerLastReadAt: makeServerMessage(3).createdAt };
  const fresh = conversation(4);
  const result = mergeConversationList([other], [secondReceipt], [fresh, firstReceipt]);
  assert.deepEqual(result, [fresh, secondReceipt]);
});

test("A stale list cannot overwrite a new message or restore a cleared unread badge", () => {
  const old = conversation(1);
  const fresh = conversation(2);
  assert.deepEqual(mergeConversationList([old], [fresh], [old]), [fresh]);
  const read = { ...old, unreadCount: 0 };
  assert.deepEqual(mergeConversationList([old], [read], [old]), [read]);
  assert.deepEqual(mergeConversationList([old], [read], [fresh]), [fresh]);
});

test("A missing conversation with a newer socket message needs the server cutoff and unread count", () => {
  const before = { ...conversation(2), unreadCount: 2 };
  const incoming = { ...conversation(5), unreadCount: 3 };
  const other = conversation(1, OTHER_ADVISOR_ID);
  assert.equal(needsConversationReload([before], [incoming], []), true);
  assert.equal(needsConversationReload([before, other], [incoming, other], [other]), true);

  const clearedAt = makeServerMessage(3).createdAt;
  const refreshed = [{ ...conversation(5), clearedAt }];
  assert.equal(needsConversationReload([before], [incoming], refreshed), false);
  const cutoffs = new Map();
  syncConversationClears([incoming], refreshed, cutoffs, () => {});
  assert.equal(cutoffs.get(ADVISOR_ID), clearedAt);
  assert.deepEqual(mergeConversationList([before], [incoming], refreshed), refreshed);
});

test("A new conversation, read receipt or unchanged preview does not require another list request", () => {
  const old = conversation(2);
  assert.equal(needsConversationReload([], [old], []), false);
  assert.equal(needsConversationReload([old], [{ ...old, unreadCount: 0 }], []), false);
  assert.equal(needsConversationReload([old], [old], []), false);
  assert.equal(needsConversationReload([old], [conversation(5)], [conversation(4)]), false);
});

test("A reconnect keeps the latest message without counting messages from before the clear", () => {
  const before = { ...conversation(2), unreadCount: 2 };
  const clearedAt = makeServerMessage(3).createdAt;
  const snapshot = { ...conversation(4), clearedAt };
  const incoming = { ...conversation(5), unreadCount: 3 };
  const unread = new Map([[ADVISOR_ID, [Date.parse(incoming.lastMessageAt)]]]);

  const merged = mergeConversationList([before], [incoming], [snapshot], unread);
  assert.deepEqual(merged, [{ ...incoming, clearedAt, unreadCount: 2 }]);
});

test("Only new unread messages from this partner after the snapshot count after a clear", () => {
  const before = { ...conversation(2), unreadCount: 2 };
  const clearedAt = makeServerMessage(3).createdAt;
  const snapshot = { ...conversation(4), clearedAt };
  const latest = { ...conversation(6), unreadCount: 5 };
  const unread = new Map([
    [ADVISOR_ID, [4, 5, 6].map((n) => Date.parse(conversation(n).lastMessageAt))],
    [OTHER_ADVISOR_ID, [Date.parse(conversation(7).lastMessageAt)]],
  ]);

  const merged = mergeConversationList([before], [latest], [snapshot], unread);
  assert.deepEqual(merged, [{ ...latest, clearedAt, unreadCount: 3 }]);
});

test("A new cutoff does not count an outgoing message or restore a locally read badge", () => {
  const before = { ...conversation(2), unreadCount: 2 };
  const clearedAt = makeServerMessage(3).createdAt;
  const snapshot = { ...conversation(4), clearedAt };
  const outgoing = { ...conversation(5), unreadCount: 2 };
  const merged = mergeConversationList([before], [outgoing], [snapshot], new Map());
  assert.deepEqual(merged, [{ ...outgoing, clearedAt, unreadCount: 1 }]);

  const read = { ...outgoing, unreadCount: 0 };
  assert.deepEqual(mergeConversationList([before], [read], [snapshot]), [{ ...read, clearedAt }]);
});

test("Use the server unread count if the preview is newer than the last incoming message read", () => {
  const incoming = conversation(2);
  const latest = conversation(3);
  assert.equal(needsUnreadRefresh(latest, incoming.lastMessageAt), true);
  assert.equal(needsUnreadRefresh(latest, latest.lastMessageAt), false);
  assert.equal(needsUnreadRefresh({ ...latest, unreadCount: 0 }, incoming.lastMessageAt), false);
});

test("Clear hides messages through the cutoff and preserves a newer CHAT delivered first", () => {
  const { coordinator, getMessages } = createHarness({});
  const old = makeServerMessage(1);
  const boundary = makeServerMessage(2, { senderId: ADVISOR_ID });
  const fresh = makeServerMessage(3, { senderId: ADVISOR_ID });
  fresh.createdAt = new Date(Date.parse(boundary.createdAt) + 1).toISOString();
  const other = makeServerMessage(4, { senderId: OTHER_ADVISOR_ID, conversationId: "other" });
  for (const message of [old, boundary, fresh, other]) coordinator.handleIncomingMessage(message);

  coordinator.handleConversationCleared(clearEvent(boundary));
  coordinator.handleConversationCleared(clearEvent(old));
  assert.equal(coordinator.handleIncomingMessage(old), null);
  assert.equal(coordinator.handleIncomingMessage(boundary), null);
  coordinator.handleIncomingMessage(fresh);
  assert.deepEqual(getMessages().map((m) => m.messageId), [fresh.messageId, other.messageId]);
});

for (const page of [0, 1]) {
  test(`Clear invalidates a pending history request for page ${page}`, async () => {
    const deferred = createDeferred();
    const previous = [makeServerMessage(1), makeServerMessage(2)];
    const { coordinator, getMessages, getState } = createHarness({
      fetchHistory: async (_, number) => number === page
        ? deferred.promise : paginateServerMessages(previous, number, 1),
    });
    if (page === 1) await coordinator.refreshHistory(ADVISOR_ID);
    const pending = page === 0 ? coordinator.refreshHistory(ADVISOR_ID) : coordinator.loadOlder();
    assert.equal(getState().isFetchingHistory, true);
    coordinator.handleConversationCleared(clearEvent(previous[1]));
    coordinator.handleIncomingMessage(makeServerMessage(3));
    deferred.resolve(paginateServerMessages(previous, page, 1));
    await pending;
    assert.deepEqual(getMessages().map((m) => m.messageId), ["msg-03"]);
    assert.equal(getState().isFetchingHistory, false);
    assert.equal(getState().hasNext, false);
  });
}

test("Reconnect applies the server cutoff to buffered live messages and later history", async () => {
  const old = makeServerMessage(1);
  const fresh = makeServerMessage(2);
  const { coordinator, getMessages } = createHarness({
    fetchHistory: async () => ({
      ...paginateServerMessages([old, fresh], 0),
      clearedAt: old.createdAt,
    }),
  });
  const pending = coordinator.refreshHistory(ADVISOR_ID, { mode: "reconnect" });
  coordinator.handleIncomingMessage(old);
  coordinator.handleIncomingMessage(fresh);
  await pending;
  assert.equal(coordinator.handleIncomingMessage(old), null);
  assert.deepEqual(getMessages().map((m) => m.messageId), [fresh.messageId]);
});
