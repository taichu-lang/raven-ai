"use client";

import { EventStreamContentType, fetchEventSource } from "@microsoft/fetch-event-source";
import { useRavenPlatform } from "base-ui/platform";
import { Conversation } from "base-ui/types/chat";
import { ModelKind } from "base-ui/types/models";
import {
  ImageAspectRatio,
  ImageQuality,
  Message,
  QuestionToolArgs,
  Skill,
  ToolCallContent,
  ToolResultContent,
  Turn,
  useActiveTurnActions,
} from "hero-next/chat";
import { absolutizeMedia } from "../chat/api";
import { useConversationMutations } from "./useConversationMutations";
import { useGenerativeMode } from "./useGenerativeMode";

// One turn represents one conversation round, beginning with a user message.
// One turn consists of one or more iterations, ex: llm -> function -> llm.
// So one user input might receive multiple assistant messages.
const EventType = {
  ConversationStart: "conversation.start",
  TurnStart: "turn.start",
  ReasoningDelta: "llm.reasoning.delta",
  Delta: "llm.delta",
  IterationDone: "llm.complete",
  ToolCall: "tool.call",
  ToolResult: "tool.result",
  TurnEnd: "turn.end",
  HumanInLoop: "runtime.hitl",
} as const;

// The params of a text turn; the image model takes none.
export interface TextParams {
  skills?: Skill[];
  // Text picked from earlier assistant messages, as extra context for this message.
  selections?: string[];
}

// The params of an image turn.
export interface ImageParams {
  aspect_ratio?: ImageAspectRatio;
  quality?: ImageQuality;
  // The media id of the image to edit. The mask applies to it, so it is kept apart from the attachments.
  primary?: string;
  // The media id of a png of the primary image's size, whose transparent pixels mark the region to edit.
  // Without it the whole image is edited.
  mask?: string;
}

// The user's answers to a pending question tool call.
interface Resumption {
  // The id and name of the tool call that asked the questions.
  id: string;
  name: string;
  // question id -> the selected option label.
  answers: Record<string, string>;
}

// A request either starts a new turn (text) or resumes a turn paused by human-in-the-loop (resume). The
// prompt, the model and the attachments are common to both kinds; text_params is read only in a text turn and
// image_params only in an image turn.
export interface ChatRequest {
  kind: ModelKind;
  // The main model: the preferred chat model, or the preferred image model in image mode.
  model: string;
  prompt?: string;
  // The media ids of the library media attached to the message; the reference images of an image edit.
  attachments?: string[];
  text_params?: TextParams;
  image_params?: ImageParams;
  resume?: Resumption;
}

// A chat request as the composer builds it: the kind follows the generative mode, and the model the preference
// of the kind, both are filled in when it is sent.
export type ChatMessageRequest = Omit<ChatRequest, "model" | "kind">;

interface TurnStartEventData {
  conversation_id: string;
  turn_seq: number;
  messages: Message[];
}

export function useEventSource() {
  const {
    startTurn,
    endTurn,
    failTurn,
    onStream,
    onReasoningStream,
    onToolCall,
    onToolResult,
    onStreamDone,
    beginRequest,
    endRequest,
    onConfirmation,
  } = useActiveTurnActions();
  const { onConversationCreated } = useConversationMutations();
  const textModel = useGenerativeMode((s) => s.textModel);
  const imageModel = useGenerativeMode((s) => s.imageModel);
  const mode = useGenerativeMode((s) => s.kind);
  const { baseUrl, fetch } = useRavenPlatform();
  const parseMessage = (data: string) => absolutizeMedia([JSON.parse(data) as Message], baseUrl)[0];

  // Message flow on the stream. A turn (one user message) spans one or more iterations; each iteration is one
  // model call, optionally preceded by the tool calls that feed it:
  //
  //   conversation.start      once per conversation; no strict ordering with
  //                           turn.start: the backend emits it asynchronously.
  //   turn.start
  //   |
  //   |  iteration 1
  //   |    tool.call           only when tools are involved, e.g. a skill;
  //   |    ...                 tools run in parallel, so tool.call and
  //   |    tool.result         tool.result interleave.
  //   |    llm.delta           the model is called only after all tools
  //   |    ...                 of this iteration finish, so the first
  //   |    llm.complete        llm.delta means the tool calls are done;
  //   |                       llm.complete ends the iteration, not the turn.
  //   |
  //   |  iteration 2..n        happens when the previous iteration's model
  //   |    ...                 reply requests more tools; same shape as above.
  //   |
  //   turn.end                 after the final iteration.
  //
  const sendChatMessage = async (
    request: ChatMessageRequest,
    url: string,
    onTurnStarted?: (id: string) => void,
  ) => {
    const onConversationStart = (data: string) => {
      const c = JSON.parse(data) as Conversation;
      onConversationCreated(c);
    };

    // Before agent execution, a metadata event will be accepted, which belongs to each turn.
    const onTurnStart = (data: string) => {
      // The 'assistant_id' returns from the server, and is immutable, then the message list will not be
      // re-rendered.
      const meta = JSON.parse(data) as TurnStartEventData;
      const messages = absolutizeMedia(meta.messages ?? [], baseUrl);
      // A resumed turn carries no new user message; the store keeps the open turn so the resumed stream
      // continues it instead of splitting it.
      startTurn(meta.turn_seq, messages, meta.conversation_id);
      if (messages.length) {
        onTurnStarted?.(messages[0].id);
      }
    };

    const onReasoningDelta = (data: string) => {
      const message = JSON.parse(data) as Message;
      for (const content of message.contents) {
        if (content.type === "text") {
          onReasoningStream(message.id, content.text);
        }
      }
    };

    const onDelta = (data: string) => {
      const message = JSON.parse(data) as Message;
      for (const content of message.contents) {
        if (content.type === "text") {
          onStream(message.id, content.text);
        }
      }
    };

    const onAssistantComplete = (data: string) => {
      const message = parseMessage(data);
      onStreamDone(message);
    };

    // The result of a tool call made in a previous iteration. Attach it to the matching ToolCallContent
    // instead of appending a standalone tool message, so the tool call card can show the outcome.
    const onToolResultMessage = (data: string) => {
      const message = parseMessage(data);
      const results = message.contents.filter(
        (content): content is ToolResultContent => content.type === "tool_result",
      );
      onToolResult(results);
    };

    const onHumanConfirmation = (data: string) => {
      const message = JSON.parse(data) as ToolCallContent[];
      const confirmation = message.map((m) => {
        // The tool arguments may double-encode `questions` as a JSON string instead of an array (JSON.parse
        // only decodes one level), so normalize it here and let consumers always see QuestionToolArgs.
        const args = JSON.parse(m.arguments) as { questions: QuestionToolArgs["questions"] | string };
        const questions =
          typeof args.questions === "string"
            ? (JSON.parse(args.questions) as QuestionToolArgs["questions"])
            : args.questions;
        return {
          id: m.id,
          name: m.name,
          arguments: { questions },
        };
      });
      onConfirmation(confirmation);
    };

    const onTurnEnd = (data: string) => {
      const turn = JSON.parse(data) as Partial<Turn>;
      endTurn(turn);
    };

    // The sample events keep one event per line, so they are not wrapped.
    /* eslint-disable comment-length/limit-single-line-comments */
    // event: llm.reasoning.delta, data: {"id":"msg_5281e7e2-212a-4273-b3f7-8acbe9ce9960","role":"assistant","contents":[{"text":"The","type":"text"}]}
    // event: llm.delta, data: {"id":"msg_0362e91557a3ba07006ac45f1a9b9887d0b9ffe543b0ccedaf","role":"assistant","contents":[{"text":"Hello","type":"text"}]}
    // event: llm.complete, data: {"id":"resp_0362e91557a3ba07006ac45f19f79087d09eecad0a0426e5a4","role":"assistant","contents":[{"text":"Hello! How can I help you today? 😊","type":"text"}]}
    // or:
    // event: llm.complete, data: {"id":"resp_96779961-2de2-9a43-8df5-cbad1c018e9a","role":"assistant","contents":[{"id":"msg_5281e7e2-212a-4273-b3f7-8acbe9ce9960","summary":"The user just says \"旅行路线规划\" (travel route planning) in Chinese. Very vague. I should ask clarifying questions. I should use the question tool to gather details. But maybe I should first respond conversationally in Chinese, and ask questions.\n\nLet me use the question tool with up to 3 questions: destination, travel dates/duration, style/party composition. Actually, the key info needed: 目的地, 天数/时间, 出行人数与偏好. Budget too. Let me limit to 3 questions.\n\nLet me ask:\n1. 目的地 (where) — options like 国内城市, 周边国家, 还没定/需要推荐... \n2. 天数与时间\n3. 旅行风格\n\nActually for destination, options are hard. Let me offer: \"还没定，帮我推荐\", \"国内短途\", \"长线/出境\". Hmm, better: ask about destination type.\n\nI'll keep it warm and concise, in Chinese.","type":"reasoning"},{"text":"好呀，帮你规划！不过得先摸清几个关键信息，不然容易做成一份\"看着挺美但走不动\"的行程 😄\n\n先回答我这几个问题：\n\n","type":"text"},{"id":"call_f39a869e513d456c832a8d88","name":"question","arguments":"{\"questions\": \"[{\\\"id\\\": \\\"destination\\\", \\\"header\\\": \\\"目的地\\\", \\\"question\\\": \\\"这次想去哪儿？\\\", \\\"options\\\": [{\\\"label\\\": \\\"还没定，帮我推荐\\\", \\\"description\\\": \\\"告诉我出发城市和季节，我给你几个候选路线对比\\\"}, {\\\"label\\\": \\\"已经有明确目的地\\\", \\\"description\\\": \\\"直接说城市/地区，我按那里排行程\\\"}, {\\\"label\\\": \\\"出境游\\\", \\\"description\\\": \\\"日本、东南亚、欧洲等，需要考虑签证和交通衔接\\\"}]}, {\\\"id\\\": \\\"duration\\\", \\\"header\\\": \\\"天数时间\\\", \\\"question\\\": \\\"大概玩几天，什么时候出发？\\\", \\\"options\\\": [{\\\"label\\\": \\\"周末 2-3 天\\\", \\\"description\\\": \\\"节奏紧凑，主打一个核心区域\\\"}, {\\\"label\\\": \\\"4-6 天\\\", \\\"description\\\": \\\"一条主线 + 一两个周边点\\\"}, {\\\"label\\\": \\\"7 天以上\\\", \\\"description\\\": \\\"可以多城市串联，需要留出缓冲日\\\"}]}, {\\\"id\\\": \\\"style\\\", \\\"header\\\": \\\"风格偏好\\\", \\\"question\\\": \\\"你更想要什么样的节奏和内容？\\\", \\\"options\\\": [{\\\"label\\\": \\\"松弛慢游\\\", \\\"description\\\": \\\"每天 1-2 个点，睡到自然醒，重体验不赶场\\\"}, {\\\"label\\\": \\\"经典打卡全覆盖\\\", \\\"description\\\": \\\"把必去景点尽量排进去，接受早出晚归\\\"}, {\\\"label\\\": \\\"自然风光/徒步\\\", \\\"description\\\": \\\"山川湖海优先，博物馆商圈往后排\\\"}, {\\\"label\\\": \\\"美食与在地生活\\\", \\\"description\\\": \\\"以小馆子、市集、街区漫游为主线\\\"}]}]\"}","type":"tool_call"}]}
    // event: tool.result, data: {"id":"msg_0362e91557a3ba07006ac45f1a9b9887d0b9ffe543b0ccedaf","role":"tool","contents":[{"type":"tool_result","tool_call_id":"call_01","name":"search","result":"..."}]}
    // event: turn.end, data: [DONE]
    /* eslint-enable comment-length/limit-single-line-comments */

    // The controller is created and registered in the chat store, not passed in by the caller: its lifetime
    // must follow the request (which spans the landing page -> conversation page navigation for the first
    // turn), not the composer component that triggered the submit. beginRequest also aborts any previous
    // in-flight request, and the page's cancel button (cancelRequest) aborts this one through the same store.
    // beginRequest also dismisses a pending confirmation, which a resume request answers. An image edit always
    // runs the image model, whatever the mode of the composer.
    const kind: ModelKind = request.image_params?.primary ? "image" : mode;
    const selected = kind === "image" ? imageModel : textModel;
    // A model of a custom provider is routed by the query, the body only names the model.
    const endpoint = selected?.provider_id ? `${url}?provider_id=${selected.provider_id}` : url;
    const abort = beginRequest();
    try {
      await fetchEventSource(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...request,
          kind,
          // Image mode runs the image model, chat mode the chat model; null lets the server pick its default.
          model: selected?.model ?? null,
        }),
        signal: abort.signal,
        // Carries the auth of the platform (ex: the bearer token on desktop, which has no session cookie).
        fetch,
        onmessage(ev) {
          switch (ev.event) {
            case "error":
              console.error("on error: ", ev.data);
              failTurn(abort);
              break;

            case EventType.ConversationStart:
              onConversationStart(ev.data);
              break;

            case EventType.TurnStart:
              onTurnStart(ev.data);
              break;

            case EventType.ReasoningDelta:
              onReasoningDelta(ev.data);
              break;

            case EventType.Delta:
              onDelta(ev.data);
              break;

            case EventType.IterationDone:
              onAssistantComplete(ev.data);
              break;

            case EventType.ToolCall:
              onToolCall();
              break;

            case EventType.ToolResult:
              onToolResultMessage(ev.data);
              break;

            case EventType.TurnEnd:
              // The agent sends turn.end even if an approval is pending, to release the resources bound to
              // the turn. endTurn keeps the turn open in that case and settles it otherwise.
              onTurnEnd(ev.data);
              break;

            case EventType.HumanInLoop:
              onHumanConfirmation(ev.data);
              break;

            default:
              console.log("on message: ", ev.event, ev.data);
              break;
          }
        },
        async onopen(response) {
          if (response.ok && response.headers.get("content-type")?.startsWith(EventStreamContentType)) {
            return;
          }

          // A request refused before the turn starts gets a JSON answer when the api is called directly
          // (desktop); the web route turns it into an error event instead. Keep the status and the body.
          const body = await response.text().catch(() => "");
          throw new Error(`chat request refused: ${response.status} ${body}`);
        },
        onclose() {
          // close streaming.
        },
        onerror(err) {
          // throw the error, otherwise sse connection will be reconnected.
          throw err;
        },
        // Do not close the connection when the page is hidden, user might open put the page in the
        // background, do something else, and return to the page to check the result.
        openWhenHidden: true,
      });
    } catch (err) {
      // handle the error thrown by `onerror` callback.
      console.error("on error: ", err);
      failTurn(abort);
    } finally {
      // The stream settled (turn.end, error, or aborted by cancelRequest, which resolves
      // without throwing). Unregister the controller; the identity check inside endRequest
      // makes this a no-op if a newer request has already superseded this one.
      endRequest(abort);
    }
  };

  return { sendChatMessage };
}
