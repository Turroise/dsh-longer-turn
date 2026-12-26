window.__ModuleLoader__.load({id:`@deepseek-ai/dsh-client-ui-chat`,factory:require=>{var module={exports:{}};var exports=module.exports;Object.defineProperty(exports,Symbol.toStringTag,{value:`Module`});globalThis.__UI_CHAT_BUILD__="turn-resident-ui-patch";var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from2, except, desc) => {
  if (from2 && typeof from2 === "object" || typeof from2 === "function") {
    for (let key of __getOwnPropNames(from2))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from2[key], enumerable: !(desc = __getOwnPropDesc(from2, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// source/ui-chat/client/index.ts
var index_exports = {};
__export(index_exports, {
  EMPTY_CHAT_SNAPSHOT: () => EMPTY_CHAT_SNAPSHOT,
  apply: () => apply,
  inject: () => inject,
  isRunningTool: () => isRunningTool,
  isSettledTool: () => isSettledTool
});
module.exports = __toCommonJS(index_exports);

// source/ui-chat/client/apply.ts
var import_dsh_client_store8 = require("@deepseek-ai/dsh-client-store");

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-util-workspace-path/lib/index.js
var FILE_ADDRESS_PREFIX = "dsh-resource://file/";
function encodeSegment(segment) {
  return encodeURIComponent(segment).replace(/%3A/gi, ":");
}
function encodePath(path) {
  return path.split("/").map(encodeSegment).join("/");
}
function sessionFileAddress(sessionId, path, hostId) {
  const normalized = path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
  const query = hostId !== void 0 && hostId.length > 0 ? `?host=${encodeURIComponent(hostId)}` : "";
  return `${FILE_ADDRESS_PREFIX}session/${encodeSegment(sessionId)}/${encodePath(normalized)}${query}`;
}
function resolveWorkingDirectory(projected, fallback) {
  return typeof projected === "string" ? projected : fallback;
}
function listedWorkingDirectory(list, id) {
  const row = Object.hasOwn(list.byId, id) ? list.byId[id] : void 0;
  return resolveWorkingDirectory(row?.projectionValues?.workingDirectory, row?.cwd);
}
function isWindowsStylePath(value) {
  return /^[A-Za-z]:[/\\]/.test(value) || value.startsWith("\\\\");
}
function isAbsoluteWorkspacePath(path) {
  return path.startsWith("/") || isWindowsStylePath(path);
}
function resolveWorkspacePath(cwd, path) {
  if (isAbsoluteWorkspacePath(path)) return path;
  if (cwd === void 0 || cwd === "") return path;
  const separator = isWindowsStylePath(cwd) && cwd.includes("\\") ? "\\" : "/";
  return `${cwd.replace(/[/\\]+$/, "")}${separator}${path.replace(/^(?:\.?[/\\])+/, "")}`;
}
function fileAddressFor(sessionId, cwd, path, hostId) {
  return sessionFileAddress(sessionId, resolveWorkspacePath(cwd, path), hostId);
}
function fileMediaUrl(base, path) {
  if (!/^https?:/u.test(base) && !base.startsWith("dsh-app://app/") || !isAbsoluteWorkspacePath(path) || /^[/\\]{2}/u.test(path) || /[\u0000-\u001f\u007f]/u.test(path)) return void 0;
  return new URL(`api/file?path=${encodeURIComponent(path)}`, base).href;
}

// source/ui-chat/client/contract/snapshot.ts
var EMPTY_LIST = [];
var EMPTY_TIMELINE = { turnOrder: EMPTY_LIST, turns: /* @__PURE__ */ new Map() };
var EMPTY_NODE_SOURCE = {
  getSnapshot: () => void 0,
  subscribe: () => () => {
  }
};
var EMPTY_BOTTOM_SOURCE = {
  getSnapshot: () => false,
  subscribe: () => () => {
  }
};
var EMPTY_NODE_PROCESS_SOURCE = {
  getSnapshot: () => void 0,
  subscribe: () => () => {
  }
};
var EMPTY_TURN_NODE_SOURCE = {
  getSnapshot: () => EMPTY_LIST,
  subscribe: () => () => {
  }
};
var EMPTY_CHAT_SNAPSHOT = {
  order: EMPTY_LIST,
  nodes: {
    get: () => void 0,
    source: () => EMPTY_NODE_SOURCE,
    bottomSource: () => EMPTY_BOTTOM_SOURCE,
    turnDataSource: () => EMPTY_TURN_NODE_SOURCE,
    processSource: () => EMPTY_NODE_PROCESS_SOURCE,
    values: () => EMPTY_LIST
  },
  locations: {
    getTurn: () => EMPTY_LIST,
    getStep: () => EMPTY_LIST
  },
  navigation: {
    items: () => EMPTY_LIST
  },
  timeline: EMPTY_TIMELINE
};

// source/ui-chat/client/chat/ApprovalCommand.tsx
function commandOf(call) {
  if (call === void 0) return void 0;
  try {
    const args = JSON.parse(call.argsRaw);
    const command = call.name === "terminal_send" ? args.text : args.command;
    return typeof command === "string" && command.length > 0 ? command : void 0;
  } catch {
    return void 0;
  }
}
function ApprovalCommand({ callId, useChat }) {
  const command = useChat((snapshot2) => {
    for (const node of snapshot2.nodes.values()) {
      const root = node.kind === "tool-call" ? node.data.root : void 0;
      if (root !== void 0 && root.callId === callId && !("kind" in root) && root.phase === "start") return commandOf(root);
    }
    return void 0;
  });
  return command ?? null;
}

// source/ui-chat/client/file-path.ts
function sessionExecutionHost(ctx, sessionId) {
  return ctx.sessions.binding(sessionId)?.session.projections.faceOf("workingDirectoryHost").getSnapshot() ?? void 0;
}
function sessionFilePath(ctx, sessionId) {
  return (path) => {
    const host = sessionExecutionHost(ctx, sessionId);
    const cwd = host?.cwd ?? listedWorkingDirectory(ctx.sessions.list.getSnapshot(), sessionId);
    return resolveWorkspacePath(cwd, path);
  };
}

// source/ui-chat/client/chat/ChatView.tsx
var import_react11 = require("react");
var import_client = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/contract/group-tree.ts
var DEPTH = { exchange: 0, input: 1, turn: 2, process: 3 };
function isAtOrOutside(node, position) {
  return node.groupTree !== void 0 && DEPTH[node.groupTree] <= DEPTH[position];
}

// source/ui-chat/client/markdown-labels.ts
function markdownLabels(t) {
  return {
    code: { copyLabel: t("copy"), copiedLabel: t("copied"), toolbarLabels: { codeLabel: t("codeBlock.title"), wrapLabel: t("codeBlock.wrap"), unwrapLabel: t("codeBlock.unwrap") } },
    footnotes: t("markdown.footnotes")
  };
}

// source/ui-chat/client/chat/TurnNavigator.tsx
var import_react = require("react");
var import_react_virtual = require("@tanstack/react-virtual");

var TurnNavigator_default = { "slot": "uic_2b5afd56_slot", "frame": "uic_2b5afd56_frame", "scroller": "uic_2b5afd56_scroller", "fadeTop": "uic_2b5afd56_fadeTop", "fadeBottom": "uic_2b5afd56_fadeBottom", "marks": "uic_2b5afd56_marks", "mark": "uic_2b5afd56_mark", "markUnloaded": "uic_2b5afd56_markUnloaded", "markPreview": "uic_2b5afd56_markPreview", "markBusy": "uic_2b5afd56_markBusy", "markActive": "uic_2b5afd56_markActive", "preview": "uic_2b5afd56_preview", "previewPrompt": "uic_2b5afd56_previewPrompt", "previewResponse": "uic_2b5afd56_previewResponse" };

// source/ui-chat/client/chat/TurnNavigator.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var TURN_SPACING_PX = 10;
var RAIL_INSET_PX = 6;
var FADE_PX = 24;
function preferredScrollBehavior() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
var TurnMark = (0, import_react.memo)(function TurnMark2({
  item,
  index,
  active,
  busy,
  previewId,
  registerElement,
  onNavigate,
  onPreview,
  onFocusChange,
  t
}) {
  const classes = [TurnNavigator_default.mark];
  if (item.anchor.kind === "unloaded") classes.push(TurnNavigator_default.markUnloaded);
  if (active) classes.push(TurnNavigator_default.markActive);
  else if (previewId !== void 0) classes.push(TurnNavigator_default.markPreview);
  if (busy) classes.push(TurnNavigator_default.markBusy);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "button",
    {
      ref: registerElement,
      "data-index": index,
      type: "button",
      className: classes.join(" "),
      "aria-label": t(
        item.anchor.kind === "loaded" ? "chat.turnNavigation.jump" : "chat.turnNavigation.jumpLoad",
        { turn: item.turn }
      ),
      "aria-current": active ? "true" : void 0,
      "aria-busy": busy ? "true" : void 0,
      "aria-describedby": previewId,
      onPointerMove: () => {
        onPreview(item.turn);
      },
      onClick: () => {
        onNavigate(item);
      },
      onFocus: () => {
        onFocusChange(item.turn);
      },
      onBlur: () => {
        onFocusChange(null);
      }
    }
  );
});
function TurnNavigatorRail({ items, activeTurn, busyTurn, onNavigate, onHiddenBlur, t }, ref) {
  const [previewTurn, setPreviewTurn] = (0, import_react.useState)(null);
  const [focusedTurn, setFocusedTurn] = (0, import_react.useState)(null);
  const scrollerRef = (0, import_react.useRef)(null);
  const initialization = (0, import_react.useRef)({
    placed: false,
    index: 0,
    follow: null,
    publishOffset: null
  });
  const pointerInsideRef = (0, import_react.useRef)(false);
  const previewId = (0, import_react.useId)();
  const turnIndexes = (0, import_react.useMemo)(() => {
    const indexes = /* @__PURE__ */ new Map();
    items.forEach((item, index) => {
      indexes.set(item.turn, index);
    });
    return indexes;
  }, [items]);
  const activeIndex = activeTurn === null ? void 0 : turnIndexes.get(activeTurn);
  (0, import_react.useLayoutEffect)(() => {
    initialization.current.index = activeIndex ?? 0;
  }, [activeIndex]);
  const focusedIndex = focusedTurn === null ? void 0 : turnIndexes.get(focusedTurn);
  const previewIndex = previewTurn === null ? void 0 : turnIndexes.get(previewTurn);
  const onFocusChange = (0, import_react.useCallback)((turn) => {
    setFocusedTurn(turn);
    setPreviewTurn(turn);
  }, []);
  const virtualizer = (0, import_react_virtual.useVirtualizer)({
    count: items.length,
    enabled: items.length >= 2,
    directDomUpdates: true,
    directDomUpdatesMode: "transform",
    useScrollendEvent: true,
    getScrollElement: (0, import_react.useCallback)(() => scrollerRef.current, []),
    getItemKey: (0, import_react.useCallback)((index) => items[index]?.turn ?? index, [items]),
    estimateSize: () => TURN_SPACING_PX,
    measureElement: () => TURN_SPACING_PX,
    initialRect: { width: 0, height: 0 },
    initialOffset: 0,
    scrollToFn: (offset, options, instance) => {
      if (initialization.current.placed) (0, import_react_virtual.elementScroll)(offset, options, instance);
    },
    observeElementOffset: (instance, notify) => {
      initialization.current.publishOffset = notify;
      const dispose = (0, import_react_virtual.observeElementOffset)(instance, notify);
      return () => {
        dispose?.();
        initialization.current.placed = false;
        initialization.current.follow = null;
        initialization.current.publishOffset = null;
      };
    },
    observeElementRect: (instance, notify) => {
      const element = instance.scrollElement;
      const Observer = instance.targetWindow?.ResizeObserver;
      if (element === null || Observer === void 0) return;
      const observer = new Observer(([entry]) => {
        if (entry === void 0) return;
        const box = entry.borderBoxSize[0];
        const rect = {
          width: Math.round(box?.inlineSize ?? entry.contentRect.width),
          height: Math.round(box?.blockSize ?? entry.contentRect.height)
        };
        const initial = initialization.current;
        if (!initial.placed && rect.height > 0) {
          const max = Math.max(0, instance.getTotalSize() - rect.height);
          const center = initial.index * TURN_SPACING_PX + RAIL_INSET_PX;
          const target = Math.max(0, Math.min(max, center - rect.height / 2));
          initial.placed = true;
          initial.follow = { index: initial.index, count: instance.options.count, height: rect.height };
          element.scrollTop = target;
          initial.publishOffset?.(target, false);
        }
        notify(rect);
      });
      observer.observe(element, { box: "border-box" });
      return () => {
        observer.disconnect();
      };
    },
    paddingStart: RAIL_INSET_PX - TURN_SPACING_PX / 2,
    paddingEnd: RAIL_INSET_PX - TURN_SPACING_PX / 2,
    scrollPaddingStart: FADE_PX,
    scrollPaddingEnd: FADE_PX,
    overscan: 3,
    rangeExtractor: (0, import_react.useCallback)((range) => {
      const indexes = (0, import_react_virtual.defaultRangeExtractor)(range);
      if (focusedIndex !== void 0) {
        const last = Math.min(range.count - 1, focusedIndex + 1);
        for (let index = Math.max(0, focusedIndex - 1); index <= last; index++) {
          if (!indexes.includes(index)) indexes.push(index);
        }
        indexes.sort((left, right) => left - right);
      }
      return indexes;
    }, [focusedIndex])
  });
  const scrollTop = virtualizer.scrollOffset ?? 0;
  const viewHeight = virtualizer.scrollRect?.height ?? 0;
  const virtualItems = virtualizer.getVirtualItems();
  const scrollToIndex = (0, import_react.useCallback)((index, reveal, behavior = preferredScrollBehavior()) => {
    const item = virtualizer.measurementsCache[index];
    const height = virtualizer.scrollRect?.height ?? 0;
    if (item === void 0 || height <= 0) return;
    const current = virtualizer.scrollOffset ?? 0;
    const center = item.start + item.size / 2;
    if (reveal === "if-needed") {
      const { scrollPaddingStart, scrollPaddingEnd } = virtualizer.options;
      if (center >= current + scrollPaddingStart && center <= current + height - scrollPaddingEnd) return;
    }
    const target = center - height / 2;
    const max = Math.max(0, virtualizer.getTotalSize() - height);
    const delta = Math.max(0, Math.min(max, target)) - current;
    if (delta !== 0) virtualizer.scrollBy(delta, { behavior });
  }, [virtualizer]);
  (0, import_react.useImperativeHandle)(ref, () => ({
    activateTurn(turn) {
      const index = turnIndexes.get(turn);
      const item = index === void 0 ? void 0 : items[index];
      if (item !== void 0) onNavigate(item);
    },
    scrollToTurn(turn) {
      const index = turnIndexes.get(turn);
      if (index !== void 0) scrollToIndex(index, "always");
    }
  }), [items, turnIndexes, onNavigate, scrollToIndex]);
  (0, import_react.useEffect)(() => {
    if (viewHeight <= 0) {
      initialization.current.follow = null;
      return;
    }
    if (activeIndex === void 0 || pointerInsideRef.current) return;
    const previous = initialization.current.follow;
    if (previous?.index === activeIndex && previous.count === items.length && previous.height === viewHeight) return;
    initialization.current.follow = { index: activeIndex, count: items.length, height: viewHeight };
    const behavior = previous?.count === items.length && previous.height === viewHeight ? preferredScrollBehavior() : "instant";
    scrollToIndex(activeIndex, "if-needed", behavior);
  }, [activeIndex, items.length, viewHeight, scrollToIndex]);
  if (items.length < 2) return null;
  const preview2 = previewIndex === void 0 ? void 0 : items[previewIndex];
  const previewPosition = virtualItems.find((item) => item.index === previewIndex);
  const fadeClasses = [TurnNavigator_default.scroller];
  if (scrollTop > 1) fadeClasses.push(TurnNavigator_default.fadeTop);
  if (scrollTop < virtualizer.getTotalSize() - viewHeight - 1) fadeClasses.push(TurnNavigator_default.fadeBottom);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: TurnNavigator_default.slot, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "nav",
    {
      className: TurnNavigator_default.frame,
      "aria-label": t("chat.turnNavigation.label"),
      onBlur: (event) => {
        if (event.relatedTarget === null && getComputedStyle(event.currentTarget).display === "none") onHiddenBlur?.();
      },
      onPointerEnter: () => {
        pointerInsideRef.current = true;
      },
      onPointerLeave: () => {
        pointerInsideRef.current = false;
        setPreviewTurn(null);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: scrollerRef, className: fadeClasses.join(" "), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: virtualizer.containerRef, className: TurnNavigator_default.marks, children: virtualItems.map(({ index, key }) => {
          const item = items[index];
          if (item === void 0) return null;
          return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            TurnMark,
            {
              item,
              index,
              active: item.turn === activeTurn,
              busy: item.turn === busyTurn,
              previewId: item.turn === previewTurn ? previewId : void 0,
              registerElement: virtualizer.measureElement,
              onNavigate,
              onPreview: setPreviewTurn,
              onFocusChange,
              t
            },
            key
          );
        }) }) }),
        preview2 !== void 0 && previewPosition !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "div",
          {
            id: previewId,
            role: "tooltip",
            className: TurnNavigator_default.preview,
            style: {
              "--turn-preview-center": `${String(previewPosition.start + previewPosition.size / 2 - scrollTop)}px`
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: TurnNavigator_default.previewPrompt, children: preview2.prompt || t("chat.turnNavigation.turn", { turn: preview2.turn }) }),
              preview2.response !== "" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: TurnNavigator_default.previewResponse, children: preview2.response })
            ]
          }
        )
      ]
    }
  ) });
}
var TurnNavigator = (0, import_react.memo)((0, import_react.forwardRef)(TurnNavigatorRail));

// source/ui-chat/client/chat/ChatAside.tsx
var import_react2 = require("react");

var ChatView_default = { "frame": "uic_fc09df10_frame", "root": "uic_fc09df10_root", "scroll": "uic_fc09df10_scroll", "column": "uic_fc09df10_column", "older": "uic_fc09df10_older", "running": "uic_fc09df10_running", "flowItem": "uic_fc09df10_flowItem", "turnSpacer": "uic_fc09df10_turnSpacer", "callRow": "uic_fc09df10_callRow", "hint": "uic_fc09df10_hint", "runningDivider": "uic_fc09df10_runningDivider", "runningContent": "uic_fc09df10_runningContent", "runningText": "uic_fc09df10_runningText", "runningIcon": "uic_fc09df10_runningIcon", "runningWhaleAnimated": "uic_fc09df10_runningWhaleAnimated", "runningWhaleStill": "uic_fc09df10_runningWhaleStill", "openError": "uic_fc09df10_openError", "historyHidden": "uic_fc09df10_historyHidden", "asideSlot": "uic_fc09df10_asideSlot", "toBottomSlot": "uic_fc09df10_toBottomSlot", "toBottom": "uic_fc09df10_toBottom", "modalAction": "uic_fc09df10_modalAction", "textInteraction": "uic_fc09df10_textInteraction" };

// source/ui-chat/client/chat/ChatAside.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var ChatAside = (0, import_react2.memo)(function ChatAside2({ renderSlot }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: ChatView_default.asideSlot, "data-chat-aside": "", children: renderSlot("conversation.chat.aside", {}) });
});

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-brand/lib/index.js
function brandString(value) {
  return value;
}
function brandNumber(value) {
  return value;
}

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-session/lib/types/surface.js
var SURFACE_EVENT_TYPES = /* @__PURE__ */ new Set([
  "system/message",
  "developer/message",
  "user/message",
  "assistant/message",
  "tool/result"
]);
function isSurfaceEvent(event) {
  if (!SURFACE_EVENT_TYPES.has(event.type))
    return false;
  const candidate = event;
  return candidate.surfaceOp !== void 0;
}
function isAppendSurfaceEvent(event) {
  return isSurfaceEvent(event) && event.surfaceOp === "append";
}
function isReplacementSurfaceEvent(event) {
  return isSurfaceEvent(event) && event.surfaceOp !== "append";
}

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-session/lib/types/types.js
function SessionSeq(value) {
  if (!Number.isSafeInteger(value) || value < 0 || Object.is(value, -0)) {
    throw new TypeError(`SessionSeq must be a non-negative safe integer, got ${String(value)}`);
  }
  return brandNumber(value);
}

// source/ui-chat/client/chat/turn-rail-items.ts
var EMPTY_ITEMS = [];
function outlineEntry(value) {
  if (typeof value !== "object" || value === null) return void 0;
  const entry = value;
  if (typeof entry.turn !== "number" || !Number.isSafeInteger(entry.turn) || entry.turn < 0) return void 0;
  if (typeof entry.seq !== "number" || !Number.isSafeInteger(entry.seq) || entry.seq < 0 || Object.is(entry.seq, -0)) return void 0;
  return {
    turn: entry.turn,
    seq: SessionSeq(entry.seq),
    prompt: typeof entry.prompt === "string" ? entry.prompt : "",
    response: typeof entry.response === "string" ? entry.response : ""
  };
}
function outlineEntries(outline) {
  return Array.isArray(outline) ? outline : EMPTY_ITEMS;
}
function mergeTurnRailItems(loaded, outline) {
  const byTurn = /* @__PURE__ */ new Map();
  for (const raw of outlineEntries(outline)) {
    const entry = outlineEntry(raw);
    if (entry === void 0) continue;
    byTurn.set(entry.turn, {
      turn: entry.turn,
      prompt: entry.prompt,
      response: entry.response,
      anchor: { kind: "unloaded", seq: entry.seq }
    });
  }
  for (const item of loaded) {
    const preview2 = byTurn.get(item.turn);
    byTurn.set(item.turn, {
      turn: item.turn,
      prompt: item.prompt !== "" ? item.prompt : preview2?.prompt ?? "",
      response: item.response !== "" ? item.response : preview2?.response ?? "",
      anchor: { kind: "loaded", key: item.anchorKey }
    });
  }
  if (byTurn.size === 0) return EMPTY_ITEMS;
  return [...byTurn.values()].sort((left, right) => left.turn - right.turn);
}

// source/ui-chat/client/chat/text-interaction.ts
var import_react3 = require("react");

// source/ui-chat/client/chat/text-selection.ts
var ATOMIC_VISUAL_TAGS = /* @__PURE__ */ new Set(["CANVAS", "HR", "IFRAME", "IMG", "SVG", "VIDEO"]);
var USER_BOUNDARY_SELECTOR = [
  "[data-message-bubble]",
  '[data-chat-flow-kind="user"]',
  '[data-chat-flow-kind="steering"]',
  '[data-chat-flow-kind="command-input"]',
  '[data-chat-flow-kind="question-reply"]',
  "[data-command-input]",
  "[data-question-reply]",
  "[data-pending-steering]",
  "[data-submission-echo]"
].join(", ");
var LIVE_STREAMING_SELECTOR = [
  "[data-streaming]",
  "[data-running]",
  '[data-state="running"]',
  '[data-state="preparing"]',
  "[data-retry-row][data-active]"
].join(", ");
var SIMPLE_DETAIL_SELECTOR = [
  '[data-variant="think"]',
  "[data-step-process-body]",
  "[data-turn-trigger]",
  '[data-chat-flow-kind="tool-call"]',
  '[data-chat-flow-kind="context"]',
  '[data-chat-flow-kind="system-prompt"]',
  '[data-chat-flow-kind="command"]',
  '[data-chat-flow-kind="model-retry"]',
  '[data-chat-flow-kind="turn-error"]',
  '[data-chat-flow-kind="unknown"]'
].join(", ");
function elementOf(node) {
  return node.nodeType === 1 ? node : node.parentElement;
}
function isVisibleElement(element, view) {
  return view === null || view.getComputedStyle(element).visibility !== "hidden";
}
function isNonOverridableHiddenElement(element, view) {
  if (element.matches("[hidden], [inert], .sr-only, .katex-mathml")) return true;
  if (element.getAttribute("aria-hidden") === "true" && !element.matches(".katex-html")) return true;
  if (view === null) return false;
  return view.getComputedStyle(element).display === "none";
}
function isHiddenOrUnselectableElement(element) {
  const view = element.ownerDocument.defaultView;
  if (!isVisibleElement(element, view)) return true;
  let userSelectResolved = false;
  for (let cursor = element; cursor !== null; cursor = cursor.parentElement) {
    if (cursor.hasAttribute("data-text-interaction-exclude") || isNonOverridableHiddenElement(cursor, view)) {
      return true;
    }
    if (!userSelectResolved && view !== null) {
      const { userSelect } = view.getComputedStyle(cursor);
      if (userSelect === "none") return true;
      if (userSelect === "text" || userSelect === "all" || userSelect === "contain") {
        userSelectResolved = true;
      }
    }
  }
  return false;
}
function isHiddenOrUnselectableText(node) {
  const parent = node.parentElement;
  if (parent === null) return true;
  return isHiddenOrUnselectableElement(parent);
}
function rangeOverlapsNode(doc, range, node) {
  const nodeRange = doc.createRange();
  nodeRange.selectNode(node);
  return range.compareBoundaryPoints(Range.START_TO_END, nodeRange) > 0 && range.compareBoundaryPoints(Range.END_TO_START, nodeRange) < 0;
}
function preservesLineBreaks(element) {
  if (element.closest("pre") !== null) return true;
  const view = element.ownerDocument.defaultView;
  if (view === null) return false;
  const { whiteSpace } = view.getComputedStyle(element);
  return whiteSpace === "pre" || whiteSpace === "pre-wrap" || whiteSpace === "pre-line" || whiteSpace === "break-spaces";
}
function isElementFullyWrapped(element, range) {
  const nodeRange = element.ownerDocument.createRange();
  nodeRange.selectNode(element);
  return range.compareBoundaryPoints(Range.START_TO_START, nodeRange) <= 0 && range.compareBoundaryPoints(Range.END_TO_END, nodeRange) >= 0;
}
function isAtomicVisualElement(element, range) {
  if (isHiddenOrUnselectableElement(element)) return false;
  if ((element.classList.contains("katex") || element.classList.contains("katex-display")) && isElementFullyWrapped(element, range)) {
    return true;
  }
  const tag = element.tagName.toUpperCase();
  if (!ATOMIC_VISUAL_TAGS.has(tag)) return false;
  return tag === "IMG" || tag === "HR" || element.closest("button, a") === null;
}
function isInDetailScope(element, root) {
  for (let cursor = element; cursor !== null && root.contains(cursor); cursor = cursor.parentElement) {
    if (cursor.matches(SIMPLE_DETAIL_SELECTOR)) return true;
    if (cursor.hasAttribute("data-open") && cursor.firstElementChild?.hasAttribute("data-disclosure-header") === true) {
      return true;
    }
    if (cursor === root) break;
  }
  return false;
}
function turnOf(element, root) {
  for (let cursor = element; cursor !== null && root.contains(cursor); cursor = cursor.parentElement) {
    const turn = cursor.getAttribute("data-chat-turn");
    if (turn !== null) return turn === "" ? null : turn;
    if (cursor === root) break;
  }
  return null;
}
function normalizeDetailText(raw) {
  const normalized = raw.replace(/\r\n?/gu, "\n").replace(/^\n+|\n+$/gu, "");
  return normalized.trim() === "" ? null : normalized;
}
function sameStartBoundary(targetContainer, targetOffset, ep) {
  if (ep.leaf === targetContainer) return true;
  for (let cursor = ep.leaf; ; ) {
    const parent = cursor.parentNode;
    if (parent === null || parent.firstChild !== cursor) return false;
    if (parent === targetContainer) return targetOffset === 0;
    cursor = parent;
  }
}
function sameEndBoundary(targetContainer, targetOffset, ep) {
  if (ep.leaf === targetContainer) return true;
  for (let cursor = ep.leaf; ; ) {
    const parent = cursor.parentNode;
    if (parent === null || parent.lastChild !== cursor) return false;
    if (parent === targetContainer) return targetOffset === parent.childNodes.length;
    cursor = parent;
  }
}
function detailLeafAllowed(element, root, turn) {
  if (turnOf(element, root) !== turn) return false;
  if (element.closest(LIVE_STREAMING_SELECTOR) !== null) return false;
  return isInDetailScope(element, root);
}
function selectionWalkRoot(container, range, mode) {
  const common = mode.kind === "source" ? elementOf(range.commonAncestorContainer) : null;
  if (common === null) return container;
  for (let node = common; node !== null && node !== container; node = node.parentElement) {
    if (node.hasAttribute("data-text-interaction-source") || ATOMIC_VISUAL_TAGS.has(node.tagName.toUpperCase()) || node.matches(".katex, .katex-display")) return container;
  }
  return common;
}
function trimSelectableRange(container, range, mode) {
  if (range.collapsed) return null;
  const doc = container.ownerDocument;
  const view = doc.defaultView;
  let first;
  let last;
  const walker = doc.createTreeWalker(selectionWalkRoot(container, range, mode), 5, {
    acceptNode(node) {
      if (!rangeOverlapsNode(doc, range, node)) return 2;
      if (node.nodeType === 1) {
        const element = node;
        if (mode.kind === "source" && element.hasAttribute("data-text-interaction-source") || element.hasAttribute("data-text-interaction-exclude") || isNonOverridableHiddenElement(element, view)) {
          return 2;
        }
      }
      return 1;
    }
  });
  for (let current = walker.nextNode(); current !== null; current = walker.nextNode()) {
    if (current.nodeType === 1) {
      const element = current;
      if (!isAtomicVisualElement(element, range)) continue;
      if (mode.kind === "detail" && !detailLeafAllowed(element, mode.root, mode.turn)) return null;
      const parent2 = element.parentNode;
      if (parent2 === null) continue;
      const index = Array.prototype.indexOf.call(parent2.childNodes, element);
      first ??= { setContainer: parent2, setOffset: index, leaf: element };
      last = { setContainer: parent2, setOffset: index + 1, leaf: element };
      continue;
    }
    const text = current;
    const parent = text.parentElement;
    if (parent === null) continue;
    if (isHiddenOrUnselectableElement(parent)) continue;
    const start = range.startContainer === text ? range.startOffset : 0;
    const end = range.endContainer === text ? range.endOffset : text.data.length;
    if (start >= end) continue;
    if (text.data.slice(start, end).trim() === "" && !preservesLineBreaks(parent)) continue;
    if (mode.kind === "detail" && !detailLeafAllowed(parent, mode.root, mode.turn)) return null;
    first ??= { setContainer: text, setOffset: start, leaf: text };
    last = { setContainer: text, setOffset: end, leaf: text };
  }
  if (first === void 0 || last === void 0) return null;
  const trimmed = range.cloneRange();
  if (!sameStartBoundary(range.startContainer, range.startOffset, first)) {
    trimmed.setStart(first.setContainer, first.setOffset);
  }
  if (!sameEndBoundary(range.endContainer, range.endOffset, last)) {
    trimmed.setEnd(last.setContainer, last.setOffset);
  }
  return trimmed;
}
function sourceOf(node) {
  return elementOf(node)?.closest("[data-text-interaction-source]") ?? null;
}
function isEnabledSource(root, container) {
  if (!root.contains(container)) return false;
  const view = container.ownerDocument.defaultView;
  if (!isVisibleElement(container, view)) return false;
  for (let cursor = container; cursor !== null; cursor = cursor.parentElement) {
    if (cursor.hasAttribute("data-text-interaction-exclude") || isNonOverridableHiddenElement(cursor, view)) {
      return false;
    }
  }
  return true;
}
function isAssistantProseSource(source) {
  return !source.hasAttribute("data-message-bubble") && source.closest('[data-variant="think"]') === null && source.parentElement?.closest("[data-text-interaction-source]") === null;
}
function sliceRangeToSource(range, source) {
  const sliced = source.ownerDocument.createRange();
  sliced.selectNodeContents(source);
  if (source.contains(range.startContainer)) {
    sliced.setStart(range.startContainer, range.startOffset);
  }
  if (source.contains(range.endContainer)) {
    sliced.setEnd(range.endContainer, range.endOffset);
  }
  return sliced;
}
function selectedProseSlice(range, source, readMarkdown) {
  if (!rangeOverlapsNode(source.ownerDocument, range, source)) return null;
  const sliced = sliceRangeToSource(range, source);
  if (sliced.collapsed) return null;
  const markdown = readMarkdown(source, sliced);
  return markdown === null ? null : { source, range: sliced, markdown };
}
function rangeHasSelectableContent(container, range) {
  return trimSelectableRange(container, range, { kind: "any" }) !== null;
}
function tailHasVisibleContent(root, container, tail, readMarkdown) {
  for (const candidate of root.querySelectorAll("[data-text-interaction-source]")) {
    if (candidate !== container && !container.contains(candidate) && isEnabledSource(root, candidate) && selectedProseSlice(tail, candidate, readMarkdown) !== null) {
      return true;
    }
  }
  const doc = container.ownerDocument;
  for (const visual of tail.commonAncestorContainer.querySelectorAll("img, hr")) {
    if (rangeOverlapsNode(doc, tail, visual) && !isHiddenOrUnselectableElement(visual)) return true;
  }
  if (tail.toString().trim() === "") return false;
  const walker = doc.createTreeWalker(tail.commonAncestorContainer, 4);
  let startCursor = container;
  while (startCursor.lastChild !== null) startCursor = startCursor.lastChild;
  walker.currentNode = startCursor;
  for (let current = walker.nextNode(); current !== null; current = walker.nextNode()) {
    const text = current;
    const nodeRange = doc.createRange();
    nodeRange.selectNode(text);
    if (tail.compareBoundaryPoints(Range.START_TO_END, nodeRange) <= 0) break;
    const end = tail.endContainer === text ? tail.endOffset : text.data.length;
    if (text.data.slice(0, end).trim() === "") continue;
    if (!isHiddenOrUnselectableText(text)) return true;
  }
  return false;
}
function endInContainer(root, range, container, readMarkdown) {
  const doc = container.ownerDocument;
  const containerEnd = doc.createRange();
  containerEnd.selectNodeContents(container);
  if (range.compareBoundaryPoints(Range.END_TO_END, containerEnd) <= 0) return range;
  const tail = range.cloneRange();
  tail.setStart(container, container.childNodes.length);
  const clamped = range.cloneRange();
  clamped.setEnd(container, container.childNodes.length);
  if (clamped.collapsed || tailHasVisibleContent(root, container, tail, readMarkdown)) return null;
  return clamped;
}
function clampAtUserBoundaries(root, range) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const clamped = range.cloneRange();
  for (const userRow of root.querySelectorAll(USER_BOUNDARY_SELECTOR)) {
    if (isNonOverridableHiddenElement(userRow, view) || !rangeOverlapsNode(doc, clamped, userRow)) continue;
    if (!userRow.contains(clamped.endContainer)) {
      if (!isHiddenOrUnselectableElement(userRow) || rangeHasSelectableContent(userRow, sliceRangeToSource(clamped, userRow))) {
        return null;
      }
      continue;
    }
    const prefix = doc.createRange();
    prefix.selectNodeContents(userRow);
    prefix.setEnd(clamped.endContainer, clamped.endOffset);
    if (rangeHasSelectableContent(userRow, prefix)) return null;
    clamped.setEndBefore(userRow);
    if (clamped.collapsed) return null;
  }
  return clamped;
}
function lastTurnElement(root, turn) {
  if (root.getAttribute("data-chat-turn") === turn) return root;
  let last = null;
  for (const candidate of root.querySelectorAll("[data-chat-turn]")) {
    if (candidate.getAttribute("data-chat-turn") !== turn || candidate.matches(USER_BOUNDARY_SELECTOR)) continue;
    if (candidate.parentElement !== null && turnOf(candidate.parentElement, root) === turn) continue;
    last = candidate;
  }
  return last;
}
var ProseSelection = class {
  constructor(range, first, rest) {
    this.range = range;
    this.source = first.source;
    this.sources = [first.source, ...rest.map((slice) => slice.source)];
    this.#slices = [first, ...rest];
  }
  mode = "markdown";
  source;
  sources;
  #slices;
  takeSlices() {
    const slices = this.#slices;
    this.#slices = [];
    return slices;
  }
};
function selectionSources(selection) {
  return selection.sources ?? [selection.source];
}
function readSingleSourceSelection(root, source, selected, selection, readMarkdown) {
  const single = endInContainer(root, selected, source, readMarkdown);
  if (single === null || sourceOf(single.endContainer) !== source) return null;
  const trimmed = trimSelectableRange(source, single, { kind: "source" });
  if (trimmed === null) return null;
  if (source.closest('[data-variant="think"]') !== null) {
    if (source.closest(LIVE_STREAMING_SELECTOR) !== null) return null;
    const detailText = normalizeDetailText(selection.toString());
    return detailText === null ? null : { mode: "detail", source, sources: [source], range: trimmed, detailText };
  }
  return { mode: "markdown", source, sources: [source], range: trimmed };
}
function readTextSelection(root, selection, readMarkdown) {
  if (selection === null || selection.rangeCount !== 1 || selection.isCollapsed) return null;
  const selected = selection.getRangeAt(0);
  const startElement = elementOf(selected.startContainer);
  if (startElement === null || !root.contains(startElement)) return null;
  if (startElement.closest(USER_BOUNDARY_SELECTOR) !== null) {
    const startSource = sourceOf(selected.startContainer);
    if (startSource === null || !startSource.hasAttribute("data-message-bubble") || !isEnabledSource(root, startSource)) {
      return null;
    }
    return readSingleSourceSelection(root, startSource, selected, selection, readMarkdown);
  }
  const turn = turnOf(startElement, root);
  if (turn === null) {
    const startSource = sourceOf(selected.startContainer);
    if (startSource === null || !isEnabledSource(root, startSource)) return null;
    return readSingleSourceSelection(root, startSource, selected, selection, readMarkdown);
  }
  const turnTailElement = lastTurnElement(root, turn);
  if (turnTailElement === null) return null;
  const withinTurn = endInContainer(root, selected, turnTailElement, readMarkdown);
  if (withinTurn === null || !root.contains(withinTurn.endContainer)) return null;
  const bounded = clampAtUserBoundaries(root, withinTurn);
  if (bounded === null) return null;
  const slices = [];
  for (const candidate of root.querySelectorAll("[data-text-interaction-source]")) {
    if (!isEnabledSource(root, candidate) || !isAssistantProseSource(candidate) || turnOf(candidate, root) !== turn) continue;
    const slice = selectedProseSlice(bounded, candidate, readMarkdown);
    if (slice !== null) slices.push(slice);
  }
  const [first, ...rest] = slices;
  if (first !== void 0) {
    for (const streaming of root.querySelectorAll("[data-streaming]")) {
      if (rangeOverlapsNode(root.ownerDocument, bounded, streaming) && rangeHasSelectableContent(streaming, sliceRangeToSource(bounded, streaming))) {
        return null;
      }
    }
    const last = rest.at(-1) ?? first;
    const rawStartSource = sourceOf(bounded.startContainer);
    const rawEndSource = sourceOf(bounded.endContainer);
    if (rawStartSource !== null && first.source.contains(rawStartSource) && rawStartSource !== first.source || rawEndSource !== null && last.source.contains(rawEndSource) && rawEndSource !== last.source) {
      return null;
    }
    const firstTrimmed = trimSelectableRange(first.source, first.range, { kind: "source" });
    const lastTrimmed = first === last ? firstTrimmed : trimSelectableRange(last.source, last.range, { kind: "source" });
    if (firstTrimmed === null || lastTrimmed === null) return null;
    const proseRange = bounded.cloneRange();
    proseRange.setStart(firstTrimmed.startContainer, firstTrimmed.startOffset);
    proseRange.setEnd(lastTrimmed.endContainer, lastTrimmed.endOffset);
    return new ProseSelection(proseRange, first, rest);
  }
  const trimmedDetail = trimSelectableRange(root, bounded, { kind: "detail", root, turn });
  if (trimmedDetail === null) return null;
  const detailText = normalizeDetailText(selection.toString());
  if (detailText === null) return null;
  const detailAnchor = elementOf(trimmedDetail.commonAncestorContainer);
  if (detailAnchor === null) return null;
  return {
    mode: "detail",
    source: detailAnchor,
    sources: [detailAnchor],
    range: trimmedDetail,
    detailText
  };
}
function sliceMarkdown(source, range, slice, readMarkdown) {
  if (slice !== void 0 && slice.range.startContainer === range.startContainer && slice.range.startOffset === range.startOffset && slice.range.endContainer === range.endContainer && slice.range.endOffset === range.endOffset) {
    return slice.markdown;
  }
  return readMarkdown(source, range);
}
function selectedText(selection, readMarkdown) {
  if (selection.mode === "detail") {
    return selection.detailText ?? null;
  }
  const sources = selectionSources(selection);
  const slices = selection instanceof ProseSelection ? selection.takeSlices() : void 0;
  if (sources.length === 1) {
    return sliceMarkdown(selection.source, selection.range, slices?.[0], readMarkdown);
  }
  const parts = [];
  for (const [index, source] of sources.entries()) {
    const markdown = sliceMarkdown(source, sliceRangeToSource(selection.range, source), slices?.[index], readMarkdown);
    if (markdown !== null) parts.push(markdown);
  }
  return parts.length === 0 ? null : parts.join("\n\n");
}

// source/ui-chat/client/chat/text-interaction.ts
function rectBounds(rect) {
  return { left: rect.left, top: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height };
}
function intersects(a, b) {
  return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
}
function sameLine(a, b) {
  const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return overlap * 2 > Math.max(a.bottom - a.top, b.bottom - b.top);
}
function coversFragment(outer, inner) {
  if (outer.left > inner.left + 1 || outer.right < inner.right - 1) return false;
  const overlap = Math.min(outer.bottom, inner.bottom) - Math.max(outer.top, inner.top);
  return overlap * 2 > inner.bottom - inner.top;
}
function endpointLine(rects, backward) {
  const boxes = rects.filter((rect) => rect.width > 0 && rect.height > 0).map(rectBounds);
  if (boxes.length === 0) return void 0;
  const byLeft = [...boxes].sort((a, b) => a.left - b.left);
  const isWrapperBox = (outer) => {
    let lo = 0;
    let hi = byLeft.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      const left = byLeft[mid]?.left ?? 0;
      if (left < outer.left - 1) lo = mid + 1;
      else hi = mid;
    }
    let minBottomBox;
    let maxTopBox;
    for (let i = lo; i < byLeft.length; i++) {
      const inner = byLeft[i];
      if (inner === void 0) break;
      if (inner.left > outer.right + 1) break;
      if (inner === outer || !coversFragment(outer, inner)) continue;
      if (outer.right - outer.left > inner.right - inner.left + 2) return true;
      if (minBottomBox === void 0 || inner.bottom < minBottomBox.bottom) minBottomBox = inner;
      if (maxTopBox === void 0 || inner.top > maxTopBox.top) maxTopBox = inner;
      if (!sameLine(minBottomBox, inner) || !sameLine(maxTopBox, inner)) return true;
    }
    return false;
  };
  const seed = backward ? boxes.find((box) => !isWrapperBox(box)) : [...boxes].reverse().find((box) => !isWrapperBox(box));
  if (seed === void 0) return void 0;
  const line = { ...seed };
  for (const fragment of boxes) {
    if (!sameLine(fragment, seed) || isWrapperBox(fragment)) continue;
    line.left = Math.min(line.left, fragment.left);
    line.right = Math.max(line.right, fragment.right);
    line.top = Math.min(line.top, fragment.top);
    line.bottom = Math.max(line.bottom, fragment.bottom);
  }
  return line;
}
function isBackwardSelection(domSelection, selection) {
  if (domSelection === null || selection === null) return false;
  const raw = domSelection.getRangeAt(0);
  return domSelection.focusNode === raw.startContainer && domSelection.focusOffset === raw.startOffset;
}
function sameRange(a, b) {
  return a === b || a !== null && b !== null && a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;
}
function lastSourceOf(sources) {
  let last = sources[0];
  for (const source of sources) last = source;
  return last;
}
function isSourceVisible(root, source, requireSourceAttr, view) {
  if (!root.isConnected || !root.contains(source) || requireSourceAttr && !source.hasAttribute("data-text-interaction-source")) {
    return false;
  }
  for (let node = source; node !== null; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    if (node.hidden || node.inert || node.hasAttribute("data-text-interaction-exclude") || style.display === "none" || style.visibility === "hidden") return false;
  }
  return true;
}
function mutationAffectsSelection(selection, node) {
  const sources = selectionSources(selection);
  const first = sources[0];
  const last = lastSourceOf(sources);
  if (first.contains(node) || last.contains(node) || node.contains(first) || node.contains(last)) {
    return true;
  }
  if (first === last) return false;
  return (first.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 && (last.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
}
function available(root, target, currentVersion, forceRecheckText, readMarkdown) {
  const view = root.ownerDocument.defaultView;
  if (view === null) return false;
  if (target.selection === null) return isSourceVisible(root, target.source, true, view);
  const requireSourceAttr = target.selection.mode !== "detail";
  const sources = selectionSources(target.selection);
  if (!sources.every((source) => isSourceVisible(root, source, requireSourceAttr, view)) || !sources[0].contains(target.selection.range.startContainer) || !lastSourceOf(sources).contains(target.selection.range.endContainer)) {
    return false;
  }
  if (!forceRecheckText && target.verifiedVersion === currentVersion) {
    return true;
  }
  const live = view.getSelection();
  if (live === null) return false;
  const range = target.selection.range;
  const revalidated = readTextSelection(root, new Proxy(live, {
    get(_target, prop) {
      if (prop === "rangeCount") return 1;
      if (prop === "isCollapsed") return range.collapsed;
      if (prop === "toString") return () => live.toString();
      return () => range;
    }
  }), readMarkdown);
  if (revalidated === null || selectedText(revalidated, readMarkdown) !== target.text) return false;
  target.verifiedVersion = currentVersion;
  return true;
}
function composerSeat(root) {
  return root.closest("[data-conversation-scroll]")?.querySelector("[data-composer-seat]") ?? null;
}
function visibleBounds(root, source, view) {
  const rootRect = rectBounds(root.getBoundingClientRect());
  const bounds = {
    left: Math.max(0, rootRect.left),
    right: Math.min(view.innerWidth, rootRect.right),
    top: 0,
    bottom: view.innerHeight
  };
  for (let node = source; node !== null; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    const rect = rectBounds(node.getBoundingClientRect());
    if (/(auto|scroll|hidden|clip)/u.test(style.overflowX)) {
      bounds.left = Math.max(bounds.left, rect.left);
      bounds.right = Math.min(bounds.right, rect.right);
    }
    if (/(auto|scroll|hidden|clip)/u.test(style.overflowY)) {
      bounds.top = Math.max(bounds.top, rect.top);
      bounds.bottom = Math.min(bounds.bottom, rect.bottom);
    }
  }
  const composer = composerSeat(root)?.getBoundingClientRect();
  if (composer !== void 0 && composer.height > 0 && composer.right > bounds.left && composer.left < bounds.right) {
    bounds.bottom = Math.min(bounds.bottom, composer.top);
  }
  return bounds;
}
function clipToInnerScrollers(anchor, anchorElement, source, view) {
  const clipped = { ...anchor };
  for (let node = anchorElement; node !== null && node !== source; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    const rect = rectBounds(node.getBoundingClientRect());
    if (/(auto|scroll|hidden|clip)/u.test(style.overflowX)) {
      if (clipped.right <= rect.left || clipped.left >= rect.right) return null;
      clipped.left = Math.max(clipped.left, rect.left);
      clipped.right = Math.min(clipped.right, rect.right);
    }
    if (/(auto|scroll|hidden|clip)/u.test(style.overflowY)) {
      if (clipped.bottom <= rect.top || clipped.top >= rect.bottom) return null;
      clipped.top = Math.max(clipped.top, rect.top);
      clipped.bottom = Math.min(clipped.bottom, rect.bottom);
    }
  }
  return clipped;
}
function elementOfEndpoint(node, fallback) {
  if (node.nodeType === Node.ELEMENT_NODE) return node;
  return node.parentElement ?? fallback;
}
function useTextInteraction(rootRef, surfaceRef, dispatchInteraction, registeredIds) {
  const selectionRef = (0, import_react3.useRef)(null);
  const readMarkdown = (0, import_react3.useCallback)((source, range) => selectionRef.current?.readText(source, range) ?? null, []);
  const target = (0, import_react3.useRef)(null);
  const domVersion = (0, import_react3.useRef)(0);
  const [active, setActive] = (0, import_react3.useState)(null);
  const dismiss = (0, import_react3.useCallback)(() => {
    target.current = null;
    if (surfaceRef.current !== null) surfaceRef.current.style.visibility = "hidden";
    setActive(null);
  }, [surfaceRef]);
  (0, import_react3.useEffect)(dismiss, [registeredIds, dispatchInteraction, dismiss]);
  const readText = (0, import_react3.useCallback)(() => {
    const root = rootRef.current;
    const current = target.current;
    if (root === null || current === null || !available(root, current, domVersion.current, true, readMarkdown)) return null;
    return current.selection === null ? null : current.text;
  }, [rootRef, readMarkdown]);
  const clearSelection = (0, import_react3.useCallback)(() => {
    rootRef.current?.ownerDocument.getSelection()?.removeAllRanges();
  }, [rootRef]);
  const place = (0, import_react3.useCallback)(() => {
    const root = rootRef.current;
    const surface = surfaceRef.current;
    const current = target.current;
    if (root === null || surface === null || current === null) return;
    if (!available(root, current, domVersion.current, false, readMarkdown)) {
      dismiss();
      return;
    }
    const view = root.ownerDocument.defaultView;
    if (view === null) return;
    let anchor;
    if (current.point === null) {
      const sources = selectionSources(current.selection);
      const ordered = current.backward ? sources : [...sources].reverse();
      for (const candidate of ordered) {
        const endpointRange = sources.length > 1 ? sliceRangeToSource(current.selection.range, candidate) : current.selection.range;
        const rects = [...endpointRange.getClientRects()];
        if (rects.length === 0) rects.push(endpointRange.getBoundingClientRect());
        const candidateLine = endpointLine(rects, current.backward);
        if (candidateLine !== void 0) {
          const endpointNode = current.backward ? endpointRange.startContainer : endpointRange.endContainer;
          const anchorElement = elementOfEndpoint(endpointNode, candidate);
          anchor = clipToInnerScrollers(candidateLine, anchorElement, candidate, view) ?? void 0;
          break;
        }
      }
    } else {
      const sourceRect = current.source.getBoundingClientRect();
      const x2 = sourceRect.left + current.point.x - current.source.scrollLeft;
      const y = sourceRect.top + current.point.y - current.source.scrollTop;
      anchor = { left: x2, right: x2 + 1, top: y, bottom: y + 1 };
    }
    const visible = visibleBounds(root, current.source, view);
    if (anchor === void 0 || !intersects(anchor, visible) || visible.right <= visible.left || visible.bottom <= visible.top) {
      surface.style.visibility = "hidden";
      return;
    }
    const endpoint = current.backward ? anchor.left : anchor.right;
    const gap = 8;
    surface.style.maxWidth = `${visible.right - visible.left}px`;
    surface.style.maxHeight = `${visible.bottom - visible.top}px`;
    const size = surface.getBoundingClientRect();
    const x = current.point === null ? endpoint - size.width / 2 : anchor.left;
    const above = anchor.top - gap - size.height;
    const below = anchor.bottom + gap;
    const placeAbove = current.point === null && above >= visible.top && (current.backward || below + size.height > visible.bottom);
    const preferredY = placeAbove ? above : below;
    const left = Math.max(visible.left, Math.min(x, visible.right - size.width));
    const top = Math.max(visible.top, Math.min(preferredY, visible.bottom - size.height));
    const rootRect = root.getBoundingClientRect();
    const scaleX = root.offsetWidth === 0 ? 1 : rootRect.width / root.offsetWidth;
    const scaleY = root.offsetHeight === 0 ? 1 : rootRect.height / root.offsetHeight;
    surface.style.left = `${(left - rootRect.left) / scaleX - root.clientLeft + root.scrollLeft}px`;
    surface.style.top = `${(top - rootRect.top) / scaleY - root.clientTop + root.scrollTop}px`;
    surface.style.visibility = "visible";
  }, [dismiss, rootRef, surfaceRef, readMarkdown]);
  (0, import_react3.useLayoutEffect)(place, [active, place]);
  (0, import_react3.useEffect)(() => {
    const root = rootRef.current;
    const surface = surfaceRef.current;
    if (root === null || surface === null) return;
    const document2 = root.ownerDocument;
    const view = document2.defaultView;
    if (view === null) return;
    let pointerSelecting = false;
    let keyboardSelecting = false;
    let selectionChangedDuringGesture = false;
    let previousRange = null;
    let previousBackward = false;
    let frame;
    const schedulePlacement = () => {
      if (target.current === null || frame !== void 0) return;
      frame = view.requestAnimationFrame(() => {
        frame = void 0;
        place();
      });
    };
    const dispatch = (trigger, next, event) => {
      if (!available(root, next, domVersion.current, false, readMarkdown)) return;
      const id = dispatchInteraction({
        trigger,
        hasSelection: next.selection !== null,
        readText: () => next.text,
        preventDefault: () => {
          event.preventDefault();
        }
      });
      if (id === null) return;
      target.current = next;
      setActive({ id, trigger });
    };
    const updateSelection = (event) => {
      if (pointerSelecting || keyboardSelecting) {
        selectionChangedDuringGesture = true;
        return;
      }
      if (target.current !== null && target.current.point !== null) return;
      if (target.current !== null && surface.contains(document2.activeElement)) return;
      const domSelection = document2.getSelection();
      const selection = readTextSelection(root, domSelection, readMarkdown);
      const range = selection?.range ?? null;
      const backward = isBackwardSelection(domSelection, selection);
      if (!selectionChangedDuringGesture && sameRange(previousRange, range) && previousBackward === backward) return;
      selectionChangedDuringGesture = false;
      previousRange = range?.cloneRange() ?? null;
      previousBackward = backward;
      dismiss();
      if (selection === null) return;
      const text = selectedText(selection, readMarkdown);
      if (text === null) return;
      const sources = selectionSources(selection);
      const activeSource = backward ? sources[0] : lastSourceOf(sources);
      dispatch("selection", {
        source: activeSource,
        selection: { ...selection, range: selection.range.cloneRange() },
        text,
        backward,
        verifiedVersion: domVersion.current,
        point: null
      }, event);
    };
    const insideSurface = (event) => event.composedPath().includes(surface);
    const pointerDown = (event) => {
      if (insideSurface(event)) return;
      const domSelection = document2.getSelection();
      const prev = readTextSelection(root, domSelection, readMarkdown);
      previousRange = prev?.range.cloneRange() ?? null;
      previousBackward = isBackwardSelection(domSelection, prev);
      dismiss();
      selectionChangedDuringGesture = false;
      pointerSelecting = event.button === 0 && root.contains(event.target);
    };
    const pointerUp = (event) => {
      if (!pointerSelecting) return;
      pointerSelecting = false;
      updateSelection(event);
    };
    const cancel = () => {
      pointerSelecting = false;
      keyboardSelecting = false;
      dismiss();
    };
    const keyDown = (event) => {
      if (event.key === "Escape") {
        cancel();
        return;
      }
      if (insideSurface(event) || !root.contains(event.target)) return;
      if (event.key === "Shift" || event.shiftKey) {
        keyboardSelecting = true;
        previousRange = null;
        dismiss();
      }
    };
    const keyUp = (event) => {
      if (!keyboardSelecting || event.key !== "Shift" && event.shiftKey) return;
      keyboardSelecting = false;
      updateSelection(event);
    };
    const contextMenu = (event) => {
      if (insideSurface(event)) return;
      const element = event.target;
      const source = element.closest?.("[data-text-interaction-source]");
      if (source === void 0 || source === null || !root.contains(source) || element.closest?.('[data-text-interaction-exclude], button, input, textarea, [contenteditable="true"]')) return;
      pointerSelecting = false;
      dismiss();
      const selected = readTextSelection(root, document2.getSelection(), readMarkdown);
      const keyboard = event.clientX === 0 && event.clientY === 0;
      const inSelection = selected !== null && selectionSources(selected).includes(source) && (keyboard || [...selected.range.getClientRects()].some((rect) => event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom));
      const selection = inSelection ? selected : null;
      const bounds = source.getBoundingClientRect();
      const text = selection === null ? null : selectedText(selection, readMarkdown);
      dispatch("contextmenu", {
        source,
        selection: selection === null ? null : { ...selection, range: selection.range.cloneRange() },
        text,
        backward: false,
        verifiedVersion: domVersion.current,
        point: {
          x: (keyboard ? 0 : event.clientX - bounds.left) + source.scrollLeft,
          y: (keyboard ? 0 : event.clientY - bounds.top) + source.scrollTop
        }
      }, event);
    };
    document2.addEventListener("selectionchange", updateSelection);
    document2.addEventListener("pointerdown", pointerDown, true);
    document2.addEventListener("pointerup", pointerUp);
    document2.addEventListener("pointercancel", cancel);
    document2.addEventListener("keydown", keyDown);
    document2.addEventListener("keyup", keyUp);
    document2.addEventListener("scroll", schedulePlacement, true);
    root.addEventListener("contextmenu", contextMenu);
    view.addEventListener("resize", schedulePlacement);
    view.addEventListener("blur", cancel);
    return () => {
      document2.removeEventListener("selectionchange", updateSelection);
      document2.removeEventListener("pointerdown", pointerDown, true);
      document2.removeEventListener("pointerup", pointerUp);
      document2.removeEventListener("pointercancel", cancel);
      document2.removeEventListener("keydown", keyDown);
      document2.removeEventListener("keyup", keyUp);
      document2.removeEventListener("scroll", schedulePlacement, true);
      root.removeEventListener("contextmenu", contextMenu);
      view.removeEventListener("resize", schedulePlacement);
      view.removeEventListener("blur", cancel);
      if (frame !== void 0) view.cancelAnimationFrame(frame);
    };
  }, [dismiss, place, rootRef, surfaceRef, dispatchInteraction, readMarkdown]);
  (0, import_react3.useEffect)(() => {
    const root = rootRef.current;
    const surface = surfaceRef.current;
    if (active === null || root === null || surface === null) return;
    const view = root.ownerDocument.defaultView;
    if (view === null) return;
    let frame;
    const schedule = () => {
      if (frame !== void 0) return;
      frame = view.requestAnimationFrame(() => {
        frame = void 0;
        place();
      });
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    resize.observe(surface);
    const composer = composerSeat(root);
    if (composer !== null) resize.observe(composer);
    const mutations = new MutationObserver((records) => {
      let relevant = false;
      let selectionChanged = false;
      const activeSelection = target.current?.selection ?? null;
      for (const record3 of records) {
        if (surface.contains(record3.target)) continue;
        relevant = true;
        if (activeSelection !== null && !selectionChanged && mutationAffectsSelection(activeSelection, record3.target)) {
          selectionChanged = true;
        }
      }
      if (!relevant) return;
      if (selectionChanged) domVersion.current += 1;
      schedule();
    });
    mutations.observe(root, { childList: true, subtree: true, characterData: true, attributes: true });
    return () => {
      resize.disconnect();
      mutations.disconnect();
      if (frame !== void 0) view.cancelAnimationFrame(frame);
    };
  }, [active, place, rootRef, surfaceRef]);
  return { active, dismiss, readText, clearSelection, selectionRef };
}

// source/ui-chat/client/chat/use-chat-scroll.ts
var import_react10 = require("react");

// source/ui-chat/client/chat/use-chat-navigation.ts
var import_react4 = require("react");
var ChatNavigation = class {
  constructor(viewport, reading2, input, onBusyTurn, onHistoryIntent = () => {
  }) {
    this.viewport = viewport;
    this.reading = reading2;
    this.input = input;
    this.onBusyTurn = onBusyTurn;
    this.onHistoryIntent = onHistoryIntent;
  }
  jump = null;
  settleFrame = null;
  historyFrame = null;
  historyIntent = "none";
  historyRequested = false;
  /**
   * Adopt committed history availability without starting a request.
   * @param input - history state from the latest committed render.
   */
  setInput(input) {
    this.input = input;
    this.historyRequested = false;
    if (!input.isOpen || input.historyLoadStatus === "error" || !input.hasMore) this.setHistoryIntent("none");
  }
  /** Cancel navigation when opening a Chat view. */
  reset() {
    this.cancel();
  }
  /** Cancel local callbacks; late history completions cannot revive a task. */
  dispose() {
    this.clearTask();
    if (this.historyFrame !== null) cancelAnimationFrame(this.historyFrame);
    this.historyFrame = null;
  }
  /** Release the jump, paging anchor, and busy indicator without cancelling shared history I/O. */
  cancel() {
    this.setHistoryIntent("none");
    this.clearTask();
    this.onBusyTurn(null);
  }
  /** Release a jump after reader input without cancelling an accepted history click. */
  readerInteracted() {
    this.clearTask();
    this.onBusyTurn(null);
  }
  clearTask() {
    this.cancelFrame();
    this.jump = null;
    this.viewport.stopPreserving();
    this.viewport.cancelHistoryPrepend();
  }
  /**
   * Replace the current jump with an explicit turn selection.
   * @param item - loaded anchor or unloaded turn to fetch before landing.
   */
  navigateToTurn = (item) => {
    if (item.anchor.kind === "loaded") {
      this.cancel();
      const landing = this.viewport.scrollToTurn(item.turn);
      if (landing === null) return;
      this.reading.acceptNavigation(landing);
      if (this.input.loadingOlder) this.viewport.beginPreserving(landing.position);
      return;
    }
    this.cancel();
    this.viewport.beginPreserving();
    this.reading.pauseFollowing();
    const jump = {
      turn: item.turn,
      seq: item.anchor.seq,
      phase: "loading",
      landing: "pending",
      repageHead: null
    };
    this.jump = jump;
    this.onBusyTurn(jump.turn);
    this.request(jump);
  };
  /** Request and consume one page, retaining the click until success, exhaustion, or failure. */
  loadEarlier = () => {
    this.cancel();
    this.setHistoryIntent("manual");
    this.reading.pauseFollowing();
    if (this.input.historyLoadStatus === "error") {
      this.historyRequested = true;
      this.input.loadOlder();
    } else this.requestHistoryCheck();
  };
  setHistoryIntent(intent) {
    if (intent === this.historyIntent) return;
    this.historyIntent = intent;
    this.onHistoryIntent(intent);
  }
  /** Coalesce event-driven checks; waiting never schedules its own next frame. */
  requestHistoryCheck() {
    if (!this.input.isOpen || this.input.historyLoadStatus === "error") return;
    if (this.historyIntent === "none" && (this.input.historyLoadStatus !== "idle" || !this.input.hasMore || this.reading.followingTail)) return;
    if (this.historyFrame !== null || typeof requestAnimationFrame !== "function") return;
    this.historyFrame = requestAnimationFrame(() => {
      this.historyFrame = null;
      this.checkHistory();
    });
  }
  checkHistory() {
    const input = this.input;
    if (!input.isOpen || this.jump !== null || this.historyRequested || input.loadingOlder) return;
    if (input.historyLoadStatus === "error") return;
    if (input.historyLoadStatus === "pendingConsumption") {
      if (this.historyIntent === "none") return;
      if (this.reading.followingTail && this.historyIntent === "auto") {
        this.setHistoryIntent("none");
        return;
      }
      if (this.historyIntent === "manual") {
        this.viewport.beginManualPaging();
        this.reading.pauseFollowing();
        this.consumeHistory("preserve");
        return;
      }
      const mode = this.viewport.historyConsumption();
      switch (mode) {
        case "touch":
        case "inner-scroll":
          return;
        case "motion":
        case "pointer":
        case "unavailable":
          this.setHistoryIntent("none");
          return;
        case "prepend":
          if (!this.viewport.beginHistoryPrepend() && input.firstSeq !== null) {
            this.setHistoryIntent("none");
            return;
          }
          break;
        case "preserve":
        case "native":
          break;
      }
      if (mode === "preserve") {
        this.viewport.beginPreserving();
        if (!this.viewport.preserving) this.viewport.beginPaging();
        if (!this.viewport.preserving && input.firstSeq !== null) {
          this.setHistoryIntent("none");
          return;
        }
        this.reading.pauseFollowing();
      }
      this.consumeHistory(mode);
      return;
    }
    if (!input.hasMore || this.historyIntent !== "manual" && (this.reading.followingTail || !this.viewport.confirmHistoryStart())) return;
    if (this.historyIntent === "none") this.setHistoryIntent("auto");
    this.historyRequested = true;
    input.loadOlder();
  }
  consumeHistory(mode) {
    this.historyRequested = true;
    if (this.input.consumeOlder()) this.setHistoryIntent("none");
    else {
      this.historyRequested = false;
      if (mode === "preserve") this.viewport.stopPreserving();
      if (mode === "prepend") this.viewport.cancelHistoryPrepend();
    }
  }
  /**
   * Preserve reader ownership across pending history work.
   * @param sample - settled reader movement that can update or interrupt an anchor.
   */
  readerSampled(sample) {
    if (sample.movedByReader && this.jump?.landing === "landed") this.jump.landing = "interrupted";
    if (sample.followingTail || sample.movedByReader) this.viewport.stopPreserving();
  }
  /**
   * Preserve one paging anchor after a commit or a later size change, regardless of head identity.
   * @returns whether the retained anchor handled the layout change.
   */
  contentCommitted() {
    if (!this.viewport.preserving || this.reading.pending) return false;
    if (this.landJump(false)) return true;
    const landing = this.viewport.preserve();
    if (landing === null) return false;
    this.reading.preservePosition(landing);
    return true;
  }
  /** Land, retry, or complete the current jump against the committed window. */
  reconcile() {
    const jump = this.jump;
    if (jump === null || this.reading.pending) return;
    if (jump.phase === "loading") {
      if (jump.landing === "pending") this.landJump(false);
      return;
    }
    if (this.input.loadingOlder) return;
    if (this.landJump(true)) return;
    const uncovered = this.input.firstSeq === null || this.input.firstSeq > jump.seq;
    if (uncovered && this.input.hasMore && jump.repageHead !== this.input.firstSeq) {
      jump.repageHead = this.input.firstSeq;
      this.viewport.beginPreserving();
      this.request(jump);
      return;
    }
    const fallback = this.viewport.scrollToTurnAtOrAfter(jump.turn);
    this.cancel();
    if (fallback !== null) this.reading.acceptNavigation(fallback);
  }
  landJump(settle) {
    const jump = this.jump;
    if (jump === null) return false;
    if (jump.landing === "interrupted") {
      if (settle) {
        this.cancel();
        return true;
      }
      return false;
    }
    const landing = this.viewport.scrollToTurn(jump.turn);
    if (landing === null) return false;
    this.reading.acceptNavigation(landing);
    if (settle) this.cancel();
    else {
      this.viewport.beginPreserving(landing.position);
      jump.landing = "landed";
    }
    return true;
  }
  request(jump) {
    jump.phase = "loading";
    const settled = () => {
      if (this.jump !== jump) return;
      jump.phase = "settled";
      this.cancelFrame();
      if (typeof requestAnimationFrame !== "function") this.reconcile();
      else this.settleFrame = requestAnimationFrame(() => {
        this.settleFrame = null;
        if (this.jump === jump) this.reconcile();
      });
    };
    void this.input.loadThrough(jump.seq).then(settled, settled);
  }
  cancelFrame() {
    if (this.settleFrame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.settleFrame);
    this.settleFrame = null;
  }
};
function useChatNavigation(viewport, reading2, input) {
  const [busyTurn, setBusyTurn] = (0, import_react4.useState)(null);
  const [historyIntent, setHistoryIntent] = (0, import_react4.useState)("none");
  const [navigation] = (0, import_react4.useState)(() => new ChatNavigation(viewport, reading2, input, setBusyTurn, setHistoryIntent));
  (0, import_react4.useLayoutEffect)(() => {
    navigation.setInput(input);
  }, [navigation, input]);
  (0, import_react4.useLayoutEffect)(() => () => {
    navigation.dispose();
  }, [navigation]);
  return { navigation, busyTurn, historyPending: historyIntent === "manual", historyProcessing: historyIntent !== "none" };
}

// source/ui-chat/client/chat/use-chat-reading.ts
var import_react6 = require("react");

// source/ui-chat/client/chat/use-scroll-follow.ts
var import_react5 = require("react");
function scrollMetrics(element) {
  const height = element.clientHeight;
  return { top: element.scrollTop, height, floor: Math.max(0, element.scrollHeight - height) };
}
var ScrollFollow = class _ScrollFollow {
  /**
   * @param following - initial follow intent.
   * @param threshold - accepted distance from the floor, in pixels.
   */
  constructor(following, threshold) {
    this.following = following;
    this.threshold = threshold;
  }
  static owners = /* @__PURE__ */ new WeakMap();
  target = null;
  sampledTop;
  /**
   * Find the mounted controller for reading-position compensation.
   * @param element - scrollport with an optional follow owner.
   * @returns its controller, when bound.
   */
  static forElement(element) {
    return this.owners.get(element);
  }
  /**
   * Share this controller with reading-position compensation for the same scrollport.
   * @param element - owned scrollport.
   * @returns release the association on unmount or close.
   */
  bind(element) {
    _ScrollFollow.owners.set(element, this);
    return () => {
      if (_ScrollFollow.owners.get(element) === this) _ScrollFollow.owners.delete(element);
    };
  }
  /**
   * Expose follow intent independently of the current offset.
   * @returns whether content growth should follow the floor.
   */
  get active() {
    return this.following;
  }
  /**
   * Expose outstanding native motion before accepting reader input.
   * @returns whether a native follow animation has an outstanding target.
   */
  get animating() {
    return this.target !== null;
  }
  /**
   * Classify bottom arrivals using this scrollport's own tolerance.
   * @param metrics - current scroll geometry.
   * @returns whether the position is within the follow threshold.
   */
  nearBottom(metrics) {
    return Math.abs(metrics.floor - metrics.top) <= this.threshold;
  }
  /**
   * Commit caller-owned follow decisions without moving the scrollport.
   * @param active - externally committed follow intent.
   */
  setFollowing(active) {
    this.following = active;
    if (!active) this.target = null;
  }
  /** Adopt the next visible layout as a fresh reader position. */
  reset() {
    this.setFollowing(false);
    this.sampledTop = void 0;
  }
  /**
   * Adopt delivered scrolling while retaining intent during native animation.
   * @param metrics - current geometry.
   * @param movedByReader - caller attribution; omitted callers compare the last sampled position.
   * @returns updated follow intent.
   */
  sample(metrics, movedByReader = this.sampledTop === void 0 || Math.abs(metrics.top - this.sampledTop) > 0.5) {
    this.sampledTop = metrics.top;
    if (!this.animating && movedByReader) this.following = this.nearBottom(metrics);
    return this.active;
  }
  /**
   * Settle native scrolling; an off-target stop releases follow intent.
   * @param metrics - actual geometry delivered at scrollend.
   * @returns follow intent after completing or interrupting native motion.
   */
  settle(metrics) {
    const target = this.target;
    this.target = null;
    return this.sample(metrics, target === null ? void 0 : Math.abs(metrics.top - Math.min(target, metrics.floor)) > this.threshold);
  }
  /**
   * Position immediately and adopt the resulting follow intent.
   * @param element - scrolling element.
   * @param metrics - geometry before positioning.
   * @param top - requested offset, clamped to the measured range.
   * @returns geometry after positioning.
   */
  jump(element, metrics, top) {
    const animated = this.animating;
    this.target = null;
    const target = Math.max(0, Math.min(metrics.floor, top));
    if (animated) element.scrollTo({ top: target, behavior: "instant" });
    else if (target !== metrics.top) element.scrollTop = target;
    const landed = { ...metrics, top: element.scrollTop };
    this.sampledTop = landed.top;
    this.following = this.nearBottom(landed);
    return landed;
  }
  /**
   * Follow the measured floor, respecting reduced motion for smooth requests.
   * Smooth requests preserve an outstanding target; immediate follow updates
   * retarget active motion when content changes the floor.
   * Within-tolerance positioning is immediate while no animation is outstanding.
   * @param element - scrolling element.
   * @param metrics - current geometry.
   * @param behavior - native animation for growth, or immediate positioning unless motion is already active.
   * @returns current geometry; smooth requests retain their starting position until native scroll delivery.
   */
  toBottom(element, metrics, behavior) {
    this.following = true;
    if (metrics.top === metrics.floor) return this.jump(element, metrics, metrics.floor);
    if (behavior === "instant" && this.animating) {
      if (this.target !== metrics.floor) {
        this.target = metrics.floor;
        element.scrollTo({ top: metrics.floor, behavior: "smooth" });
      }
      return metrics;
    }
    if (behavior === "instant" || !this.animating && this.nearBottom(metrics)) return this.jump(element, metrics, metrics.floor);
    if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return this.jump(element, metrics, metrics.floor);
    }
    if (this.target === null) {
      this.target = metrics.floor;
      element.scrollTo({ top: metrics.floor, behavior: "smooth" });
    }
    return metrics;
  }
  /**
   * Cancel native motion before a reader gesture; only subsequent actual movement changes follow intent.
   * @param element - scrolling element.
   * @param metrics - position at interruption.
   */
  interrupt(element, metrics) {
    if (!this.animating) return;
    this.target = null;
    this.sampledTop = metrics.top;
    element.scrollTo({ top: metrics.top, behavior: "instant" });
  }
};
function useScrollFollow(initial, threshold) {
  const [follow] = (0, import_react5.useState)(() => new ScrollFollow(initial, threshold));
  return follow;
}

// source/ui-chat/client/chat/use-chat-reading.ts
var FOLLOW_THRESHOLD = 24;
var SCROLL_SAMPLE_INTERVAL_MS = 500;
var ChatReading = class {
  constructor(viewport, store, state, onChange, follow) {
    this.viewport = viewport;
    this.store = store;
    this.state = state;
    this.onChange = onChange;
    this.follow = follow;
  }
  sampleTimer = null;
  probeFrame = null;
  sampled = null;
  /**
   * Expose pending reader ownership to navigation and resize handlers.
   * @returns whether reader input still awaits interval or scrollend sampling.
   */
  get pending() {
    return this.sampleTimer !== null;
  }
  /**
   * Expose the active follow policy.
   * @returns whether content growth retains bottom-follow ownership.
   */
  get followingTail() {
    return this.state.followingTail;
  }
  /**
   * Adopt the committed Session's scroll memory.
   * @param store - scroll memory for the current Session.
   */
  setStore(store) {
    this.store = store;
  }
  /**
   * Connect history policy to settled reading observations.
   * @param sampled - receives settled reader positions.
   * @returns a disposer that disconnects only this listener.
   */
  connect(sampled) {
    this.sampled = sampled;
    return () => {
      if (this.sampled === sampled) this.sampled = null;
    };
  }
  /** Cancel timers and animation frames and detach the sample listener. */
  dispose() {
    this.cancelPending();
    this.sampled = null;
  }
  /** Release bottom follow and pending sampling for an explicit navigation. */
  pauseFollowing() {
    this.cancelPending();
    this.publish({ ...this.state, followingTail: false });
  }
  /**
   * Land at the current floor and clear saved reader position.
   * @param behavior - immediate positioning, or one native animation when the reader's own input moved the tail.
   */
  followTail(behavior = "instant") {
    const landing = this.viewport.scrollToBottom(this.follow, behavior);
    if (landing === null) return;
    this.cancelPending();
    this.commit(landing, true, this.viewport.latestTurn);
  }
  /**
   * Follow the tail on the active fold's animation clock.
   * @param input - whether the reader's own input requests the landing rather than a content change.
   * @returns whether a fold batch owns the tail movement instead of a separate scroll animation.
   */
  followInputFold(input) {
    this.cancelPending();
    return this.viewport.followInputFold(this.follow, input);
  }
  /**
   * Let fold batches read follow intent and commit their tail landings.
   * @returns a disposer that disconnects this reading policy from the viewport.
   */
  bindFolds() {
    return this.viewport.bindReader({
      follow: this.follow,
      landedAtTail: (landing) => {
        this.cancelPending();
        this.commit(landing, true, this.viewport.latestTurn);
      },
      pending: () => this.pending
    });
  }
  /** Stop a native follow animation where it is; the next sampled position decides follow intent. */
  interruptFollow() {
    this.viewport.interruptFollow(this.follow);
  }
  /** Restore the Session's semantic position, or follow the tail when none is saved. */
  restore() {
    const saved = this.store.read();
    if (saved === null) {
      this.followTail();
      return;
    }
    const landing = this.viewport.restore(saved);
    if (landing === null) return;
    this.cancelPending();
    const following = this.follow.nearBottom(landing.metrics);
    this.commit(landing, following, following ? this.viewport.latestTurn : this.state.activeTurn, following);
    if (!this.state.followingTail && landing.position === null) {
      const position = this.viewport.capturePosition();
      if (position !== null) this.store.save(position);
    }
    this.refreshActiveTurn();
  }
  /**
   * Adopt a known landing without rediscovering its anchor.
   * @param landing - measured navigation result that replaces pending reader input.
   */
  acceptNavigation(landing) {
    this.cancelPending();
    const following = this.follow.nearBottom(landing.metrics);
    this.commit(landing, following, landing.turn ?? (following ? this.viewport.latestTurn : this.state.activeTurn));
  }
  /**
   * Retain reading policy while history changes the anchor's geometry.
   * @param landing - compensated position that retains the current reading policy.
   */
  preservePosition(landing) {
    this.cancelPending();
    this.commit(landing, this.state.followingTail, this.state.activeTurn);
  }
  /**
   * Handle pinned layout movement and reader arrivals at the floor immediately.
   * @param scroll - attributed scroll delivery; other reader movement remains pending until sampled.
   */
  onScroll = (scroll) => {
    if (this.follow.animating) return;
    if (!scroll.movedByReader && this.state.followingTail || scroll.movedByReader && Math.abs(scroll.metrics.top - scroll.metrics.floor) < 1) {
      this.followTail();
      this.sampled?.({ position: null, movedByReader: scroll.movedByReader, followingTail: true });
      return;
    }
    this.sampleTimer ??= window.setTimeout(this.flushSample, SCROLL_SAMPLE_INTERVAL_MS);
  };
  /**
   * Settle pending reader movement; only the outer scroller can finish its native follow animation.
   * @param outer - whether the event belongs to the outer scroller rather than a process body.
   */
  onScrollEnd = (outer = true) => {
    if (this.follow.animating) {
      if (!outer) return;
      const scroll = this.viewport.readScroll();
      if (scroll === null) return;
      if (this.follow.settle(scroll.metrics)) {
        this.followTail();
        return;
      }
      this.viewport.acknowledge(scroll.metrics);
      this.publish({ ...this.state, followingTail: false });
      this.refreshActiveTurn();
      return;
    }
    this.flushSample();
  };
  /** Reconcile a layout change without overriding unsampled reader input. */
  onResize() {
    if (this.pending) return;
    if (this.state.followingTail) this.followTail();
    else this.refreshActiveTurn();
  }
  /** Resolve the active turn from tail ownership or a coalesced reading-line probe. */
  refreshActiveTurn() {
    if (this.pending) return;
    if (this.state.followingTail) {
      this.publish({ ...this.state, initialized: true, activeTurn: this.viewport.latestTurn });
      return;
    }
    if (this.probeFrame !== null) return;
    if (typeof requestAnimationFrame !== "function") this.probe();
    else this.probeFrame = requestAnimationFrame(this.probe);
  }
  commit(landing, followingTail, activeTurn, initialized = true) {
    if (followingTail) this.store.save(null);
    else if (landing.position !== null) this.store.save(landing.position);
    this.publish({ initialized, followingTail, activeTurn });
  }
  publish(state) {
    this.follow.setFollowing(state.followingTail);
    if (state.initialized === this.state.initialized && state.followingTail === this.state.followingTail && state.activeTurn === this.state.activeTurn) return;
    this.state = state;
    this.onChange(state);
  }
  cancelPending() {
    if (this.sampleTimer !== null) window.clearTimeout(this.sampleTimer);
    if (this.probeFrame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.probeFrame);
    this.sampleTimer = null;
    this.probeFrame = null;
  }
  probe = () => {
    this.probeFrame = null;
    if (this.pending) return;
    const scroll = this.viewport.readScroll();
    if (scroll === null) return;
    const activeTurn = this.follow.nearBottom(scroll.metrics) ? this.viewport.latestTurn : this.viewport.readVisibleTurn(scroll.metrics);
    this.publish({ ...this.state, initialized: true, activeTurn });
  };
  flushSample = () => {
    if (!this.pending) return;
    this.cancelPending();
    const scroll = this.viewport.readScroll();
    if (scroll === null) return;
    const followingTail = this.follow.sample(scroll.metrics, scroll.movedByReader);
    let position = null;
    if (!scroll.movedByReader && followingTail) this.followTail();
    else {
      position = followingTail ? null : this.viewport.capturePosition();
      this.viewport.acknowledge(scroll.metrics);
      if (followingTail || position !== null) this.store.save(position);
      const activeTurn = this.follow.nearBottom(scroll.metrics) ? this.viewport.latestTurn : this.viewport.readVisibleTurn(scroll.metrics);
      this.publish({ initialized: true, followingTail, activeTurn });
    }
    this.sampled?.({ position, movedByReader: scroll.movedByReader, followingTail });
  };
};
function useChatReading(viewport, store, initialTurn) {
  const [state, setState] = (0, import_react6.useState)(() => ({
    initialized: false,
    followingTail: store.read() === null,
    activeTurn: initialTurn
  }));
  const follow = useScrollFollow(state.followingTail, FOLLOW_THRESHOLD + 1);
  const [reading2] = (0, import_react6.useState)(() => new ChatReading(viewport, store, state, setState, follow));
  (0, import_react6.useLayoutEffect)(() => {
    reading2.setStore(store);
  }, [reading2, store]);
  (0, import_react6.useLayoutEffect)(() => reading2.bindFolds(), [reading2]);
  (0, import_react6.useLayoutEffect)(() => () => {
    reading2.dispose();
  }, [reading2]);
  return { reading: reading2, state };
}

// source/ui-chat/client/chat/use-chat-viewport.ts
var import_react9 = require("react");

// source/ui-chat/client/chat/flow-motion.ts
var import_react8 = require("react");

// source/ui-chat/client/chat/searchable-hidden.ts
var import_react7 = require("react");
function useSearchableHidden(hidden, reveal, transition) {
  const ref = (0, import_react7.useRef)(null);
  (0, import_react7.useLayoutEffect)(() => {
    const element = ref.current;
    if (element === null) return;
    if (hidden && element.contains(element.ownerDocument.activeElement)) {
      reveal();
      return;
    }
    const commit = () => {
      if (hidden) element.setAttribute("hidden", "until-found");
      else element.removeAttribute("hidden");
    };
    if (transition === void 0) commit();
    else transition(element, hidden, commit);
  }, [hidden, reveal, transition]);
  (0, import_react7.useEffect)(() => {
    const element = ref.current;
    if (element === null) return;
    element.addEventListener("beforematch", reveal);
    return () => {
      element.removeEventListener("beforematch", reveal);
    };
  }, [reveal]);
  return ref;
}

// source/ui-chat/client/chat/flow-motion.ts
var FADE_OUT_MS = 70;
var CLOSE_DELAY_MS = 50;
var CLOSE_MS = 110;
var SETTLE_SLACK_MS = 80;
var MOTION_SCOPE = "[data-chat-motion], [data-resident-motion]";
var EASING = "cubic-bezier(0.4, 0, 0.2, 1)";
var RESIDENT_MS = 200;
var RESIDENT_EASING = "ease-out";
function residentEase(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const bezier = (u, p1, p2) => 3 * (1 - u) * (1 - u) * u * p1 + 3 * (1 - u) * u * u * p2 + u * u * u;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2;
    if (bezier(mid, 0, 0.58) < t) low = mid;
    else high = mid;
  }
  return bezier((low + high) / 2, 0, 1);
}
function residentMotion(element) {
  return element.closest("[data-resident-motion]") !== null;
}
function motionEnabled(element) {
  if (element.closest(MOTION_SCOPE) === null) return false;
  return typeof matchMedia !== "function" || !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function hiddenOrCollapsing(element) {
  return element.hasAttribute("hidden") || element.dataset.chatMotion === "collapse";
}
function revealedShare(box, progress) {
  const start = box.height === 0 ? 0 : box.fromHeight / box.height;
  return start + (1 - start) * progress;
}
function createFlowMotion(driver, foldingChanged, beforeInstantHide) {
  const running = /* @__PURE__ */ new Map();
  let folding = 0;
  const foldIdleListeners = /* @__PURE__ */ new Set();
  let batchScheduled = false;
  const boxes = /* @__PURE__ */ new Map();
  let frameRequest = null;
  let batch = false;
  let cancelled = false;
  let clearEpoch = 0;
  let batchCleanup = null;
  let cancelEmptyBatch = null;
  let settling = false;
  let anchoringDisabled = false;
  function cancelInput() {
    if (batch) cancelled = true;
  }
  function resumeInput() {
    if (batch) cancelled = false;
  }
  function batchMember(box) {
    return box.element.parentElement?.closest('[data-chat-motion="collapse"]') === null;
  }
  function runBatch(current) {
    for (const box of [...boxes.values()]) {
      if (!batchMember(box)) continue;
      if (box.element.parentElement?.closest("[hidden]") != null) {
        box.finish();
        continue;
      }
      const height = box.element.offsetHeight;
      const marginTop = Number.parseFloat(getComputedStyle(box.element).marginTop) || 0;
      if (!box.closing) {
        box.fromHeight = Math.min(height, box.height);
        box.fromMarginTop = Math.min(marginTop, box.marginTop);
        continue;
      }
      box.height = height;
      box.marginTop = marginTop;
      if (height === 0 && marginTop === 0) box.finish();
    }
    const owned = [...boxes.values()];
    const members = owned.filter(batchMember).sort((left, right) => left.element.compareDocumentPosition(right.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    if (!members.some((box) => box.closing)) return false;
    batch = true;
    cancelled = false;
    const travelling = current.begin(members.map((box) => box.closing ? box : {
      element: box.element,
      height: box.height - box.fromHeight,
      marginTop: box.marginTop - box.fromMarginTop,
      closing: false
    }));
    batchCleanup = () => {
      current.finish(true);
    };
    for (const box of owned) box.take();
    const residentBatch = members.every((box) => residentMotion(box.element));
    for (const box of members) {
      box.element.style.transition = "none";
      box.element.style.height = `${box.closing ? box.height : box.fromHeight}px`;
      box.element.style.marginTop = `${box.closing ? box.marginTop : box.fromMarginTop}px`;
      box.element.style.opacity = box.closing || residentBatch ? "1" : String(revealedShare(box, 0));
    }
    const memberSet = new Set(members);
    const settledTravel = /* @__PURE__ */ new Set();
    const freezeTravelling = () => {
      for (const element of travelling) {
        if (settledTravel.has(element)) continue;
        settledTravel.add(element);
        element.style.translate = "";
        for (const box of owned) {
          if (memberSet.has(box) || !element.contains(box.element)) continue;
          box.element.style.transition = "none";
          box.element.style.height = `${box.height}px`;
          box.element.style.marginTop = `${box.marginTop}px`;
          box.element.style.opacity = "1";
        }
      }
    };
    freezeTravelling();
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const closeDelay = residentBatch ? 0 : CLOSE_DELAY_MS;
    const closeMs = residentBatch ? RESIDENT_MS : CLOSE_MS;
    let started;
    let displacement = 0;
    const settle = (finishCancelled) => {
      batch = false;
      batchCleanup = null;
      cancelEmptyBatch = null;
      settling = true;
      try {
        for (const box of owned) if (boxes.get(box.element) === box) box.finish();
        current.finish(finishCancelled);
      } finally {
        settling = false;
      }
      if (folding === 0) notifyIdle();
      if ([...boxes.values()].some((box) => box.held)) flushBatch();
    };
    cancelEmptyBatch = () => {
      if (members.some((box) => box.closing && boxes.get(box.element) === box)) return;
      if (frameRequest !== null) cancelAnimationFrame(frameRequest);
      frameRequest = null;
      settle(true);
    };
    const tick = (now) => {
      frameRequest = null;
      started ??= now;
      const elapsed = reduced ? closeDelay + closeMs : now - started;
      const linear = Math.min(1, Math.max(0, (elapsed - closeDelay) / closeMs));
      const progress = residentBatch ? residentEase(linear) : linear * linear * (3 - 2 * linear);
      current.prepare(progress, cancelled);
      freezeTravelling();
      for (const box of members) {
        if (boxes.get(box.element) !== box) continue;
        if (box.closing) {
          box.element.style.height = `${box.height * (1 - progress)}px`;
          box.element.style.marginTop = `${box.marginTop * (1 - progress)}px`;
          box.element.style.opacity = residentBatch ? "1" : travelling.has(box.element) ? "1" : String(Math.max(0, 1 - elapsed / FADE_OUT_MS));
        } else {
          box.element.style.height = `${box.fromHeight + (box.height - box.fromHeight) * progress}px`;
          box.element.style.marginTop = `${box.fromMarginTop + (box.marginTop - box.fromMarginTop) * progress}px`;
          box.element.style.opacity = residentBatch ? "1" : String(revealedShare(box, progress));
        }
      }
      displacement = current.frame(progress, cancelled);
      let removedBefore = 0;
      for (const box of members) {
        if (boxes.get(box.element) !== box) continue;
        if (box.closing) {
          if (!travelling.has(box.element)) box.element.style.translate = `0 ${displacement + removedBefore}px`;
          removedBefore += (box.height + box.marginTop) * progress;
        } else removedBefore -= (box.height - box.fromHeight + box.marginTop - box.fromMarginTop) * progress;
      }
      if (linear < 1) {
        frameRequest = requestAnimationFrame(tick);
        return;
      }
      settle(cancelled);
    };
    if (reduced) tick(0);
    else frameRequest = requestAnimationFrame(tick);
    return true;
  }
  function foldActive() {
    return folding > 0;
  }
  function onFoldIdle(listener) {
    if (folding === 0) listener();
    else foldIdleListeners.add(listener);
    return () => {
      foldIdleListeners.delete(listener);
    };
  }
  function flushBatch() {
    batchScheduled = false;
    if (batch) return;
    const current = [...boxes.values()].some((box) => box.closing) ? driver() : null;
    if (current !== null && runBatch(current)) return;
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const box of [...boxes.values()]) {
      if (reduced || box.held && box.closing) box.finish();
      else if (box.held) box.release();
    }
  }
  function scheduleBatch() {
    if (batchScheduled) return;
    batchScheduled = true;
    const epoch = clearEpoch;
    queueMicrotask(() => {
      if (epoch === clearEpoch) flushBatch();
    });
  }
  function foldStarted() {
    folding += 1;
    if (folding !== 1 || anchoringDisabled) return;
    anchoringDisabled = true;
    foldingChanged(true);
  }
  function foldEnded() {
    folding = Math.max(0, folding - 1);
    if (folding === 0 && !settling) notifyIdle();
  }
  function notifyIdle() {
    if (anchoringDisabled) {
      anchoringDisabled = false;
      foldingChanged(false);
    }
    const listeners = [...foldIdleListeners];
    foldIdleListeners.clear();
    for (const listener of listeners) listener();
  }
  function clearMotion(element, onEnd, timer) {
    element.removeEventListener("transitionend", onEnd);
    clearTimeout(timer);
    running.delete(element);
    boxes.delete(element);
    const { style } = element;
    style.height = "";
    style.marginTop = "";
    style.opacity = "";
    style.overflow = "";
    style.transition = "";
    style.translate = "";
    delete element.dataset.chatMotion;
  }
  function cancelMotion(element) {
    running.get(element)?.();
    cancelEmptyBatch?.();
  }
  function collapse(element, done) {
    cancelMotion(element);
    const height = element.offsetHeight;
    const marginTop = Number.parseFloat(getComputedStyle(element).marginTop) || 0;
    if (height === 0 && marginTop === 0) {
      done();
      return;
    }
    const { style } = element;
    const held = batch;
    element.dataset.chatMotion = "collapse";
    foldStarted();
    scheduleBatch();
    style.transition = "none";
    style.overflow = "hidden";
    style.height = `${height}px`;
    style.marginTop = `${marginTop}px`;
    const resident = residentMotion(element);
    if (!held) {
      void element.offsetHeight;
      if (resident) {
        style.transition = `height ${RESIDENT_MS}ms ${RESIDENT_EASING}, margin-top ${RESIDENT_MS}ms ${RESIDENT_EASING}`;
        style.opacity = "1";
      } else {
        style.transition = `opacity ${FADE_OUT_MS}ms ${EASING}, height ${CLOSE_MS}ms ${EASING} ${CLOSE_DELAY_MS}ms, margin-top ${CLOSE_MS}ms ${EASING} ${CLOSE_DELAY_MS}ms`;
        style.opacity = "0";
      }
      style.height = "0px";
      style.marginTop = "0px";
    }
    const finish = () => {
      if (running.get(element) !== cancel) return;
      clearMotion(element, onEnd, timer);
      done();
      foldEnded();
    };
    const onEnd = (event) => {
      if (event.target === element && event.propertyName === "height") finish();
    };
    const timer = held ? void 0 : setTimeout(finish, (resident ? RESIDENT_MS : CLOSE_DELAY_MS + CLOSE_MS) + SETTLE_SLACK_MS);
    const cancel = () => {
      clearMotion(element, onEnd, timer);
      foldEnded();
    };
    if (!held) element.addEventListener("transitionend", onEnd);
    running.set(element, cancel);
    boxes.set(element, {
      element,
      height,
      marginTop,
      fromHeight: height,
      fromMarginTop: marginTop,
      closing: true,
      held,
      finish,
      release: () => {
      },
      take: () => {
        element.removeEventListener("transitionend", onEnd);
        clearTimeout(timer);
      }
    });
  }
  function reveal(element) {
    cancelMotion(element);
    const height = element.offsetHeight;
    if (height === 0) return;
    const marginTop = Number.parseFloat(getComputedStyle(element).marginTop) || 0;
    scheduleBatch();
    const { style } = element;
    const resident = residentMotion(element);
    element.dataset.chatMotion = "reveal";
    style.transition = "none";
    style.overflow = "hidden";
    style.opacity = resident ? "1" : "0";
    style.height = "0px";
    style.marginTop = "0px";
    const finish = () => {
      if (running.get(element) !== finish) return;
      clearMotion(element, onEnd, timer);
    };
    const onEnd = (event) => {
      if (event.target === element && event.propertyName === "height") finish();
    };
    let timer;
    const startTransition = () => {
      void element.offsetHeight;
      style.transition = resident ? `height ${RESIDENT_MS}ms ${RESIDENT_EASING}, margin-top ${RESIDENT_MS}ms ${RESIDENT_EASING}` : `height ${CLOSE_MS}ms ${EASING} ${CLOSE_DELAY_MS}ms, margin-top ${CLOSE_MS}ms ${EASING} ${CLOSE_DELAY_MS}ms, opacity ${CLOSE_MS}ms ${EASING} ${CLOSE_DELAY_MS}ms`;
      style.height = `${height}px`;
      style.marginTop = `${marginTop}px`;
      style.opacity = "1";
      timer = setTimeout(finish, (resident ? RESIDENT_MS : CLOSE_DELAY_MS + CLOSE_MS) + SETTLE_SLACK_MS);
      element.addEventListener("transitionend", onEnd);
    };
    const held = batch;
    if (!held) startTransition();
    running.set(element, finish);
    const box = {
      element,
      height,
      marginTop,
      fromHeight: 0,
      fromMarginTop: 0,
      closing: false,
      held,
      finish,
      release: () => {
        box.held = false;
        startTransition();
      },
      take: () => {
        element.removeEventListener("transitionend", onEnd);
        clearTimeout(timer);
      }
    };
    boxes.set(element, box);
  }
  function clear() {
    clearEpoch++;
    batchScheduled = false;
    batch = false;
    cancelled = false;
    if (frameRequest !== null) cancelAnimationFrame(frameRequest);
    frameRequest = null;
    batchCleanup?.();
    batchCleanup = null;
    cancelEmptyBatch = null;
    foldIdleListeners.clear();
    for (const cancel of [...running.values()]) cancel();
  }
  function hideNow(element, commit) {
    beforeInstantHide?.(element);
    commit();
  }
  return {
    collapse,
    reveal,
    cancelMotion,
    foldActive,
    onFoldIdle,
    cancelInput,
    resumeInput,
    clear,
    hideNow,
    active: () => running.size > 0 || batchScheduled || batch || settling,
    inputActive: () => batch || batchScheduled && [...boxes.values()].some((box) => box.closing && batchMember(box))
  };
}
function useFlowTransition(motion, grow) {
  const current = (0, import_react8.useRef)(null);
  (0, import_react8.useLayoutEffect)(() => () => {
    if (current.current !== null) motion?.cancelMotion(current.current);
    current.current = null;
  }, [motion]);
  const transition = (0, import_react8.useCallback)((element, hidden, commit) => {
    const mounted = current.current === element;
    const animate = mounted && motionEnabled(element);
    current.current = element;
    if (hidden) {
      if (hiddenOrCollapsing(element)) return;
      if (mounted && motionEnabled(element) && motion !== void 0) motion.collapse(element, commit);
      else if (mounted && motion?.hideNow !== void 0) motion.hideNow(element, commit);
      else commit();
      return;
    }
    motion?.cancelMotion(element);
    const wasHidden = element.hasAttribute("hidden");
    commit();
    if (wasHidden && animate && (grow || element.closest("[data-resident-motion]") !== null)) motion?.reveal(element);
  }, [motion, grow]);
  return motion === void 0 ? void 0 : transition;
}
function useFlowHidden(hidden, reveal, motion) {
  return useSearchableHidden(hidden, reveal, useFlowTransition(motion, false));
}
function useMotionHidden(ref, hidden, motion) {
  const transition = useFlowTransition(motion, true);
  (0, import_react8.useLayoutEffect)(() => {
    const element = ref.current;
    if (element === null) return;
    transition?.(element, hidden, () => {
      if (hidden) element.setAttribute("hidden", "");
      else element.removeAttribute("hidden");
    });
  }, [ref, hidden, transition]);
}

// source/ui-chat/client/chat/use-chat-viewport.ts
var READING_INTENTS = ["wheel", "touchstart", "pointerdown", "keydown", "beforematch"];
var SCROLL_KEYS = /* @__PURE__ */ new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
var ChatViewport = class {
  elements = null;
  observer = null;
  events = null;
  turns = [];
  observation = { top: 0, landing: null };
  paging = null;
  historyPrepend = null;
  reader = null;
  historyEdge = null;
  historyHeight = 0;
  historyScrolling = /* @__PURE__ */ new Set();
  historyPointer = false;
  historyTouch = false;
  /** Rows measured before an instant close; see {@link ChatViewport.keepAboveClosing}. */
  closing = null;
  /** Discards a closing measurement that no size observation consumed by the end of its frame. */
  closingFrame = null;
  /** Content height without fold room at the latest size observation: the content that frame painted. */
  settledContent = 0;
  /** The pending or running fold batch lands at the tail. */
  tailRequested = false;
  /** The tail request came from the reader's own input rather than from a content change. */
  tailInput = false;
  /** Switches the running batch to a tail landing; null while no batch runs. */
  retarget = null;
  /** Transition state and row callbacks owned by this viewport's attachment. */
  motion = createFlowMotion(
    () => this.foldDriver(),
    (active) => {
      if (this.elements !== null) this.elements.scroller.style.overflowAnchor = active ? "none" : "";
    },
    (element) => {
      this.measureClosing(element);
    }
  );
  /**
   * Bind to the containing scrollport and observe content and viewport sizes.
   * @param list - Chat root inside an optional shared conversation scrollport.
   * @param column - ordered outer Node/Group boxes; its size changes invalidate cached landings.
   */
  attach(list, column) {
    this.detach();
    const scroller = list.closest("[data-conversation-scroll]") ?? list;
    const composer = scroller.querySelector("[data-composer-seat]");
    const spacer = list.querySelector("[data-chat-turn-spacer]");
    const elements = { list, column, scroller, composer, spacer };
    this.elements = elements;
    if (spacer !== null) spacer.style.height = "";
    scroller.addEventListener("scroll", this.onHistoryScroll, { passive: true, capture: true });
    scroller.addEventListener("pointerdown", this.onHistoryPointerDown, { passive: true, capture: true });
    scroller.addEventListener("touchstart", this.onHistoryTouch, { passive: true, capture: true });
    for (const type of ["pointerup", "pointercancel", "touchend", "touchcancel", "transitionend", "transitioncancel"]) {
      scroller.ownerDocument.addEventListener(type, this.onHistoryRelease, true);
    }
    scroller.addEventListener("scroll", this.onScroll, { passive: true });
    scroller.addEventListener("scrollend", this.onScrollEnd, { passive: true, capture: true });
    for (const type of READING_INTENTS) scroller.addEventListener(type, this.onIntent, { passive: true, capture: true });
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver((entries) => {
        if (this.elements !== elements) return;
        if (entries.some((entry) => entry.target === elements.scroller)) this.historyHeight = elements.scroller.clientHeight;
        this.settledContent = elements.scroller.scrollHeight - this.spacerHeight();
        this.keepAboveClosing();
        this.reclaimBelow();
        this.invalidate();
        this.pruneHistoryScrolling();
        this.events?.resize();
      });
      this.observer.observe(column);
      this.observer.observe(scroller);
      if (composer !== null) this.observer.observe(composer);
    }
  }
  /** The attached scroll container: the enclosing Conversation scrollport, or Chat's own list without one. */
  get scroller() {
    return this.elements?.scroller ?? null;
  }
  /** Disconnect DOM resources and clear observations for the detached view. */
  detach() {
    this.historyPrepend = null;
    this.stopPreserving();
    this.motion.clear();
    if (this.elements !== null) this.elements.scroller.style.overflowAnchor = "";
    this.dropClosing();
    const scroller = this.elements?.scroller;
    scroller?.removeEventListener("scroll", this.onHistoryScroll, true);
    scroller?.removeEventListener("pointerdown", this.onHistoryPointerDown, true);
    scroller?.removeEventListener("touchstart", this.onHistoryTouch, true);
    for (const type of ["pointerup", "pointercancel", "touchend", "touchcancel", "transitionend", "transitioncancel"]) {
      scroller?.ownerDocument.removeEventListener(type, this.onHistoryRelease, true);
    }
    this.historyHeight = 0;
    this.historyScrolling.clear();
    this.historyPointer = false;
    this.historyTouch = false;
    this.elements?.scroller.removeEventListener("scroll", this.onScroll);
    this.elements?.scroller.removeEventListener("scrollend", this.onScrollEnd, true);
    for (const type of READING_INTENTS) this.elements?.scroller.removeEventListener(type, this.onIntent, true);
    this.observer?.disconnect();
    this.observer = null;
    this.elements = null;
    this.events = null;
    this.tailRequested = false;
    this.tailInput = false;
    this.retarget = null;
    this.turns = [];
    this.observation = { top: 0, landing: null };
  }
  /**
   * Connect business policy without changing DOM listener ownership.
   * @param events - business handlers for scroll and layout changes.
   * @returns a disposer that disconnects only these handlers.
   */
  connect(events) {
    this.events = events;
    return () => {
      if (this.events === events) this.events = null;
    };
  }
  /**
   * Adopt the loaded turn anchors without querying the DOM.
   * @param turns - ordered loaded turns from the committed Chat snapshot.
   */
  updateTurns(turns) {
    this.turns = turns;
  }
  /**
   * Resolve the tail from the committed turn index.
   * @returns the latest loaded turn, or null for an empty window.
   */
  get latestTurn() {
    return this.turns.at(-1)?.turn ?? null;
  }
  /** Discard geometry-dependent landing knowledge while retaining scroll attribution. */
  invalidate() {
    this.observation.landing = null;
  }
  spacerHeight() {
    const spacer = this.elements?.spacer;
    return spacer == null ? 0 : Number.parseFloat(spacer.style.height) || 0;
  }
  setSpacer(height) {
    const spacer = this.elements?.spacer;
    if (spacer == null) return;
    const next = height <= 0 ? "" : `${Math.ceil(height)}px`;
    if (spacer.style.height !== next) spacer.style.height = next;
  }
  /**
   * Connect the reading policy that fold batches consult.
   * @param reader - follow intent and the tail-landing commit.
   * @returns a disposer that disconnects only this reader.
   */
  bindReader(reader) {
    this.reader = reader;
    return () => {
      if (this.reader === reader) this.reader = null;
    };
  }
  /**
   * Land the pending or running fold batch at the tail instead of starting a separate scroll.
   * @param follow - follow controller whose native animation yields to the batch.
   * @param input - whether the reader's own input requests the landing; a content change, such as a Turn
   * ending, requests it in place of the immediate follow.
   * @returns whether a fold owns the tail movement.
   */
  followInputFold(follow, input) {
    if (this.elements === null || this.reader === null || !this.motion.inputActive()) return false;
    this.interruptFollow(follow);
    this.tailRequested = true;
    this.tailInput ||= input;
    this.retarget?.();
    return true;
  }
  /**
   * Drive one fold batch on its frame clock. A tail landing ends at the floor, never above the reader's
   * compensated position; a reader landing keeps the visible content still. Both install only the room
   * the landing lacks.
   * @returns the batch driver, or null while detached or without a reading policy.
   */
  foldDriver() {
    const elements = this.elements;
    const reader = this.reader;
    if (elements === null || reader === null) return null;
    const { follow } = reader;
    let tail = false;
    let start = 0;
    let base = 0;
    let target = 0;
    let removed = 0;
    let growth = 0;
    let initialHeight = 0;
    let finalRoom = 0;
    let previousColumnHeight = 0;
    let previousProgress = 0;
    let segmentProgress = 0;
    let segmentTop = 0;
    let written = 0;
    const closing = [];
    const travelling = /* @__PURE__ */ new Set();
    let reference = null;
    let referenceTop = 0;
    let viewportTop = 0;
    const screenTop = (element) => element.getBoundingClientRect().top - viewportTop;
    const aim = () => {
      const finalHeight = initialHeight - removed + growth;
      const height = elements.scroller.clientHeight;
      target = tail ? Math.max(base, finalHeight - height, 0) : base;
      finalRoom = target === 0 ? 0 : Math.max(0, target + height - finalHeight);
    };
    const restart = () => {
      segmentTop = elements.scroller.scrollTop;
      segmentProgress = previousProgress;
    };
    const automatic = (cancelled) => !(cancelled && tail);
    const position = (progress, cancelled) => {
      if (!automatic(cancelled)) return elements.scroller.scrollTop;
      const remaining = segmentProgress === 1 ? 1 : (progress - segmentProgress) / (1 - segmentProgress);
      return segmentTop + (target - segmentTop) * remaining;
    };
    const room = (top, progress, cancelled) => Math.max(
      automatic(cancelled) ? finalRoom : 0,
      top + elements.scroller.clientHeight - (initialHeight + (growth - removed) * progress)
    );
    return {
      begin: (boxes) => {
        tail = this.tailRequested || follow.active && !reader.pending();
        const input = this.tailInput;
        this.tailRequested = false;
        this.tailInput = false;
        viewportTop = elements.scroller.getBoundingClientRect().top;
        start = elements.scroller.scrollTop;
        const originalRoom = this.spacerHeight();
        initialHeight = Math.max(elements.column.offsetHeight, elements.scroller.scrollHeight - originalRoom);
        if (tail && !input) {
          const pinned = originalRoom === 0 && this.settledContent > elements.scroller.clientHeight && follow.active && !reader.pending() && !follow.animating;
          const external = elements.scroller.scrollHeight - originalRoom - this.settledContent;
          if (external > 0.5 && pinned) {
            elements.scroller.scrollTop = start + external;
            start = elements.scroller.scrollTop;
            this.observation = { top: start, landing: null };
          }
        }
        let above = 0;
        const below = [];
        for (const box of boxes) {
          const amount = box.height + box.marginTop;
          const top = box.element.getBoundingClientRect().top - box.marginTop;
          if (box.closing) {
            removed += amount;
            above += Math.max(0, Math.min(amount, viewportTop - top));
            if (top >= viewportTop) below.push(box.element);
            closing.push(box);
          } else {
            growth += amount;
            if (top < viewportTop) above -= amount;
          }
        }
        if (!tail) reference = this.readingReference();
        const referenceBefore = reference === null ? 0 : screenTop(reference);
        elements.column.dataset.inputFold = "";
        if (reference !== null) {
          referenceTop = screenTop(reference);
          above -= referenceTop - referenceBefore;
        }
        base = Math.max(0, start - above);
        segmentTop = start;
        written = start;
        previousColumnHeight = elements.column.offsetHeight;
        aim();
        this.setSpacer(Math.max(originalRoom, finalRoom, removed));
        if (tail) follow.setFollowing(true);
        this.retarget = () => {
          tail = true;
          follow.setFollowing(true);
          this.motion.resumeInput();
          aim();
          restart();
          if (target <= segmentTop) return;
          for (const box of closing) {
            const shift = Number.parseFloat(box.element.style.translate.split(" ")[1] ?? "") || 0;
            if (box.element.getBoundingClientRect().top - shift - box.marginTop >= viewportTop) travelling.add(box.element);
          }
        };
        if (tail && target > start) for (const element of below) travelling.add(element);
        return travelling;
      },
      prepare: (progress, cancelled) => {
        if (this.elements !== elements) return;
        if (!tail) {
          const drift = elements.scroller.scrollTop - written;
          if (Math.abs(drift) > 0.5) {
            base = Math.max(0, base + drift);
            segmentTop += drift;
            referenceTop -= drift;
            aim();
          }
        }
        const added = elements.column.offsetHeight - previousColumnHeight;
        if (added !== 0) {
          initialHeight += added;
          aim();
          restart();
        }
        const top = position(progress, cancelled);
        this.setSpacer(Math.max(this.spacerHeight(), room(top, progress, cancelled)));
      },
      frame: (progress, cancelled) => {
        if (this.elements !== elements) return 0;
        const top = position(progress, cancelled);
        elements.scroller.scrollTop = top;
        this.setSpacer(room(top, progress, cancelled));
        written = elements.scroller.scrollTop;
        if (reference !== null && progress === 1) referenceTop = screenTop(reference);
        if (automatic(cancelled)) this.observation = { top: written, landing: null };
        previousColumnHeight = elements.column.offsetHeight;
        previousProgress = progress;
        return written - start;
      },
      finish: (cancelled) => {
        this.retarget = null;
        this.tailRequested = false;
        this.tailInput = false;
        if (this.elements !== elements) return;
        void elements.column.offsetHeight;
        delete elements.column.dataset.inputFold;
        if (!tail || cancelled) {
          if (!tail && reference?.isConnected === true && reference.closest("[hidden]") === null) {
            const shift = screenTop(reference) - referenceTop;
            if (Math.abs(shift) > 0.5) {
              const top2 = elements.scroller.scrollTop + shift;
              const content2 = elements.scroller.scrollHeight - this.spacerHeight();
              this.setSpacer(Math.max(this.spacerHeight(), top2 + elements.scroller.clientHeight - content2));
              elements.scroller.scrollTop = top2;
            }
          }
          const metrics2 = scrollMetrics(elements.scroller);
          const height = elements.scroller.scrollHeight - this.spacerHeight();
          this.setSpacer(metrics2.top === 0 ? 0 : Math.max(0, metrics2.top + metrics2.height - height));
          if (tail) this.invalidate();
          else this.observation = { top: elements.scroller.scrollTop, landing: null };
          return;
        }
        const content = elements.scroller.scrollHeight - this.spacerHeight();
        const clientHeight = elements.scroller.clientHeight;
        const top = Math.max(target, content - clientHeight, 0);
        this.setSpacer(top === 0 ? 0 : Math.max(0, top + clientHeight - content));
        elements.scroller.scrollTop = top;
        const metrics = scrollMetrics(elements.scroller);
        const landing = { metrics, position: null, turn: this.latestTurn };
        this.observation = { top: metrics.top, landing };
        reader.landedAtTail(landing);
      }
    };
  }
  /**
   * Find the first visible top-level row at or below the scrollport top that holds no batch box.
   * Binary search over the ordered top-level rows reads O(log n) boxes.
   * @returns the reference row, or null when every visible row folds.
   */
  readingReference() {
    const elements = this.elements;
    if (elements === null) return null;
    const viewport = elements.scroller.getBoundingClientRect();
    const rows = (elements.column.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? elements.column).children;
    let low = 0;
    let high = rows.length;
    while (low < high) {
      const middle = low + high >>> 1;
      if (rows[middle].getBoundingClientRect().bottom > viewport.top) high = middle;
      else low = middle + 1;
    }
    for (let index = low; index < rows.length; index++) {
      const row = rows[index];
      if (row.hasAttribute("hidden")) continue;
      const rect = row.getBoundingClientRect();
      if (rect.top >= viewport.bottom) return null;
      if (rect.height === 0 || rect.bottom <= viewport.top) continue;
      if (row.hasAttribute("data-chat-motion") || row.querySelector("[data-chat-motion]") !== null) continue;
      return row;
    }
    return null;
  }
  /**
   * Measure only when rows close. Preserve positions above the collapse and anchor later rows to the
   * current end to account for same-commit inserts. Discard unused measurements after this frame.
   * @param element - the first row of this commit to close.
   */
  measureClosing(element) {
    const elements = this.elements;
    const reader = this.reader;
    if (elements === null || reader === null || this.closing !== null || !element.isConnected) return;
    if (!reader.follow.active || reader.follow.animating || reader.pending()) return;
    if (this.paging !== null || this.motion.foldActive() || this.motion.inputActive()) return;
    const scroller = elements.scroller;
    const scrollHeight = scroller.scrollHeight;
    const height = scroller.clientHeight;
    const painted = scroller.scrollTop + height;
    const origin = scroller.getBoundingClientRect().top - scroller.scrollTop;
    const rows = (elements.column.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? elements.column).children;
    const end = (row) => row !== element && !row.contains(element) && (element.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING) !== 0 ? painted : scrollHeight;
    const screen = (row, offset) => offset - origin - (end(row) - height);
    let low = 0;
    let high = rows.length;
    while (low < high) {
      const middle = low + high >>> 1;
      const row = rows[middle];
      if (screen(row, row.getBoundingClientRect().bottom) > 0) high = middle;
      else low = middle + 1;
    }
    let first = -1;
    for (let index = low; index < rows.length && first < 0; index++) {
      const row = rows[index];
      const rect = row.getBoundingClientRect();
      if (screen(row, rect.top) >= height) break;
      if (rect.height > 0 && !row.hasAttribute("hidden")) first = index;
    }
    if (first < 0) return;
    const anchors = [];
    const add = (row, rect) => {
      if (rect.height > 0 && !row.hasAttribute("hidden")) anchors.push({ element: row, fromEnd: end(row) - (rect.top - origin) });
    };
    add(rows[first], rows[first].getBoundingClientRect());
    for (let index = first + 1; index < rows.length; index++) {
      const row = rows[index];
      const rect = row.getBoundingClientRect();
      if (screen(row, rect.top) >= height) break;
      add(row, rect);
    }
    for (let index = first - 1; index >= 0; index--) {
      const row = rows[index];
      const rect = row.getBoundingClientRect();
      if (screen(row, rect.bottom) <= -height) break;
      add(row, rect);
    }
    this.closing = { rows: anchors, content: scrollHeight - this.spacerHeight() };
    if (typeof requestAnimationFrame === "function") {
      this.closingFrame = requestAnimationFrame(() => {
        this.closingFrame = requestAnimationFrame(() => {
          this.closingFrame = null;
          this.closing = null;
        });
      });
    }
  }
  dropClosing() {
    this.closing = null;
    if (this.closingFrame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.closingFrame);
    this.closingFrame = null;
  }
  /**
   * Keep a following reader's content still after rows closed at once, for example work details at Turn
   * completion: the first visible row keeps its screen position, or, when it closed, the first surviving row
   * that followed it on screen, else the nearest surviving row above it. Room below fills the gap, at most half
   * the scrollport; beyond that the content end stops at the scrollport's middle. Called from the size
   * observation, after layout and before paint; only the observation of the frame that closed the rows uses
   * the measurement, and only while the reader still follows the tail with no fold batch, native animation,
   * unsampled movement, or paging writing positions.
   */
  keepAboveClosing() {
    const closing = this.closing;
    const elements = this.elements;
    const reader = this.reader;
    if (closing === null) return;
    this.dropClosing();
    if (elements === null || reader === null || !reader.follow.active || reader.follow.animating || reader.pending()) return;
    if (this.paging !== null || this.motion.foldActive() || this.motion.inputActive()) return;
    const scroller = elements.scroller;
    const content = scroller.scrollHeight - this.spacerHeight();
    if (content >= closing.content - 0.5) return;
    const height = scroller.clientHeight;
    const origin = scroller.getBoundingClientRect().top - scroller.scrollTop;
    const cap = height / 2;
    let top = content + cap - height;
    for (const row of closing.rows) {
      if (!row.element.isConnected || row.element.closest("[hidden]") !== null) continue;
      const rect = row.element.getBoundingClientRect();
      if (rect.height === 0) continue;
      top = rect.top - origin - (height - row.fromEnd);
      break;
    }
    if (top + height - content > cap) top = content + cap - height;
    top = Math.max(0, top);
    this.setSpacer(top === 0 ? 0 : Math.max(0, top + height - content));
    if (scroller.scrollTop !== top) scroller.scrollTop = top;
    const metrics = scrollMetrics(scroller);
    this.observation = { top: metrics.top, landing: { metrics, position: null, turn: this.latestTurn } };
  }
  /** Clear fold reservations after a display-mode change, allowing the scroll range to shrink. */
  resetBelow() {
    this.dropClosing();
    this.setSpacer(0);
    this.invalidate();
  }
  /**
   * Give reserved room back after acknowledged scrolling or content growth without clamping the reader.
   * Holds still during folds and unsampled movement; following includes the room that remains.
   */
  reclaimBelow() {
    const elements = this.elements;
    if (elements === null || elements.spacer === null) return;
    const current = this.spacerHeight();
    if (current === 0 || this.motion.foldActive()) return;
    const scroll = this.readScroll();
    if (scroll === null || scroll.movedByReader) return;
    const floorWithoutSpacer = scroll.metrics.floor - current;
    this.setSpacer(Math.min(current, Math.max(0, scroll.metrics.top - floorWithoutSpacer)));
  }
  /**
   * Stop an outstanding native follow animation at its current position before a reading gesture.
   * @param follow - follow controller bound to this scrollport.
   */
  interruptFollow(follow) {
    if (!follow.animating) return;
    const metrics = this.metrics();
    if (metrics === null || this.elements === null) return;
    follow.interrupt(this.elements.scroller, metrics);
    this.observation = { top: metrics.top, landing: null };
  }
  /**
   * Accept a sampled reader position without retaining a known landing.
   * @param metrics - settled reader position used as the next attribution baseline.
   */
  acknowledge(metrics) {
    this.observation = { top: metrics.top, landing: null };
    this.reclaimBelow();
  }
  /**
   * Compare the current scroll geometry with the last acknowledged position.
   * @returns current metrics and movement attribution, or null while detached.
   */
  readScroll() {
    const metrics = this.metrics();
    if (metrics === null) return null;
    return {
      metrics,
      movedByReader: Math.abs(metrics.top - Math.min(this.observation.top, metrics.floor)) > 0.5
    };
  }
  metrics() {
    const scroller = this.elements?.scroller;
    if (scroller === void 0) return null;
    return scrollMetrics(scroller);
  }
  anchor(key, identity = "position") {
    if (this.elements === null) return null;
    let nodePart = null;
    for (const row of this.elements.list.querySelectorAll("[data-chat-anchor-key]:not([hidden]):not([hidden] *)")) {
      if (row.dataset.chatAnchorKey === key || identity === "node" && row.dataset.chatNodeKey === key) return row;
      if (nodePart === null && row.dataset.chatNodeKey === key) nodePart = row;
    }
    return nodePart;
  }
  /**
   * Capture visible transcript content, excluding Turn controls that relocate when history expands.
   * @returns a visible semantic anchor, or null when no anchor can be resolved.
   */
  capturePosition() {
    const elements = this.elements;
    if (elements === null) return null;
    const { list, scroller, composer } = elements;
    const viewport = scroller.getBoundingClientRect();
    const bottom = composer?.getBoundingClientRect().top ?? viewport.bottom;
    let anchor = null;
    if (typeof document.elementsFromPoint === "function" && bottom > viewport.top) {
      const content = list.getBoundingClientRect();
      const left = Math.max(viewport.left, content.left);
      const right = Math.min(viewport.right, content.right);
      for (const element of document.elementsFromPoint(left + Math.max(0, right - left) / 2, viewport.top + 1)) {
        const row = element.closest("[data-chat-anchor-key]");
        if (row !== null && row.dataset.chatFlowKind !== "turn-process" && list.contains(row)) {
          anchor = row.dataset.chatGroupKey === void 0 ? row : row.querySelector("[data-step-process-content] > [data-chat-anchor-key]:not(:empty):not([hidden]):not([hidden] *)") ?? row;
          break;
        }
      }
    }
    if (anchor === null) {
      const rows = list.querySelectorAll(
        '[data-chat-flow-key]:not([data-chat-group-key]):not([data-chat-flow-kind="turn-process"]):not(:empty):not([hidden]):not([hidden] *)'
      );
      let low = 0;
      let high = rows.length;
      while (low < high) {
        const middle = low + high >>> 1;
        if (rows.item(middle).getBoundingClientRect().bottom > viewport.top) high = middle;
        else low = middle + 1;
      }
      const row = rows[low];
      anchor = row !== void 0 && row.getBoundingClientRect().top < bottom ? row : rows[0] ?? null;
    }
    const key = anchor?.dataset.chatAnchorKey;
    return anchor === null || key === void 0 ? null : {
      anchorKey: key,
      anchorTop: anchor.getBoundingClientRect().top - viewport.top,
      scrollTop: scroller.scrollTop
    };
  }
  /**
   * Approximate the active Turn by binary-searching outer Node/Group boxes.
   * Gaps retain the last visited Turn candidate, not necessarily the immediate predecessor.
   * A known landing bypasses measurement while its position is unchanged.
   * @param metrics - reusable scroll metrics; omitted callers request a fresh read.
   * @returns the Turn near the reading line, or null while detached or empty.
   */
  readVisibleTurn(metrics = this.metrics()) {
    const knownTurn = this.observation.landing?.turn;
    if (knownTurn != null && metrics?.top === this.observation.top) return knownTurn;
    const elements = this.elements;
    const first = this.turns[0];
    if (elements === null || metrics === null || first === void 0) return null;
    const line = elements.scroller.getBoundingClientRect().top + Math.min(96, metrics.height * 0.2);
    const rows = (elements.column.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? elements.column).children;
    let low = 0;
    let high = rows.length;
    let reading2 = first.turn;
    while (low < high) {
      const middle = low + high >>> 1;
      const row = rows[middle];
      if (row.getBoundingClientRect().top > line) high = middle;
      else {
        const value = row.getAttribute("data-chat-turn");
        const turn = value === null ? NaN : Number(value);
        if (Number.isSafeInteger(turn)) reading2 = turn;
        low = middle + 1;
      }
    }
    return reading2;
  }
  /**
   * Align a known loaded turn and return its actual clamped position.
   * A split Node anchor selects its first visible part.
   * @param turn - loaded turn to align below the scrollport's top edge.
   * @returns the actual landing, or null when its anchor is unavailable.
   */
  scrollToTurn(turn) {
    const item = this.turns.find((candidate) => candidate.turn === turn);
    if (item === void 0) return null;
    const row = this.anchor(item.anchorKey, "node");
    return row === null ? null : this.align(row, 24, turn);
  }
  /**
   * Align the nearest available fallback for an unavailable turn anchor.
   * @param turn - minimum turn number for a mounted fallback row.
   * @returns the fallback landing, or null when no eligible row exists.
   */
  scrollToTurnAtOrAfter(turn) {
    if (this.elements === null) return null;
    for (const row of this.elements.list.querySelectorAll("[data-chat-turn]:not([hidden]):not([hidden] *)")) {
      const candidate = Number(row.dataset.chatTurn);
      if (Number.isSafeInteger(candidate) && candidate >= turn) return this.align(row, 24, candidate);
    }
    return null;
  }
  /**
   * Restore a semantic anchor with a raw-position fallback.
   * @param position - semantic scroll memory; raw top is used only if its row is absent.
   * @returns the actual landing, or null while detached.
   */
  restore(position) {
    const row = this.anchor(position.anchorKey);
    if (row !== null) return this.align(row, position.anchorTop, null);
    const metrics = this.metrics();
    return metrics === null ? null : this.write(position.scrollTop, metrics, null);
  }
  /** Capture a manual paging anchor without consulting automatic-consumption blockers. */
  beginManualPaging() {
    if (this.elements === null) return;
    if (this.elements.scroller.scrollTop <= 0.5) this.beginPaging();
    else {
      this.beginPreserving();
      if (!this.preserving) this.beginPaging();
    }
  }
  /** Retain the first eligible transcript seat in DOM order; selection reads no geometry. */
  beginPaging() {
    this.stopPreserving();
    const row = this.pagingAnchor();
    if (row !== null) this.retain(row);
  }
  pagingAnchor() {
    return this.elements?.list.querySelector(
      "[data-chat-paging-anchor]:not(:empty):not([hidden]):not([hidden] *)"
    ) ?? null;
  }
  /**
   * Retain one old row and its inner/outer offsets for paging and later content growth.
   * @param position - an explicit landing to retain; omitted callers capture the current reading position.
   */
  beginPreserving(position = this.capturePosition()) {
    this.stopPreserving();
    if (position === null) return;
    const row = this.anchor(position.anchorKey);
    if (row === null) return;
    this.retain(row, position);
  }
  measurePaging(row, position, previousGroup) {
    const elements = this.elements;
    const key = row.dataset.chatAnchorKey;
    if (elements === null || key === void 0) return null;
    const top = row.getBoundingClientRect().top;
    const body = row.closest("[data-step-process-body]");
    const content = body?.querySelector("[data-step-process-content]");
    const group = body === null || content == null ? null : { body, content, top: previousGroup?.top ?? top - body.getBoundingClientRect().top };
    return {
      row,
      group,
      position: position ?? {
        anchorKey: key,
        anchorTop: top - elements.scroller.getBoundingClientRect().top,
        scrollTop: elements.scroller.scrollTop
      }
    };
  }
  retain(row, position) {
    const paging = this.measurePaging(row, position);
    if (paging === null) return null;
    this.retainPaging(paging);
    return paging;
  }
  retainPaging(paging) {
    this.stopPreserving();
    this.paging = paging;
    if (paging.group !== null) this.observer?.observe(paging.group.content);
  }
  /** Release paging ownership and its content-size observation. */
  stopPreserving() {
    const group = this.paging?.group;
    if (group != null) this.observer?.unobserve(group.content);
    this.paging = null;
  }
  /**
   * Expose retained paging ownership to navigation and resize policy.
   * @returns whether a paging row is retained for subsequent layout changes.
   */
  get preserving() {
    return this.paging !== null;
  }
  /**
   * Compensate inner scrolling first, then the outer scrollport, within their actual scroll ranges.
   * An inner write pauses its bound follow controller so the reading anchor takes priority.
   * @returns the actual landing, or null when no visible retained row remains.
   */
  preserve() {
    const paging = this.resolvePaging(this.paging);
    if (paging === null) {
      this.stopPreserving();
      return null;
    }
    if (paging !== this.paging) this.retainPaging(paging);
    return this.applyPaging(paging);
  }
  resolvePaging(paging) {
    const elements = this.elements;
    if (paging === null || elements === null) return null;
    if (!elements.list.contains(paging.row)) {
      const replacement = this.anchor(paging.position.anchorKey);
      if (replacement === null) return null;
      paging = this.measurePaging(replacement, paging.position, paging.group);
      if (paging === null) return null;
    }
    return paging.row.closest("[hidden]") !== null || paging.row.matches(":empty") ? null : paging;
  }
  /** Restore the captured screen position; native anchoring already applied to this change needs no further correction. */
  applyPaging(paging) {
    const elements = this.elements;
    if (elements === null) return null;
    const { row, group, position } = paging;
    if (group !== null && group.body.contains(row)) {
      const top2 = row.getBoundingClientRect().top - group.body.getBoundingClientRect().top;
      const metrics2 = scrollMetrics(group.body);
      const target2 = Math.max(0, Math.min(metrics2.floor, metrics2.top + top2 - group.top));
      if (metrics2.top !== target2) {
        const follow = ScrollFollow.forElement(group.body);
        if (follow === void 0) group.body.scrollTop = target2;
        else {
          follow.jump(group.body, metrics2, target2);
          follow.setFollowing(false);
        }
      }
    }
    const metrics = this.metrics();
    if (metrics === null) return null;
    const top = row.getBoundingClientRect().top - elements.scroller.getBoundingClientRect().top;
    const target = metrics.top + top - position.anchorTop;
    return this.write(target, metrics, null, { key: position.anchorKey, top });
  }
  /**
   * Align with the physical floor, including fold room that newer content has not yet filled.
   * @param follow - independent follow intent and scrolling controller.
   * @param behavior - immediate positioning, or one native animation for a reader-caused tail change.
   * @returns the actual floor landing, or null while detached. A smooth landing reports the starting
   * position; native scroll delivery moves it.
   */
  scrollToBottom(follow, behavior = "instant") {
    const metrics = this.metrics();
    if (metrics === null || this.elements === null) return null;
    this.observation = { top: metrics.top, landing: null };
    this.reclaimBelow();
    const landing = {
      metrics: follow.toBottom(this.elements.scroller, scrollMetrics(this.elements.scroller), behavior),
      position: null,
      turn: this.latestTurn
    };
    this.observation = { top: landing.metrics.top, landing };
    return landing;
  }
  align(row, offset, turn) {
    const metrics = this.metrics();
    if (metrics === null || this.elements === null) return null;
    const top = row.getBoundingClientRect().top - this.elements.scroller.getBoundingClientRect().top;
    return this.write(metrics.top + top - offset, metrics, turn, { key: row.dataset.chatAnchorKey, top });
  }
  write(target, metrics, turn, anchor) {
    if (this.elements === null) return null;
    const top = Math.max(0, Math.min(metrics.floor, target));
    if (top !== metrics.top) this.elements.scroller.scrollTop = top;
    const actual = this.elements.scroller.scrollTop;
    const landing = {
      metrics: { ...metrics, top: actual },
      turn,
      position: anchor?.key === void 0 ? null : {
        anchorKey: anchor.key,
        anchorTop: anchor.top - (actual - metrics.top),
        scrollTop: actual
      }
    };
    this.observation = { top: actual, landing };
    return landing;
  }
  /**
   * Track the history control for request-distance checks.
   * @param element - stable history control, or null when its view unmounts.
   */
  setHistoryEdge = (element) => {
    this.historyEdge = element;
  };
  pruneHistoryScrolling() {
    for (const target of this.historyScrolling) {
      if (this.elements?.scroller.contains(target) !== true) {
        this.historyScrolling.delete(target);
      }
    }
  }
  /**
   * Confirm the actual history distance immediately before an automatic request.
   * @returns whether the control is within two viewport heights.
   */
  confirmHistoryStart() {
    const scroller = this.elements?.scroller;
    if (scroller === void 0 || this.historyEdge === null || this.historyHeight <= 0) return false;
    const distance = scroller.getBoundingClientRect().top - this.historyEdge.getBoundingClientRect().bottom;
    return distance <= this.historyHeight * 2;
  }
  /**
   * Expose held input to history status copy.
   * @returns whether a touch or pointer remains down.
   */
  get historyInputHeld() {
    return this.historyTouch || this.historyPointer;
  }
  /**
   * Select consumption behavior from current input and motion state.
   * @returns the blocker or positioning path for a prepared page.
   */
  historyConsumption() {
    const elements = this.elements;
    if (elements === null) return "unavailable";
    if (this.historyTouch) return "touch";
    if (this.historyScrolling.size > 0 && (this.historyScrolling.size !== 1 || !this.historyScrolling.has(elements.scroller))) return "inner-scroll";
    if (this.motion.active() || this.reader?.follow.animating) return "motion";
    if (this.historyPointer) return "pointer";
    if (this.historyScrolling.size === 0) return elements.scroller.scrollTop <= 0.5 ? "prepend" : "preserve";
    if (this.preserving || typeof CSS === "undefined" || !CSS.supports("overflow-anchor", "auto")) return "unavailable";
    return elements.scroller.scrollTop <= 0.5 ? "prepend" : "native";
  }
  /**
   * Capture one top-edge prepend anchor without acquiring continuous scroll ownership.
   * @returns whether an old paging row was captured.
   */
  beginHistoryPrepend() {
    const row = this.pagingAnchor();
    this.historyPrepend = row === null ? null : this.measurePaging(row);
    return this.historyPrepend !== null;
  }
  /** Clear an unapplied one-shot correction when its page was not consumed. */
  cancelHistoryPrepend() {
    this.historyPrepend = null;
  }
  /**
   * Correct a committed prepend once, then release positioning ownership.
   * @returns the compensated landing for reading memory, or null when no anchor remains.
   */
  finishHistoryPrepend() {
    const pending = this.historyPrepend;
    this.historyPrepend = null;
    const paging = this.resolvePaging(pending);
    return paging === null ? null : this.applyPaging(paging);
  }
  onHistoryScroll = (event) => {
    const target = event.target;
    if (target === this.elements?.scroller || target.hasAttribute("data-step-process-body")) {
      this.historyScrolling.add(target);
    }
  };
  onHistoryPointerDown = () => {
    this.historyPointer = true;
    this.events?.history?.();
  };
  onHistoryTouch = () => {
    this.historyTouch = true;
    this.events?.history?.();
  };
  onHistoryRelease = (event) => {
    if (event.type === "pointerup" || event.type === "pointercancel") this.historyPointer = false;
    if (event.type === "touchend" || event.type === "touchcancel") {
      this.historyTouch = "touches" in event && event.touches.length > 0;
    }
    this.events?.history?.();
  };
  onScroll = (event) => {
    if (this.elements === null || event.target !== this.elements.scroller) return;
    if (this.observation.landing !== null && this.elements.scroller.scrollTop === this.observation.top) return;
    this.invalidate();
    if (this.paging !== null) {
      this.events?.resize();
      return;
    }
    const scroll = this.readScroll();
    if (scroll !== null) this.events?.scroll(scroll);
  };
  onScrollEnd = (event) => {
    if (event.target !== null) this.historyScrolling.delete(event.target);
    this.events?.history?.();
    if (event.target === this.elements?.scroller) {
      this.events?.scrollEnd(true);
      this.reclaimBelow();
    } else if (event.target.hasAttribute("data-step-process-body")) this.events?.scrollEnd(false);
  };
  onIntent = (event) => {
    if (event.type === "keydown" || event.type === "pointerdown") {
      if (event.target.closest?.("[data-composer-seat]") != null) return;
      if (event.type === "keydown" && !SCROLL_KEYS.has(event.key)) return;
    }
    this.events?.intent?.();
    if (this.paging === null) return;
    this.stopPreserving();
    this.events?.interact();
  };
};
function useChatViewport() {
  const listRef = (0, import_react9.useRef)(null);
  const columnRef = (0, import_react9.useRef)(null);
  const [viewport] = (0, import_react9.useState)(() => new ChatViewport());
  (0, import_react9.useLayoutEffect)(() => {
    if (listRef.current === null || columnRef.current === null) return;
    viewport.attach(listRef.current, columnRef.current);
    return () => {
      viewport.detach();
    };
  }, [viewport]);
  return { viewport, listRef, columnRef };
}

// source/ui-chat/client/chat/use-chat-scroll.ts
function useChatScroll(input) {
  const {
    isOpen,
    order,
    firstSeq,
    lastKey,
    lastIsUser,
    steeringId,
    submissionId,
    submissionSteers,
    running,
    deferCompletedTurns,
    loadedTurns,
    chatScroll,
    hasMore,
    loadingOlder,
    historyLoadStatus,
    loadOlder,
    consumeOlder,
    loadThrough,
    transcriptView
  } = input;
  const { viewport, listRef, columnRef } = useChatViewport();
  const [historyInputHeld, setHistoryInputHeld] = (0, import_react10.useState)(false);
  const { reading: reading2, state } = useChatReading(viewport, chatScroll, loadedTurns.at(-1)?.turn ?? null);
  (0, import_react10.useLayoutEffect)(() => {
    const { scroller } = viewport;
    scroller?.setAttribute("data-conversation-overscroll", "none");
    return () => {
      scroller?.removeAttribute("data-conversation-overscroll");
    };
  }, [viewport]);
  (0, import_react10.useLayoutEffect)(() => {
    if (!state.followingTail) return;
    const { scroller } = viewport;
    scroller?.setAttribute("data-conversation-scroll-anchor", "none");
    return () => {
      scroller?.removeAttribute("data-conversation-scroll-anchor");
    };
  }, [viewport, state.followingTail]);
  const navigationInput = (0, import_react10.useMemo)(() => ({
    firstSeq,
    loadingOlder,
    hasMore,
    historyLoadStatus,
    isOpen,
    loadOlder,
    consumeOlder,
    loadThrough
  }), [firstSeq, loadingOlder, hasMore, historyLoadStatus, isOpen, loadOlder, consumeOlder, loadThrough]);
  const { navigation, busyTurn, historyPending, historyProcessing } = useChatNavigation(viewport, reading2, navigationInput);
  const content = (0, import_react10.useRef)({
    input,
    applied: null,
    opened: false
  });
  const cancelPendingFollow = (0, import_react10.useCallback)(() => {
    viewport.motion.cancelInput();
  }, [viewport]);
  const processContent = (0, import_react10.useCallback)(() => {
    const current = content.current.input;
    if (!current.isOpen && !content.current.opened) return;
    const previous = content.current.applied;
    const steeringInput = current.steeringId !== null && current.steeringId !== previous?.steeringId && current.steeringId !== previous?.submissionId;
    const submissionInput = current.submissionId !== null && current.submissionId !== previous?.submissionId && current.submissionId !== previous?.steeringId;
    const ownInput = current.lastIsUser && current.lastKey !== previous?.lastKey || steeringInput || submissionInput;
    if (reading2.pending && !ownInput) return;
    content.current.applied = current;
    if (current.isOpen && !content.current.opened) {
      content.current.opened = true;
      navigation.reset();
      reading2.restore();
      return;
    }
    if (ownInput) {
      navigation.cancel();
      if (current.deferCompletedTurns && reading2.followInputFold(true)) return;
      const steering = steeringInput || submissionInput && current.submissionSteers;
      reading2.followTail(current.deferCompletedTurns && !steering ? "smooth" : "instant");
      return;
    }
    if (navigation.contentCommitted()) {
      navigation.reconcile();
      return;
    }
    const tipChanged = previous === null || current.isOpen !== previous.isOpen || current.firstSeq !== previous.firstSeq || current.lastKey !== previous.lastKey || current.order.length !== previous.order.length || current.running !== previous.running || current.steeringId !== previous.steeringId || current.submissionId !== previous.submissionId;
    if (tipChanged && reading2.followingTail) {
      navigation.cancel();
      if (current.deferCompletedTurns && reading2.followInputFold(false)) return;
      reading2.followTail();
    } else navigation.reconcile();
  }, [reading2, navigation]);
  (0, import_react10.useLayoutEffect)(() => {
    const disconnectViewport = viewport.connect({
      scroll: (event) => {
        if (!content.current.opened) return;
        if (!event.movedByReader && viewport.motion.foldActive()) return;
        reading2.onScroll(event);
      },
      scrollEnd: (outer) => {
        reading2.onScrollEnd(outer);
        navigation.requestHistoryCheck();
      },
      interact: () => {
        navigation.readerInteracted();
      },
      history: () => {
        setHistoryInputHeld(viewport.historyInputHeld);
        if (content.current.opened) navigation.requestHistoryCheck();
      },
      intent: () => {
        cancelPendingFollow();
        reading2.interruptFollow();
      },
      resize: () => {
        if (!content.current.opened) return;
        navigation.requestHistoryCheck();
        if (navigation.contentCommitted()) {
          navigation.reconcile();
          return;
        }
        if (!content.current.input.deferCompletedTurns || !viewport.motion.foldActive()) reading2.onResize();
        navigation.reconcile();
      }
    });
    const disconnectReading = reading2.connect((sample) => {
      navigation.readerSampled(sample);
      processContent();
      navigation.requestHistoryCheck();
    });
    return () => {
      disconnectViewport();
      disconnectReading();
      content.current.opened = false;
      content.current.applied = null;
    };
  }, [viewport, reading2, navigation, processContent, cancelPendingFollow]);
  (0, import_react10.useLayoutEffect)(() => {
    const previous = content.current.input;
    content.current.input = {
      order,
      lastKey,
      lastIsUser,
      steeringId,
      submissionId,
      submissionSteers,
      running,
      loadedTurns,
      chatScroll,
      deferCompletedTurns,
      transcriptView,
      ...navigationInput
    };
    if (!deferCompletedTurns) {
      cancelPendingFollow();
      reading2.interruptFollow();
    }
    viewport.updateTurns(loadedTurns);
    const layoutChanged = previous.order !== order || previous.isOpen !== isOpen;
    const historyConsumed = previous.historyLoadStatus === "pendingConsumption" && historyLoadStatus === "idle";
    if (!isOpen || historyLoadStatus === "error") viewport.cancelHistoryPrepend();
    else if (layoutChanged || historyConsumed) {
      const landing = viewport.finishHistoryPrepend();
      if (landing !== null) reading2.preservePosition(landing);
    }
    if (layoutChanged) viewport.invalidate();
    viewport.reclaimBelow();
    processContent();
    if (layoutChanged && content.current.opened) reading2.refreshActiveTurn();
    if (content.current.opened) navigation.requestHistoryCheck();
  }, [
    viewport,
    reading2,
    processContent,
    navigationInput,
    isOpen,
    order,
    lastKey,
    lastIsUser,
    steeringId,
    submissionId,
    submissionSteers,
    running,
    loadedTurns,
    chatScroll,
    deferCompletedTurns,
    transcriptView,
    cancelPendingFollow
  ]);
  const previousView = (0, import_react10.useRef)(transcriptView);
  (0, import_react10.useLayoutEffect)(() => {
    if (previousView.current === transcriptView) return;
    previousView.current = transcriptView;
    cancelPendingFollow();
    reading2.interruptFollow();
    return viewport.motion.onFoldIdle(() => {
      viewport.resetBelow();
      if (content.current.opened) reading2.onResize();
    });
  }, [transcriptView, viewport, reading2, cancelPendingFollow]);
  const returnToBottom = (0, import_react10.useCallback)(() => {
    cancelPendingFollow();
    navigation.cancel();
    reading2.followTail();
  }, [navigation, reading2, cancelPendingFollow]);
  return {
    listRef,
    columnRef,
    ...state,
    busyTurn,
    motion: viewport.motion,
    navigateToTurn: navigation.navigateToTurn,
    loadEarlier: navigation.loadEarlier,
    historyPending,
    historyProcessing,
    historyInputHeld,
    historyEdgeRef: viewport.setHistoryEdge,
    returnToBottom
  };
}

// source/ui-chat/client/chat/ChatView.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function openFailureMessage(error, fallback) {
  const message = error instanceof Error ? error.message : String(error);
  return message === "" ? fallback : message;
}
function observedInputs(order, nodes) {
  const observed = /* @__PURE__ */ new Set();
  let lastInputTurn;
  for (const key of order) {
    const node = nodes.get(key);
    if (node === void 0 || !isAtOrOutside(node, "input")) continue;
    if (node.location.kind === "turn" || node.location.kind === "step") lastInputTurn = node.location.turn.turn;
    const data = node.data;
    const source = typeof data === "object" && data !== null && "source" in data ? data.source : void 0;
    if (typeof source === "object" && source !== null && "kind" in source && source.kind === "user" && "rpcId" in source && typeof source.rpcId === "string") observed.add(source.rpcId);
  }
  return { rpcIds: observed, lastInputTurn };
}
var MOTION_TAIL_MS = 800;
function ChatView({
  useSession,
  useChat,
  useConversation,
  renderSlot,
  sessionId,
  openFile,
  openExternalLink,
  resolveFilePath,
  useContextMenu,
  loadOlder,
  consumeOlder,
  loadThrough,
  loadImage,
  inspectCall,
  inspectRequest,
  chatScroll,
  forkAt,
  usePresentation,
  useProjection,
  useInteractionIds,
  dispatchInteraction,
  t,
  fileDrag
}) {
  const { getTriggerProps } = useContextMenu();
  const execHost = useProjection("workingDirectoryHost") ?? void 0;
  const hostId = execHost?.id;
  const getMarkdownTriggerProps = (0, import_react11.useCallback)((target) => getTriggerProps(() => {
    const hostField = hostId === void 0 ? {} : { hostId };
    switch (target.kind) {
      case "file":
        return { kind: "file", value: {
          sessionId,
          path: resolveFilePath(target.path),
          ...hostField,
          ...target.line === void 0 ? {} : { line: target.line }
        } };
      case "url":
        return { kind: "url", value: { sessionId, url: target.url } };
      case "image":
        return { kind: "image", value: {
          sessionId,
          url: target.url,
          ...hostField,
          ...target.name === void 0 ? {} : { name: target.name },
          ...target.mediaType === void 0 ? {} : { mediaType: target.mediaType },
          ...target.path === void 0 ? {} : { path: resolveFilePath(target.path) }
        } };
    }
  }), [getTriggerProps, hostId, resolveFilePath, sessionId]);
  const order = useChat((s) => s.order);
  const groupedEntries = useConversation((snapshot2) => snapshot2.views.grouped("chat")?.entries);
  const entries = (0, import_react11.useMemo)(() => groupedEntries ?? order.map((key) => ({ kind: "node", key })), [groupedEntries, order]);
  const nodeStore = useChat((s) => s.nodes);
  const inheritedFolded = useConversation((snapshot2) => snapshot2.inheritedHistoryFolded === true);
  const hasMore = useSession((s) => s.hasMore) && !inheritedFolded;
  const deferCompletedTurns = usePresentation((policy) => policy.collapseTiming === "next-input");
  const transcriptView = usePresentation((policy) => policy.mode);
  const turnNavigationItems = useChat((s) => s.navigation.items());
  const turnOutline = useProjection("turnOutline");
  const railItems = (0, import_react11.useMemo)(
    () => mergeTurnRailItems(turnNavigationItems, inheritedFolded ? void 0 : turnOutline),
    [turnNavigationItems, turnOutline, inheritedFolded]
  );
  const inbox = useProjection("inbox");
  const cwd = useSession((s) => s.cwd);
  const projectedCwd = useProjection("workingDirectory");
  const directory = execHost?.cwd ?? resolveWorkingDirectory(projectedCwd, cwd);
  const fileImages = (0, import_react11.useMemo)(() => ({
    fileDrag,
    resolve: (path) => fileMediaUrl(document.baseURI, resolveWorkspacePath(directory, path)),
    resourceAddress: (path) => sessionFileAddress(sessionId, resolveWorkspacePath(directory, path), hostId),
    labels: {
      open: t("image.open"),
      loading: t("image.loading"),
      failed: t("image.failed"),
      dialog: t("image.dialog"),
      close: t("image.close")
    }
  }), [directory, hostId, t, fileDrag, sessionId]);
  const codeLabels = (0, import_react11.useMemo)(() => markdownLabels(t).code, [t]);
  const renderCode = (0, import_react11.useCallback)((fence) => renderSlot("conversation.chat.markdown.fence", fence, {
    entryKey: fence.lang,
    children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_client.FenceCodeBlock, { lang: fence.lang, code: fence.code, streaming: fence.streaming, labels: codeLabels, diff: false })
  }), [renderSlot, codeLabels]);
  const running = useSession((s) => s.running);
  const [motionTail, setMotionTail] = (0, import_react11.useState)(false);
  (0, import_react11.useEffect)(() => {
    if (!deferCompletedTurns) {
      setMotionTail(false);
      return;
    }
    if (running) {
      setMotionTail(true);
      return;
    }
    const timer = setTimeout(() => {
      setMotionTail(false);
    }, MOTION_TAIL_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [running, deferCompletedTurns]);
  const openState = useSession((s) => s.openState);
  const openError = useSession((s) => s.openError);
  const loadingOlder = useSession((s) => s.loadingOlder);
  const historyLoadStatus = useSession((s) => s.historyLoadStatus);
  const historyWasPartial = useSession((s) => s.historyWasPartial);
  const [fileOpenError, setFileOpenError] = (0, import_react11.useState)(null);
  const [fileOpenBusy, setFileOpenBusy] = (0, import_react11.useState)(false);
  const fileOpenRequest = (0, import_react11.useRef)(0);
  const requestOpenFile = (0, import_react11.useCallback)((path, options) => {
    const id = ++fileOpenRequest.current;
    setFileOpenBusy(true);
    void (options === void 0 ? openFile(path) : openFile(path, options)).then(
      () => {
        if (id !== fileOpenRequest.current) return;
        setFileOpenError(null);
        setFileOpenBusy(false);
      },
      (error) => {
        if (id !== fileOpenRequest.current) return;
        setFileOpenError({
          path,
          message: openFailureMessage(
            error,
            t("fileOpen.unknown")
          )
        });
        setFileOpenBusy(false);
      }
    );
  }, [openFile, t]);
  const closeFileOpenError = (0, import_react11.useCallback)(() => {
    fileOpenRequest.current += 1;
    setFileOpenError(null);
    setFileOpenBusy(false);
  }, []);
  const retryFileOpen = (0, import_react11.useCallback)(() => {
    if (fileOpenError !== null) requestOpenFile(fileOpenError.path);
  }, [fileOpenError, requestOpenFile]);
  const inboxSteering = (0, import_react11.useMemo)(
    () => inbox?.["next-step"].filter((message) => message.source.kind === "user") ?? [],
    [inbox]
  );
  const pendingSubmissions = useSession((s) => s.pendingSubmissions);
  const [visibleSubmissions, lastInputTurn] = (0, import_react11.useMemo)(() => {
    if (pendingSubmissions.length === 0) return [pendingSubmissions, void 0];
    const observed = observedInputs(order, nodeStore);
    return [pendingSubmissions.filter((submission) => submission.placement !== "queued" && !observed.rpcIds.has(submission.requestId)), observed.lastInputTurn];
  }, [pendingSubmissions, order, nodeStore]);
  const pendingInputs = (0, import_react11.useMemo)(() => {
    const local = new Map(visibleSubmissions.map((submission) => [submission.requestId, submission]));
    const localIds = new Set(pendingSubmissions.filter((submission) => submission.placement !== "queued").map((submission) => submission.requestId));
    const pending = inboxSteering.flatMap((item) => {
      const source = item.source;
      if (source.kind !== "user" || !("rpcId" in source)) return [item];
      const submission = local.get(source.rpcId);
      if (submission === void 0) return localIds.has(source.rpcId) ? [] : [item];
      local.delete(source.rpcId);
      return [submission];
    });
    return [...pending, ...local.values()];
  }, [inboxSteering, pendingSubmissions, visibleSubmissions]);
  const deferCollapse = deferCompletedTurns && !pendingInputs.some((item) => "requestId" in item && item.placement === "transcript");
  const firstKey = order[0];
  const firstSeq = firstKey === void 0 ? null : nodeStore.get(firstKey)?.anchorSeq ?? null;
  const lastKey = order.at(-1) ?? null;
  const latestSteering = pendingInputs.findLast((item) => "source" in item);
  const steeringId = latestSteering?.source.kind === "user" && "rpcId" in latestSteering.source ? latestSteering.source.rpcId : latestSteering?.id ?? null;
  const scroll = useChatScroll({
    isOpen: openState === "open",
    order,
    firstSeq,
    lastKey,
    running,
    loadingOlder,
    historyLoadStatus,
    hasMore,
    chatScroll,
    loadOlder,
    consumeOlder,
    loadThrough,
    deferCompletedTurns,
    lastIsUser: lastKey !== null && nodeStore.get(lastKey)?.kind === "user",
    steeringId,
    submissionId: visibleSubmissions.at(-1)?.requestId ?? null,
    submissionSteers: visibleSubmissions.at(-1)?.placement === "steering",
    loadedTurns: turnNavigationItems,
    transcriptView
  });
  const { listRef } = scroll;
  const focusTranscript = (0, import_react11.useCallback)(() => {
    listRef.current?.focus({ preventScroll: true });
  }, [listRef]);
  const interactionSurfaceRef = (0, import_react11.useRef)(null);
  const interactionIds = useInteractionIds((ids) => ids);
  const textInteraction = useTextInteraction(scroll.columnRef, interactionSurfaceRef, dispatchInteraction, interactionIds);
  const flowContext = (0, import_react11.useMemo)(() => ({ motion: scroll.motion }), [scroll.motion]);
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: ChatView_default.frame, children: [
    scroll.initialized && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      TurnNavigator,
      {
        items: railItems,
        activeTurn: scroll.activeTurn,
        busyTurn: scroll.busyTurn,
        onNavigate: scroll.navigateToTurn,
        onHiddenBlur: focusTranscript,
        t
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ChatAside, { renderSlot }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: ChatView_default.root, "data-chat-following-tail": scroll.followingTail ? "" : void 0, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { ref: listRef, className: ChatView_default.scroll, tabIndex: -1, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        "div",
        {
          ref: scroll.columnRef,
          className: ChatView_default.column,
          "data-chat-flow": "",
          "data-chat-motion": deferCompletedTurns && scroll.initialized && (running || motionTail || pendingInputs.length > 0) ? "" : void 0,
          children: [
            openState === "loading" && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: ChatView_default.hint, children: t("chat.loadingHistory") }),
            openState === "error" && openError !== null && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: ChatView_default.openError, children: t("chat.loadError", { message: openError.message, code: openError.code }) }),
            !inheritedFolded && (hasMore || historyWasPartial) && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: ChatView_default.older, ref: scroll.historyEdgeRef, "data-chat-history": historyLoadStatus, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "button",
              {
                type: "button",
                disabled: !hasMore,
                onClick: scroll.loadEarlier,
                children: [
                  ["more", t("chat.loadOlder")],
                  ["loading", t("chat.loadingOlder")],
                  ["processing", t("chat.processingOlder")],
                  ["error", t("chat.retryOlder")],
                  ["start", t("chat.historyStart")]
                ].map(([state, label]) => {
                  const current = !hasMore ? "start" : loadingOlder ? "loading" : historyLoadStatus === "error" ? "error" : scroll.historyInputHeld ? "more" : scroll.historyProcessing ? "processing" : "more";
                  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "span",
                    {
                      "aria-hidden": state !== current,
                      className: state === current ? void 0 : ChatView_default.historyHidden,
                      children: label
                    },
                    state
                  );
                })
              }
            ) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              import_client.MarkdownDelegateProvider,
              {
                selectionRef: textInteraction.selectionRef,
                getTriggerProps: getMarkdownTriggerProps,
                openFile: requestOpenFile,
                openExternalLink,
                fileImages,
                renderCode,
                children: renderSlot("conversation.chat.flow", {
                  entries,
                  pendingInputs,
                  lastInputTurn,
                  deferCollapse,
                  cwd,
                  openFile: requestOpenFile,
                  inspectCall,
                  inspectRequest,
                  forkAt,
                  loadImage
                }, { hookContext: flowContext })
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "div",
              {
                ref: interactionSurfaceRef,
                className: ChatView_default.textInteraction,
                "data-text-interaction-surface": "",
                "aria-hidden": textInteraction.active === null,
                children: textInteraction.active !== null && renderSlot("conversation.chat.text-interaction", {
                  trigger: textInteraction.active.trigger,
                  readText: textInteraction.readText,
                  dismiss: textInteraction.dismiss,
                  clearSelection: textInteraction.clearSelection
                }, { entryKey: textInteraction.active.id })
              }
            )
          ]
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: ChatView_default.turnSpacer, "data-chat-turn-spacer": true, "aria-hidden": "true" })
    ] }) }),
    !scroll.followingTail && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: ChatView_default.toBottomSlot, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      "button",
      {
        type: "button",
        className: ChatView_default.toBottom,
        "aria-label": t("chat.toBottom"),
        onClick: scroll.returnToBottom,
        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_client.IconChevronDownOutlineRegular, { size: 16 })
      }
    ) }),
    fileOpenError !== null && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      FileOpenErrorDialog,
      {
        message: fileOpenError.message,
        busy: fileOpenBusy,
        onClose: closeFileOpenError,
        onRetry: retryFileOpen,
        t
      }
    )
  ] });
}
function FileOpenErrorDialog({
  message,
  busy,
  onClose,
  onRetry,
  t
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
    import_client.Modal,
    {
      open: true,
      onClose,
      closeLabel: t("close"),
      title: t("fileOpen.title"),
      description: message,
      footer: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_client.Button, { variant: "outline", className: ChatView_default.modalAction, onClick: onClose, children: t("cancel") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_client.Button, { variant: "primary", className: ChatView_default.modalAction, disabled: busy, onClick: onRetry, children: t("retry") })
      ] })
    }
  );
}

// source/ui-chat/client/chat/ChatFlow.tsx
var import_react28 = require("react");

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-util-values/lib/index.js
var SIMPLE_ESCAPES = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "	"
};
var CONTENT_ESCAPE = /[\\\u0000-\u001f]/u;
function isWhitespace(c) {
  return c === " " || c === "\n" || c === "\r" || c === "	";
}
function isHex(c) {
  return c >= "0" && c <= "9" || c >= "a" && c <= "f" || c >= "A" && c <= "F";
}
var PartialArguments = class PartialArguments2 {
  /** The view of a call with no arguments available. */
  static EMPTY = PartialArguments2.fromObject({});
  /**
  * View finished argument text without scanning it until a reader asks.
  * @param text - the complete argument JSON text.
  * @returns a sealed view.
  */
  static fromText(text) {
    const view = new PartialArguments2();
    view.append(text);
    view.sealed = true;
    return view;
  }
  /**
  * View an already parsed argument payload, such as a PTC dispatch object.
  * @param value - the parsed argument value.
  * @returns a sealed view; a non-object payload has no fields.
  */
  static fromObject(value) {
    const view = new PartialArguments2();
    view.object = typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
    view.sealed = true;
    return view;
  }
  /**
  * The source: text so far or a parsed object, plus whether it can still grow.
  * These are the only enumerable fields, so two views over the same source
  * compare equal structurally however far each has been read.
  */
  chunks = [];
  object;
  sealed = false;
  #ends = [];
  #size = 0;
  #consumed = 0;
  #mode = "root";
  #escape = false;
  #keyStart = 0;
  #keyEscaped = false;
  #key = "";
  #current = null;
  #nestedEnds = [];
  #nestedInString = false;
  #invalidAt;
  #invalidValue = false;
  #entries = /* @__PURE__ */ new Map();
  #order = [];
  #reads = /* @__PURE__ */ new Map();
  /** Whether this view rejects further appends; does not scan text or register reads. */
  get isSealed() {
    return this.sealed;
  }
  /** Whether indexing or a content read found invalid JSON; unread value contents are not validated. */
  get invalid() {
    this.scan();
    return this.#mode === "invalid" || this.#invalidValue;
  }
  /**
  * Retain streamed argument text without scanning or comparing observed answers.
  * @param fragment - the text following every fragment appended before.
  */
  append(fragment) {
    if (this.sealed) throw new Error("PartialArguments: cannot append to a sealed view");
    if (fragment.length === 0) return;
    this.chunks.push(fragment);
    this.#size += fragment.length;
    this.#ends.push(this.#size);
  }
  /**
  * Reconcile a streamed prefix with authoritative complete text without joining the fragments.
  * @param text - the final argument text, which replaces missing or conflicting deltas.
  * @returns this view sealed with its caches retained when every character matches; otherwise a new sealed view.
  */
  settle(text) {
    if (this.object !== void 0 || text.length !== this.#size) return PartialArguments2.fromText(text);
    let offset = 0;
    for (const chunk of this.chunks) {
      if (!text.startsWith(chunk, offset)) return PartialArguments2.fromText(text);
      offset += chunk.length;
    }
    this.chunks = text.length === 0 ? [] : [text];
    this.#ends = text.length === 0 ? [] : [text.length];
    this.sealed = true;
    return this;
  }
  /**
  * Compare observed answers and advance their publication baseline. Unread views remain unscanned.
  * @returns whether any observed answer changed since its first read or the preceding refresh.
  */
  refresh() {
    if (this.#reads.size === 0) return false;
    this.scan();
    let changed = false;
    let completions = false;
    for (const read of this.#reads.values()) {
      if (read.completion) {
        completions = true;
        continue;
      }
      changed = this.refreshRead(read) || changed;
    }
    if (completions) {
      for (const read of this.#reads.values()) if (read.completion) changed = this.refreshRead(read) || changed;
    }
    if (this.sealed) this.#reads.clear();
    return changed;
  }
  refreshRead(read) {
    const now = read.answer();
    if (Object.is(now, read.last)) return false;
    read.last = now;
    return true;
  }
  /**
  * Check whether no further fields can arrive.
  * @returns whether the outer object closed, indexing failed, or the view is sealed; unread values are not validated.
  */
  closed() {
    return this.remember("closed", "", () => this.closedNow());
  }
  /**
  * List discovered fields in first-appearance order.
  * @returns top-level keys seen so far, in first-appearance order.
  */
  keys() {
    return this.remember("keys", "", () => this.keysNow(), (keys) => keys.length);
  }
  /**
  * Check whether a top-level field has appeared.
  * @param key - argument name.
  * @returns whether the field has appeared (a string opened or another value began).
  */
  has(key) {
    return this.remember("has", key, () => this.hasNow(key));
  }
  /**
  * Check whether a field's closing delimiter has arrived, without validating its contents.
  * @param key - argument name.
  * @returns whether its delimiter arrived and no content reader has reported an error for this value.
  */
  complete(key) {
    return this.remember("complete", key, () => this.completeNow(key));
  }
  /**
  * Read string length without materializing its text.
  * @param key - argument name.
  * @param options - change granularity for a streaming string.
  * @returns decoded UTF-16 length of the string field so far; undefined when absent or not a string.
  */
  stringLength(key, options) {
    const step = Math.max(1, Math.floor(options?.step ?? 1));
    const offset = options?.offset ?? 0;
    return this.remember(`length:${step}:${offset}`, key, () => this.lengthNow(key), (length) => length === void 0 ? void 0 : Math.ceil((length + offset) / step));
  }
  /**
  * Check a string against a decoded UTF-16 length limit without materializing it.
  * @param key - argument name.
  * @param maxLength - decoded UTF-16 limit, floored to at least zero.
  * @returns whether the string is longer than the limit; false when absent or not a string.
  */
  stringExceeds(key, maxLength) {
    const limit = Math.max(0, Math.floor(maxLength));
    return this.remember(`exceeds:${limit}`, key, () => (this.lengthNow(key, limit + 1) ?? 0) > limit);
  }
  /**
  * Read a decoded string, including a streaming prefix.
  * @param key - argument name.
  * @returns the string field's decoded text so far; undefined when absent or not a string.
  */
  text(key) {
    return this.remember("text", key, () => this.textNow(key));
  }
  /**
  * Read at most the first decoded UTF-16 units of a string.
  * @param key - argument name.
  * @param maxLength - maximum decoded UTF-16 length, floored to at least one.
  * @returns the bounded string prefix; undefined when absent or not a string.
  */
  textPrefix(key, maxLength) {
    const limit = Math.max(1, Math.floor(maxLength));
    return this.remember(`prefix:${limit}`, key, () => this.textPrefixNow(key, limit));
  }
  /**
  * Read a completed non-string argument.
  * @param key - argument name.
  * @returns the parsed non-string value once it closed; undefined while open, absent, or a string.
  */
  value(key) {
    return this.remember("value", key, () => this.valueNow(key));
  }
  /** Answer a question and, on a streaming view, remember it for change detection. */
  remember(kind, key, read, comparison) {
    this.scan();
    const result = read();
    if (!this.sealed) {
      const id = `${kind}/${key}`;
      if (!this.#reads.has(id)) this.#reads.set(id, {
        completion: kind === "complete",
        answer: comparison === void 0 ? read : () => comparison(read()),
        last: comparison === void 0 ? result : comparison(result)
      });
    }
    return result;
  }
  closedNow() {
    return this.sealed || this.#mode === "closed" || this.#mode === "invalid";
  }
  keysNow() {
    return this.object === void 0 ? this.#order : Object.keys(this.object);
  }
  hasNow(key) {
    return this.object === void 0 ? this.#entries.has(key) : Object.hasOwn(this.object, key);
  }
  completeNow(key) {
    if (this.object !== void 0) return Object.hasOwn(this.object, key);
    const entry = this.#entries.get(key);
    return entry !== void 0 && entry.end >= 0 && (entry.kind === "string" ? entry.invalidAt === void 0 : !entry.invalid);
  }
  lengthNow(key, limit = Number.POSITIVE_INFINITY) {
    if (this.object !== void 0) {
      const field2 = Object.hasOwn(this.object, key) ? this.object[key] : void 0;
      return typeof field2 === "string" ? field2.length : void 0;
    }
    const entry = this.#entries.get(key);
    if (entry?.kind !== "string") return void 0;
    if (entry.text !== void 0 && entry.text.at === entry.end) return entry.text.length;
    const read = entry.length ??= {
      at: entry.start,
      length: 0,
      text: ""
    };
    this.readString(entry, read, limit, false);
    return read.length;
  }
  textNow(key) {
    if (this.object !== void 0) {
      const field2 = Object.hasOwn(this.object, key) ? this.object[key] : void 0;
      return typeof field2 === "string" ? field2 : void 0;
    }
    const entry = this.#entries.get(key);
    if (entry?.kind !== "string") return void 0;
    if (entry.text === void 0 && entry.end >= 0 && entry.needsDecoding && entry.invalidAt === void 0) {
      let text;
      try {
        text = JSON.parse(`"${this.slice(entry.start, entry.end)}"`);
      } catch (_error) {
      }
      if (text !== void 0) entry.text = {
        at: entry.end,
        length: text.length,
        text
      };
    }
    const read = entry.text ??= {
      at: entry.start,
      length: 0,
      text: ""
    };
    this.readString(entry, read, Number.POSITIVE_INFINITY, true);
    return read.text;
  }
  textPrefixNow(key, maxLength) {
    if (this.object !== void 0) {
      const field2 = Object.hasOwn(this.object, key) ? this.object[key] : void 0;
      return typeof field2 === "string" ? field2.slice(0, maxLength) : void 0;
    }
    const entry = this.#entries.get(key);
    if (entry?.kind !== "string") return void 0;
    const prefixes = entry.prefixes ??= /* @__PURE__ */ new Map();
    let read = prefixes.get(maxLength);
    if (read === void 0) {
      read = {
        at: entry.start,
        length: 0,
        text: ""
      };
      prefixes.set(maxLength, read);
    }
    this.readString(entry, read, maxLength, true);
    return read.text;
  }
  valueNow(key) {
    if (this.object !== void 0) {
      if (!Object.hasOwn(this.object, key)) return void 0;
      const field2 = this.object[key];
      return typeof field2 === "string" ? void 0 : field2;
    }
    const entry = this.#entries.get(key);
    if (entry?.kind !== "value" || entry.end < 0 || entry.invalid) return void 0;
    if (entry.parsed === void 0) try {
      entry.parsed = JSON.parse(this.slice(entry.start, entry.end));
    } catch (_error) {
      entry.invalid = true;
      this.#invalidValue = true;
    }
    return entry.parsed;
  }
  chunkAt(at) {
    let low = 0;
    let high = this.#ends.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (this.#ends[mid] <= at) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  /** Materialize only a requested range, never the cumulative source. */
  slice(start, end) {
    if (start >= end) return "";
    const first = this.chunkAt(start);
    const last = this.chunkAt(end - 1);
    const base = first === 0 ? 0 : this.#ends[first - 1];
    if (first === last) return this.chunks[first].slice(start - base, end - base);
    const parts = [this.chunks[first].slice(start - base)];
    for (let i = first + 1; i < last; i++) parts.push(this.chunks[i]);
    parts.push(this.chunks[last].slice(0, end - this.#ends[last - 1]));
    return parts.join("");
  }
  readString(entry, read, limit, materialize) {
    const end = Math.min(entry.end < 0 ? this.#consumed : entry.end, entry.invalidAt ?? Number.POSITIVE_INFINITY, this.#invalidAt ?? Number.POSITIVE_INFINITY);
    if (!entry.needsDecoding) {
      const length = Math.min(end - read.at, limit - read.length);
      if (length <= 0) return;
      if (materialize) read.text += this.slice(read.at, read.at + length);
      read.at += length;
      read.length += length;
      return;
    }
    let chunkIndex = this.chunkAt(read.at);
    while (read.at < end && read.length < limit) {
      const base = chunkIndex === 0 ? 0 : this.#ends[chunkIndex - 1];
      const chunk = this.chunks[chunkIndex];
      const remaining = chunk.slice(read.at - base, Math.min(chunk.length, end - base));
      const boundary = remaining.search(CONTENT_ESCAPE);
      const length = Math.min(boundary < 0 ? remaining.length : boundary, limit - read.length);
      if (length > 0) {
        if (materialize) read.text += remaining.slice(0, length);
        read.at += length;
        read.length += length;
        if (read.at === base + chunk.length) chunkIndex++;
        continue;
      }
      const type = remaining.length > 1 ? remaining[1] : read.at + 1 < end ? this.chunks[chunkIndex + 1][0] : void 0;
      let decoded;
      let width = 2;
      if (remaining[0] === "\\" && type === void 0 && entry.end < 0) return;
      if (remaining[0] === "\\" && type === "u") {
        const hex = this.slice(read.at + 2, Math.min(end, read.at + 6));
        let valid = true;
        for (let i = 0; i < hex.length; i++) if (!isHex(hex[i])) valid = false;
        if (valid) {
          if (hex.length < 4 && entry.end < 0) return;
          if (hex.length === 4) decoded = String.fromCharCode(Number.parseInt(hex, 16));
        }
        width = 6;
      } else if (remaining[0] === "\\" && type !== void 0) decoded = SIMPLE_ESCAPES[type];
      if (decoded === void 0) {
        entry.invalidAt = read.at;
        this.#invalidValue = true;
        return;
      }
      if (materialize) read.text += decoded;
      read.length++;
      read.at += width;
      while (chunkIndex < this.chunks.length && read.at >= this.#ends[chunkIndex]) chunkIndex++;
    }
  }
  /** Locate new field ranges without decoding or parsing their contents. */
  scan() {
    if (this.object !== void 0 || this.#consumed === this.#size) return;
    for (let i = this.chunkAt(this.#consumed); i < this.chunks.length && this.#invalidAt === void 0; i++) {
      const pending = this.chunks[i];
      const base = i === 0 ? 0 : this.#ends[i - 1];
      for (let index = this.#consumed - base; index < pending.length && this.#mode !== "invalid"; index++) {
        if (this.#mode === "string" || this.#mode === "nested" && this.#nestedInString) {
          const end = this.stringBoundary(pending, index);
          this.#consumed += end - index;
          index = end;
          if (index === pending.length) break;
        }
        this.step(pending[index], this.#consumed);
        this.#consumed++;
      }
    }
  }
  /** Only raw quotes and their preceding backslash runs can terminate a string. */
  stringBoundary(fragment, start) {
    let at = start;
    while (true) {
      const quote = fragment.indexOf('"', at);
      const end = quote < 0 ? fragment.length : quote;
      if (this.#mode === "string") {
        const entry = this.#current;
        if (!entry.needsDecoding && CONTENT_ESCAPE.test(fragment.slice(at, end))) entry.needsDecoding = true;
      }
      let slashStart = end;
      while (slashStart > at && fragment[slashStart - 1] === "\\") slashStart--;
      const escaped = (end - slashStart) % 2 === 1 !== (slashStart === at && this.#escape);
      this.#escape = quote < 0 && escaped;
      if (quote < 0 || !escaped) return end;
      at = quote + 1;
    }
  }
  step(c, at) {
    switch (this.#mode) {
      case "root":
        if (isWhitespace(c)) return;
        if (c === "{") {
          this.#mode = "key-or-end";
          return;
        }
        this.fail();
        return;
      case "key-or-end":
        if (isWhitespace(c)) return;
        if (c === "}") {
          this.#mode = "closed";
          return;
        }
        if (c === '"') {
          this.beginKey(at);
          return;
        }
        this.fail();
        return;
      case "key-only":
        if (isWhitespace(c)) return;
        if (c === '"') {
          this.beginKey(at);
          return;
        }
        this.fail();
        return;
      case "key":
        this.stepKey(c, at);
        return;
      case "colon":
        if (isWhitespace(c)) return;
        if (c === ":") {
          this.#mode = "value";
          return;
        }
        this.fail();
        return;
      case "value":
        this.beginValue(c, at);
        return;
      case "string": {
        const entry = this.#current;
        entry.end = at;
        this.#current = null;
        this.#mode = "comma-or-end";
        return;
      }
      case "scalar":
        this.stepScalar(c, at);
        return;
      case "nested":
        this.stepNested(c, at);
        return;
      case "comma-or-end":
        if (isWhitespace(c)) return;
        if (c === ",") {
          this.#mode = "key-only";
          return;
        }
        if (c === "}") {
          this.#mode = "closed";
          return;
        }
        this.fail();
        return;
      case "closed":
        if (isWhitespace(c)) return;
        this.fail();
        return;
      /* v8 ignore next 2 -- scan() stops stepping once the view is invalid. */
      case "invalid":
        return;
      /* v8 ignore next 2 -- Every scanner mode has a handler above. */
      default:
        assertNever(this.#mode);
    }
  }
  fail() {
    this.#invalidAt = this.#consumed;
    this.#mode = "invalid";
    this.#current = null;
  }
  beginKey(at) {
    this.#mode = "key";
    this.#keyStart = at + 1;
    this.#keyEscaped = false;
    this.#escape = false;
  }
  stepKey(c, at) {
    if (c < " ") {
      this.fail();
      return;
    }
    if (this.#escape) {
      this.#escape = false;
      return;
    }
    if (c === "\\") {
      this.#escape = true;
      this.#keyEscaped = true;
      return;
    }
    if (c !== '"') return;
    const raw = this.slice(this.#keyStart, at);
    if (this.#keyEscaped) try {
      this.#key = JSON.parse(`"${raw}"`);
    } catch (_error) {
      this.fail();
      return;
    }
    else this.#key = raw;
    this.#mode = "colon";
  }
  open(entry) {
    if (!this.#entries.has(this.#key)) this.#order.push(this.#key);
    this.#entries.set(this.#key, entry);
    this.#current = entry;
  }
  beginValue(c, at) {
    if (isWhitespace(c)) return;
    if (c === '"') {
      this.open({
        kind: "string",
        start: at + 1,
        end: -1,
        needsDecoding: false,
        invalidAt: void 0,
        length: void 0,
        text: void 0,
        prefixes: void 0
      });
      this.#escape = false;
      this.#mode = "string";
      return;
    }
    if (c === "}" || c === "," || c === ":" || c === "]") {
      this.fail();
      return;
    }
    this.open({
      kind: "value",
      start: at,
      end: -1,
      parsed: void 0,
      invalid: false
    });
    if (c === "{" || c === "[") {
      this.#mode = "nested";
      this.#nestedEnds = [c === "{" ? "}" : "]"];
      this.#nestedInString = false;
      this.#escape = false;
      return;
    }
    this.#mode = "scalar";
  }
  stepScalar(c, at) {
    if (c !== "," && c !== "}" && !isWhitespace(c)) return;
    this.closeValue(at);
    this.#mode = c === "," ? "key-only" : c === "}" ? "closed" : "comma-or-end";
  }
  stepNested(c, at) {
    if (this.#nestedInString) {
      this.#nestedInString = false;
      return;
    }
    if (c === '"') {
      this.#nestedInString = true;
      return;
    }
    if (c === "{" || c === "[") {
      this.#nestedEnds.push(c === "{" ? "}" : "]");
      return;
    }
    if (c === "}" || c === "]") {
      if (this.#nestedEnds.pop() !== c) {
        this.fail();
        return;
      }
      if (this.#nestedEnds.length === 0) {
        this.closeValue(at + 1);
        this.#mode = "comma-or-end";
      }
    }
  }
  closeValue(end) {
    const entry = this.#current;
    entry.end = end;
    this.#current = null;
  }
};
function assertNever(value, context) {
  const rendered = JSON.stringify(value) ?? String(value);
  throw new Error(`unreachable variant${context ? ` in ${context}` : ""}: ${rendered}`);
}

// source/ui-chat/client/chat/ChatNodeSeat.tsx
var import_react13 = require("react");
var import_client2 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_dsh_client_store3 = require("@deepseek-ai/dsh-client-store");

// source/ui-chat/client/contract/assistant-content.ts
function hasAssistantReplyContent(blocks) {
  return blocks.some((block) => {
    if (block.kind === "reasoning" || block.kind === "tool-call") return false;
    if (block.kind === "text") return block.text.trim() !== "";
    return true;
  });
}

// source/ui-chat/client/contract/turn-process.ts
function sameTurnProcessSpec(left, right) {
  return left.turn === right.turn && left.controlAnchorSeq === right.controlAnchorSeq && left.processStartSeq === right.processStartSeq && left.answerAnchorSeq === right.answerAnchorSeq && left.answerStep === right.answerStep && left.inlineReasoning === right.inlineReasoning && left.messageCount === right.messageCount && left.toolCallCount === right.toolCallCount && left.subagentCount === right.subagentCount;
}
function isSubagentDelegationTool(name) {
  return name === "subagent" || name.startsWith("subagent_");
}
function turnProcessAlwaysOpen(node) {
  const location = node?.location;
  if (location?.kind !== "turn" && location?.kind !== "step") return false;
  const reason = location.turn.end?.data.reason.kind;
  return location.turn.status === "open" || reason === "aborted" || reason === "interrupted" || reason === "error";
}

// source/ui-chat/client/stores.ts
var import_dsh_client_store = require("@deepseek-ai/dsh-client-store");
function storedTurnProcessEntry(state, turn) {
  return state.turnProcesses.find((entry) => entry.turn === turn);
}
function turnProcessOpen(state, spec, defaultOpen) {
  const stored = storedTurnProcessEntry(state, spec.turn);
  if (stored === void 0 || stored.answerStep !== (spec.answerStep ?? 0)) return defaultOpen;
  return stored.collapsed !== true;
}
function residentEntryOpen(state, turn, step, defaultOpen) {
  const stored = state.residentEntries.find((entry) => entry.turn === turn && entry.step === step);
  return stored === void 0 ? defaultOpen : stored.open;
}
function residentOuterOpen(state, turn, reportKey, defaultOpen) {
  const stored = state.residentOuters.find((entry) => entry.turn === turn && entry.reportKey === reportKey);
  return stored === void 0 ? defaultOpen : stored.open;
}
function residentRoundOpen(state, turn, round, defaultOpen) {
  const stored = state.residentRounds.find((entry) => entry.turn === turn && entry.round === round);
  return stored === void 0 ? defaultOpen : stored.open;
}
function createChatStore() {
  return (0, import_dsh_client_store.defineStore)({
    init: () => ({ turnProcesses: [], residentEntries: [], residentOuters: [], residentRounds: [] }),
    actions: {
      setResidentEntryOpen: (draft, turn, step, open) => {
        const index = draft.residentEntries.findIndex((entry) => entry.turn === turn && entry.step === step);
        const next = { turn, step, open };
        if (index < 0) draft.residentEntries.push(next);
        else draft.residentEntries[index] = next;
      },
      setResidentOuterOpen: (draft, turn, reportKey, open) => {
        const index = draft.residentOuters.findIndex((entry) => entry.turn === turn && entry.reportKey === reportKey);
        const next = { turn, reportKey, open };
        if (index < 0) draft.residentOuters.push(next);
        else draft.residentOuters[index] = next;
      },
      setResidentRoundOpen: (draft, turn, round, open) => {
        const index = draft.residentRounds.findIndex((entry) => entry.turn === turn && entry.round === round);
        const next = { turn, round, open };
        if (index < 0) draft.residentRounds.push(next);
        else draft.residentRounds[index] = next;
      },
      setTurnProcessOpen: (draft, turn, answerStep, open) => {
        const index = draft.turnProcesses.findIndex((entry) => entry.turn === turn);
        const next = open ? { turn, answerStep } : { turn, answerStep, collapsed: true };
        if (index < 0) draft.turnProcesses.push(next);
        else draft.turnProcesses[index] = next;
      }
    }
  });
}

// source/ui-chat/client/resident/resident-turn.ts
var import_dsh_client_store2 = require("@deepseek-ai/dsh-client-store");
var import_react12 = require("react");
function eventTurn(event) {
  const data = event.data;
  if (typeof data?.turn === "number") return data.turn;
  if (typeof data?.lostTurn === "number") return data.lostTurn;
  return void 0;
}
function initialState(turn) {
  return { turn, resident: false, auto: false, forced: false, degraded: false, steps: /* @__PURE__ */ new Map(), reports: [], turnClosed: false };
}
function ensureStep(state, step) {
  let entry = state.steps.get(step);
  if (entry === void 0) {
    entry = { closed: false, hasVisibleText: false, hasReasoning: false, hasToolCalls: false, toolCalls: 0, textPreview: "", assistantSeen: false };
    state.steps.set(step, entry);
  }
  return entry;
}
function firstLine(text) {
  const line = text.split("\n").map((part) => part.trim()).find((part) => part !== "");
  return line === void 0 ? "" : line.slice(0, 160);
}
function applyMatch(state, match) {
  const event = match.event;
  const type = event.type;
  const seq = typeof event.seq === "number" ? event.seq : 0;
  const time = typeof event.time === "number" ? event.time : 0;
  const data = event.data ?? {};
  if (type === "turn/start") {
    if (state.startTime === void 0) state.startTime = time;
    return state;
  }
  if (type === "plugin:turn-resident/turn") {
    if (data.resident !== false) state.resident = true;
    if (data.auto === true) state.auto = true;
    if (data.forced === true || data.force === true || data.longTurn === true || data.longTurnForced === true || data.source === "command" && data.forced !== false && data.longTurn !== false) state.forced = true;
    return state;
  }
  if (type === "plugin:turn-resident/command") {
    if ((data.kind === "force" || data.kind === void 0) && (data.phase === void 0 || data.phase === "applied") && data.forced === true) state.forced = true;
    return state;
  }
  if (type === "plugin:turn-resident/force" || type === "plugin:turn-resident/long-turn" || type === "plugin:turn-resident/force-long-turn" || type === "plugin:turn-resident/turn-force") {
    if (data.forced !== false && data.longTurn !== false) state.forced = true;
    return state;
  }
  if (type === "plugin:turn-resident/degraded") {
    state.degraded = true;
    return state;
  }
  if (type === "plugin:turn-resident/final-report") {
    const ledger = Array.isArray(data.ledger) ? data.ledger.filter((l) => l && typeof l.step === "number") : [];
    state.reports.push({
      status: typeof data.status === "string" ? data.status : "rejected",
      attempt: typeof data.attempt === "number" ? data.attempt : state.reports.length + 1,
      reportStep: typeof data.reportStep === "number" ? data.reportStep : null,
      reportSeq: typeof data.reportSeq === "number" ? data.reportSeq : null,
      reportMessageId: typeof data.reportMessageId === "string" ? data.reportMessageId : null,
      ledger,
      missingSteps: Array.isArray(data.missingSteps) ? data.missingSteps.filter((n) => typeof n === "number") : [],
      unresolved: Array.isArray(data.unresolved) ? data.unresolved.filter((s) => typeof s === "string") : [],
      invalidated: data.invalidated === true,
      ...typeof data.reason === "string" ? { reason: data.reason } : {},
      supersedesReportSeq: typeof data.supersedesReportSeq === "number" ? data.supersedesReportSeq : null,
      time: typeof data.time === "number" ? data.time : time
    });
    return state;
  }
  if (type === "turn/end") {
    state.turnClosed = true;
    if (time > 0) state.endTime = time;
    const reason = data.reason;
    state.endKind = typeof reason === "object" && reason !== null && typeof reason.kind === "string" ? reason.kind : void 0;
    return state;
  }
  const stepNo = typeof data.step === "number" ? data.step : void 0;
  if (type === "step/start" && stepNo !== void 0) {
    const step = ensureStep(state, stepNo);
    if (step.startTime === void 0) step.startTime = time;
    return state;
  }
  if (type === "step/end" && stepNo !== void 0) {
    ensureStep(state, stepNo).closed = true;
    return state;
  }
  if (type === "assistant/live-chunk" && stepNo !== void 0) {
    const step = ensureStep(state, stepNo);
    if (step.liveFirstSeq === void 0) {
      step.liveFirstSeq = seq;
      step.liveFirstTime = time;
    }
    const chunk = data.chunk;
    if (chunk && chunk.type === "text-delta" && typeof chunk.text === "string" && chunk.text.trim() !== "") step.hasVisibleText = true;
    if (chunk && chunk.type === "reasoning-delta" && typeof chunk.text === "string" && chunk.text.trim() !== "") step.hasReasoning = true;
    if (chunk && chunk.type === "block-end" && chunk.block) {
      const block = chunk.block;
      if (block.type === "text" && typeof block.text === "string" && block.text.trim() !== "") {
        step.hasVisibleText = true;
        if (step.textPreview === "") step.textPreview = firstLine(block.text);
      }
      if (block.type === "reasoning" && typeof block.text === "string" && block.text.trim() !== "") step.hasReasoning = true;
      if (block.type !== "text" && block.type !== "reasoning" && block.type !== "tool-call") step.hasVisibleText = true;
      if (block.type === "tool-call") step.hasToolCalls = true;
    }
    return state;
  }
  if (type === "assistant/message" && stepNo !== void 0) {
    const step = ensureStep(state, stepNo);
    step.assistantSeen = true;
    if (typeof seq === "number" && seq > 0) step.assistantSeq = seq;
    step.assistantTime = time;
    if (data.message && typeof data.message.id === "string") step.messageId = data.message.id;
    step.interrupted = data.interrupted === true;
    const content = data.message && Array.isArray(data.message.content) ? data.message.content : [];
    let visible = false;
    let reasoning2 = false;
    let toolCalls = 0;
    let preview2 = "";
    for (const block of content) {
      if (!block || typeof block !== "object") continue;
      if (block.type === "text" && typeof block.text === "string" && block.text.trim() !== "") {
        visible = true;
        if (preview2 === "") preview2 = firstLine(block.text);
      } else if (block.type === "reasoning" && typeof block.text === "string" && block.text.trim() !== "") {
        reasoning2 = true;
      } else if (block.type === "tool-call" || block.type === "tool_calls") {
        toolCalls++;
      } else if (block.type !== "text" && block.type !== "reasoning") {
        visible = true;
      }
    }
    step.hasVisibleText = visible;
    step.hasReasoning = reasoning2;
    step.hasToolCalls = toolCalls > 0;
    step.toolCalls = toolCalls;
    step.textPreview = preview2;
    return state;
  }
  if (type === "tool/call" && stepNo !== void 0) {
    const step = ensureStep(state, stepNo);
    step.hasToolCalls = true;
    step.toolCalls = Math.max(step.toolCalls, 1);
    return state;
  }
  return state;
}
function fallbackState(matches) {
  let state;
  for (const match of matches) {
    const turn = eventTurn(match.event);
    if (state === void 0) {
      if (turn === void 0) continue;
      state = initialState(turn);
    }
    state = applyMatch(state, match);
  }
  return state;
}
function qualifiedReport(state) {
  const latest = state.reports.at(-1);
  if (latest === void 0 || latest.status !== "qualified" || latest.invalidated) return void 0;
  if (latest.reportStep === null || latest.reportSeq === null) return void 0;
  return state.steps.get(latest.reportStep)?.assistantSeq === latest.reportSeq ? latest : void 0;
}
function rejectedReport(state) {
  const latest = state.reports.at(-1);
  if (latest === void 0) return void 0;
  return !latest.invalidated && latest.status === "qualified" && qualifiedReport(state) === latest ? void 0 : latest;
}
function hasAnyContent(step) {
  return step.assistantSeen || step.liveFirstSeq !== void 0 || step.hasVisibleText || step.hasReasoning || step.hasToolCalls;
}
function deriveTurnData(state) {
  const report = qualifiedReport(state);
  const rejected = rejectedReport(state);
  const ledgerByStep = /* @__PURE__ */ new Map();
  for (const record3 of state.reports) {
    if (record3.status !== "qualified") continue;
    for (const entry of record3.ledger) ledgerByStep.set(entry.step, entry);
  }
  const stepNumbers = [...state.steps.keys()].sort((a, b) => a - b);
  let ordinaryFinalStep = null;
  const autoWithoutReport = state.resident && (state.auto || state.forced) && qualifiedReport(state) === void 0;
  if ((!state.resident || autoWithoutReport) && state.turnClosed && state.endKind === "completed") {
    for (const stepNo of [...stepNumbers].reverse()) {
      const step = state.steps.get(stepNo);
      if (!step.assistantSeen) continue;
      if (step.hasVisibleText && !step.hasToolCalls) ordinaryFinalStep = stepNo;
      break;
    }
  }
  const finalStep = state.resident ? report?.reportStep ?? (state.auto || state.forced ? ordinaryFinalStep : null) : ordinaryFinalStep;
  const entries = [];
  for (const stepNo of stepNumbers) {
    const step = state.steps.get(stepNo);
    if (!hasAnyContent(step)) continue;
    const ledger = ledgerByStep.get(stepNo);
    const isFinal = finalStep === stepNo;
    const settled = step.closed || state.turnClosed || isFinal && report !== void 0;
    const firstSeq = step.assistantSeq ?? step.liveFirstSeq ?? step.startTime ?? 0;
    entries.push({
      step: stepNo,
      sourceKind: ledger?.sourceKind ?? "unknown",
      ...ledger?.sourceSummary !== void 0 ? { sourceSummary: ledger.sourceSummary } : {},
      time: ledger?.time ?? step.assistantTime ?? step.liveFirstTime ?? step.startTime ?? 0,
      status: step.interrupted === true ? "interrupted" : settled ? "settled" : "running",
      settled,
      isFinalReport: isFinal,
      hasVisibleText: ledger?.hasVisibleText ?? step.hasVisibleText,
      hasReasoning: ledger?.hasReasoning ?? step.hasReasoning,
      toolCallCount: ledger?.toolCallCount ?? step.toolCalls,
      textPreview: ledger?.textPreview ?? step.textPreview,
      assistantSeq: ledger?.assistantSeq ?? step.assistantSeq ?? 0,
      ...ledger?.assistantMessageId ?? step.messageId ? { messageId: ledger?.assistantMessageId ?? step.messageId } : {},
      firstSeq,
      live: !settled
    });
  }
  const entryTimes = entries.map((entry) => entry.time).filter((time) => Number.isFinite(time) && time > 0);
  const firstEntryTime = entryTimes.length > 0 ? Math.min(...entryTimes) : 0;
  const lastEntryTime = entryTimes.length > 0 ? Math.max(...entryTimes) : 0;
  const startTime = state.startTime ?? firstEntryTime;
  const endTime = state.endTime ?? (state.turnClosed && lastEntryTime > 0 ? Math.max(lastEntryTime, startTime) : void 0);
  return {
    turn: state.turn,
    resident: state.resident,
    auto: state.auto,
    forced: state.forced,
    degraded: state.degraded,
    eligibleOrdinary: !state.resident && ordinaryFinalStep !== null,
    hasProcess: hasTurnProcess(state, entries, finalStep),
    turnClosed: state.turnClosed,
    ...state.endKind !== void 0 ? { endKind: state.endKind } : {},
    startTime,
    ...endTime === void 0 ? {} : { endTime },
    entries,
    finalStep,
    report: report === void 0 || report.reportStep === null || report.reportSeq === null ? null : {
      reportSeq: report.reportSeq,
      reportStep: report.reportStep,
      reportMessageId: report.reportMessageId,
      attempt: report.attempt,
      unresolved: report.unresolved,
      time: report.time
    },
    rejected: rejected === void 0 ? null : { attempt: rejected.attempt, missingSteps: rejected.missingSteps }
  };
}
var residentGateByStore = /* @__PURE__ */ new WeakMap();
function residentGateStore(nodeStore) {
  let store = residentGateByStore.get(nodeStore);
  if (store === void 0) {
    store = (0, import_dsh_client_store2.createSnapshotStore)(true);
    residentGateByStore.set(nodeStore, store);
  }
  return store;
}
function setResidentNodeGate(nodeStore, enabled) {
  if (nodeStore === void 0) return;
  const store = residentGateStore(nodeStore);
  if (store.getSnapshot() !== enabled) store.set(enabled);
}
function useResidentNodeGate(nodeStore) {
  const store = residentGateStore(nodeStore);
  return (0, import_react12.useSyncExternalStore)(store.subscribe, store.getSnapshot);
}
function residentSessionEnabled(data) {
  return data?.sessionEnabled !== false;
}
function residentTurnStatus(data) {
  if (data.turnClosed) {
    if (data.endKind === "completed") {
      if (data.resident && data.report === null && !data.auto && !data.forced) return "failed";
      return "completed";
    }
    const kind = data.endKind ?? "";
    if (/abort|cancel|stop|interrupt|close|remove/i.test(kind)) return "stopped";
    return "failed";
  }
  if (data.resident && data.entries.length > 0 && data.entries.every((entry) => entry.status === "settled")) return "waiting";
  return "running";
}
function residentTurnDurationMs(data, now = Date.now()) {
  if (!Number.isFinite(data.startTime) || data.startTime <= 0) return 0;
  if (data.turnClosed) {
    const end = data.endTime !== void 0 ? data.endTime : Math.max(data.startTime, ...data.entries.map((entry) => entry.time).filter(Number.isFinite), data.startTime);
    return Math.max(0, end - data.startTime);
  }
  return Math.max(0, now - data.startTime);
}
function hasTurnProcess(state, entries, finalStep) {
  if (entries.length === 0) return false;
  if (state.resident) {
    if (state.auto || state.forced) return true;
    return entries.some((entry) => !entry.isFinalReport || entry.hasReasoning || entry.toolCallCount > 0);
  }
  if (entries.length === 1 && !entries[0].hasReasoning && entries[0].toolCallCount === 0) {
    if (finalStep === entries[0].step || !state.turnClosed) return false;
  }
  return entries.some((entry) => !(entry.isFinalReport && entry.hasVisibleText && !entry.hasReasoning && entry.toolCallCount === 0));
}
function isResidentDegradedSource(source) {
  return typeof source === "object" && source !== null && source.kind === "turn-resident-degraded";
}
var residentTurnDefinition = {
  kind: "resident-turn",
  target: "chat",
  match: (event) => {
    if (event.type === "turn/start") return { id: String(event.data.turn), role: "start" };
    if (event.type === "step/start" || event.type === "step/end" || event.type === "assistant/message" || event.type === "assistant/live-chunk" || event.type === "tool/call" || event.type === "tool/result" || event.type === "turn/end" || event.type === "plugin:turn-resident/turn" || event.type === "plugin:turn-resident/command" || event.type === "plugin:turn-resident/force" || event.type === "plugin:turn-resident/long-turn" || event.type === "plugin:turn-resident/force-long-turn" || event.type === "plugin:turn-resident/turn-force" || event.type === "plugin:turn-resident/final-report" || event.type === "plugin:turn-resident/degraded") {
      const turn = eventTurn(event);
      return turn === void 0 ? null : { id: String(turn), role: "update" };
    }
    return null;
  },
  start: (_context, match) => applyMatch(initialState(match.event.data.turn), match),
  update: (context, match) => applyMatch(context.state ?? fallbackState(context.matches) ?? initialState(eventTurn(match.event) ?? 0), match),
  publication: (match) => match.event.type === "assistant/live-chunk" ? "animation-frame" : "immediate",
  buildLocationData: (context, scope) => {
    if (scope !== "turn") return null;
    const state = context.state ?? fallbackState(context.matches);
    if (state === void 0) return null;
    const value = deriveTurnData(state);
    return { kind: "turn", turn: value.turn, key: "resident-turn", value };
  },
  buildViewNode: (context) => {
    const state = context.state ?? fallbackState(context.matches);
    if (state === void 0) return null;
    const value = deriveTurnData(state);
    const first = value.entries[0];
    if (first === void 0) return null;
    const location = context.start?.location ?? context.matches[0]?.location;
    return {
      key: context.key,
      kind: "resident-process",
      id: context.id,
      target: "chat",
      anchorSeq: first.firstSeq - 0.25,
      location,
      visibility: "visible",
      groupTree: "turn",
      data: { turn: value.turn }
    };
  }
};
var residentEntryKind = "resident-entry-step";
function registerResidentTurnNodes(ctx) {
  const turnMatch = residentTurnDefinition.match;
  ctx.uiConversation.events.register({
    ...residentTurnDefinition,
    match: {
      "turn/start": turnMatch,
      "step/start": turnMatch,
      "step/end": turnMatch,
      "assistant/message": turnMatch,
      "assistant/live-chunk": turnMatch,
      "tool/call": turnMatch,
      "tool/result": turnMatch,
      "turn/end": turnMatch,
      "plugin:turn-resident/turn": turnMatch,
      "plugin:turn-resident/command": turnMatch,
      "plugin:turn-resident/force": turnMatch,
      "plugin:turn-resident/long-turn": turnMatch,
      "plugin:turn-resident/force-long-turn": turnMatch,
      "plugin:turn-resident/turn-force": turnMatch,
      "plugin:turn-resident/final-report": turnMatch,
      "plugin:turn-resident/degraded": turnMatch
    }
  });
  const stepDefinition = {
    kind: residentEntryKind,
    target: "chat",
    match: (event) => {
      if (event.type === "step/start" && typeof event.data?.turn === "number" && typeof event.data?.step === "number") {
        return { id: `${event.data.turn}:${event.data.step}`, role: "start" };
      }
      if (event.type === "assistant/message" || event.type === "assistant/live-chunk" || event.type === "tool/call" || event.type === "step/end") {
        if (typeof event.data?.turn === "number" && typeof event.data?.step === "number") {
          return { id: `${event.data.turn}:${event.data.step}`, role: "update" };
        }
      }
      return null;
    },
    start: (_context, match) => {
      const e = match.event;
      const state = initialState(e.data.turn);
      const step = ensureStep(state, e.data.step);
      if (e.type === "step/start") step.startTime = e.time;
      if (e.type === "assistant/message" || e.type === "assistant/live-chunk" || e.type === "tool/call") {
        state.steps.set(e.data.step, step);
        applyMatch(state, match);
      }
      return state;
    },
    update: (context, match) => applyMatch(context.state, match),
    publication: (match) => match.event.type === "assistant/live-chunk" ? "animation-frame" : "immediate",
    buildViewNode: (context) => {
      const start = context.start;
      if (start === void 0) return null;
      const [turnStr, stepStr] = String(context.id).split(":");
      const turn = Number(turnStr);
      const step = Number(stepStr);
      const state = context.state ?? fallbackState(context.matches);
      if (state === void 0) return null;
      const stepState = state.steps.get(step);
      if (stepState === void 0 || !hasAnyContent(stepState)) return null;
      const location = start.location;
      const anchor = (stepState.assistantSeq ?? stepState.liveFirstSeq ?? stepState.startTime ?? 0) - 0.05;
      return {
        key: context.key,
        kind: "resident-entry",
        id: context.id,
        target: "chat",
        anchorSeq: anchor,
        location,
        visibility: "visible",
        groupTree: "turn",
        data: { turn, step }
      };
    }
  };
  ctx.uiConversation.events.register({
    ...stepDefinition,
    match: {
      "assistant/message": stepDefinition.match,
      "assistant/live-chunk": stepDefinition.match,
      "tool/call": stepDefinition.match,
      "step/start": stepDefinition.match,
      "step/end": stepDefinition.match
    }
  });
}
function residentPresentationActive(data, mode) {
  if (!residentSessionEnabled(data)) return false;
  if (data === void 0) return false;
  return mode === "resident" ? data.resident : mode === "extended" ? data.resident || data.hasProcess : false;
}
function residentOuterEligible(data) {
  if (!data.turnClosed || data.endKind !== "completed") return false;
  if (data.resident) return data.auto || data.forced || data.report !== null;
  return data.eligibleOrdinary || data.forced;
}
function residentOuterFoldable(data) {
  return data.hasProcess;
}
function residentOuterKey(data, eligible) {
  if (eligible) {
    if (data.report !== null) return data.report.reportSeq;
    const finalEntry = data.entries.find((entry) => entry.isFinalReport);
    const lastEntry = data.entries.at(-1);
    return finalEntry?.assistantSeq || data.finalStep || lastEntry?.assistantSeq || data.turn;
  }
  if (data.turnClosed) return Math.max(1, data.turn);
  return -Math.max(1, data.turn);
}
var residentLiveByStore = /* @__PURE__ */ new WeakMap();
var EMPTY_LIVE_STATUS = {
  mode: "off",
  pendingHolds: [],
  turnAuto: false,
  waiting: false,
  waitReason: null,
  boundSources: [],
  awaitUser: false,
  waitDeadline: null,
  waitMode: null,
  recentWake: null,
  emptyWakeCount: 0,
  finishDetach: false,
  finishOutcome: null,
  finishReminderCount: 0,
  draining: false,
  drainRequestedAt: null,
  drainReason: null,
  gracefulStopAvailable: void 0,
  drainOutcome: null,
  stopRequested: false,
  drainSummary: null
};
function residentLiveStore(nodeStore) {
  let store = residentLiveByStore.get(nodeStore);
  if (store === void 0) {
    store = (0, import_dsh_client_store2.createSnapshotStore)(EMPTY_LIVE_STATUS);
    residentLiveByStore.set(nodeStore, store);
  }
  return store;
}
function setResidentLiveStatus(nodeStore, status) {
  if (nodeStore === void 0) return;
  const store = residentLiveStore(nodeStore);
  const prev = store.getSnapshot();
  const sameList = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);
  if (prev.mode === status.mode && prev.turnAuto === status.turnAuto && prev.waiting === status.waiting && prev.waitReason === status.waitReason && prev.awaitUser === status.awaitUser && prev.waitDeadline === status.waitDeadline && prev.waitMode === status.waitMode && prev.recentWake === status.recentWake && prev.emptyWakeCount === status.emptyWakeCount && prev.finishDetach === status.finishDetach && (prev.finishOutcome ?? null) === (status.finishOutcome ?? null) && (prev.finishReminderCount ?? 0) === (status.finishReminderCount ?? 0) && prev.draining === true === (status.draining === true) && (prev.drainRequestedAt ?? null) === (status.drainRequestedAt ?? null) && (prev.drainReason ?? null) === (status.drainReason ?? null) && (prev.gracefulStopAvailable ?? null) === (status.gracefulStopAvailable ?? null) && (prev.drainOutcome ?? null) === (status.drainOutcome ?? null) && prev.stopRequested === true === (status.stopRequested === true) && (prev.drainSummary ?? null) === (status.drainSummary ?? null) && sameList(prev.pendingHolds, status.pendingHolds) && sameList(prev.boundSources, status.boundSources)) return;
  store.set(status);
}
function useResidentLiveStatus(nodeStore) {
  const store = residentLiveStore(nodeStore);
  return (0, import_react12.useSyncExternalStore)(store.subscribe, store.getSnapshot);
}

// source/ui-chat/client/chat/internal-rounds.ts
var INJECTED_CONTEXT_KINDS = /* @__PURE__ */ new Set([
  "runtime-context",
  "system",
  "agent-instructions",
  "skill-catalog",
  "time-context",
  "dsh-mnemon",
  "session-reference",
  "plan-mode",
  "compact-checkpoint",
  "spine-checkpoint",
  "turn-resident-degraded",
  // Legacy sessions created by v0.0.8 auto-injected a compaction digest
  // (source.kind 'turn-resident/compaction'); v0.0.9 removed that injection.
  // Treat any historical record as injected context, never as a round trigger
  // or synthetic user prompt.
  "turn-resident/compaction",
  // v0.1.0: natural-language end instruction notice from the Host; it is a
  // hidden runtime instruction, never a user-visible trigger/context row.
  "turn-resident/user-end",
  // v0.1.2: one-time Host decision prompt (finish/wait) is a hidden runtime
  // notice; the model's decision and final report remain user-visible.
  "turn-resident/decision",
  "system-prompt",
  "developer",
  "context"
]);
function isTriggerSourceKind(kind) {
  if (kind === void 0 || kind === "" || kind === "unknown") return false;
  if (INJECTED_CONTEXT_KINDS.has(kind)) return false;
  return true;
}
function record(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}
function textOfContent(content) {
  if (!Array.isArray(content)) return "";
  const parts = [];
  for (const block of content) {
    if (typeof block !== "object" || block === null) continue;
    const item = block;
    if (item.type === "text" && typeof item.text === "string") parts.push(item.text);
  }
  return parts.join(" ").trim();
}
function firstLine2(text, max = 96) {
  const line = text.split("\n").map((part) => part.trim()).find((part) => part !== "") ?? "";
  return line.length > max ? `${line.slice(0, max)}\u2026` : line;
}
function triggerSummary(source, content, kind) {
  for (const key of ["watchName", "summary", "name"]) {
    if (typeof source[key] === "string" && source[key] !== "") return String(source[key]).slice(0, 96);
  }
  const trigger = record(source.trigger);
  if (typeof trigger.detail === "string" && trigger.detail !== "") return trigger.detail.slice(0, 96);
  if (kind === "user") return void 0;
  const text = firstLine2(textOfContent(content));
  return text === "" ? void 0 : text;
}
function triggerNodeOf(raw) {
  if (raw.kind !== "user" && raw.kind !== "steering" && raw.kind !== "context" && raw.kind !== "turn-trigger") {
    return void 0;
  }
  const data = raw.data;
  const source = record(data.source);
  const human = raw.kind === "user" || raw.kind === "steering";
  const kind = human ? "user" : typeof source.kind === "string" ? source.kind : "";
  if (!isTriggerSourceKind(kind)) return void 0;
  const location = raw.location;
  const turn = location.kind === "step" || location.kind === "turn" ? location.turn.turn : void 0;
  if (turn === void 0) return void 0;
  const step = location.kind === "step" ? location.step.step : void 0;
  const seq = typeof data.seq === "number" ? data.seq : raw.anchorSeq;
  const time = typeof data.time === "number" ? data.time : 0;
  const summary = triggerSummary(source, data.content, kind);
  return {
    kind,
    ...summary === void 0 ? {} : { summary },
    time,
    seq,
    ...step === void 0 ? {} : { step }
  };
}
function collectTriggerNodes(nodeStore) {
  const turns = /* @__PURE__ */ new Map();
  for (const raw of nodeStore.values()) {
    const trigger = triggerNodeOf(raw);
    if (trigger === void 0) continue;
    const location = raw.location;
    const turn = location.kind === "step" || location.kind === "turn" ? location.turn.turn : void 0;
    if (turn === void 0) continue;
    let list = turns.get(turn);
    if (list === void 0) {
      list = [];
      turns.set(turn, list);
    }
    list.push(trigger);
  }
  for (const list of turns.values()) list.sort((a, b) => a.seq - b.seq || (a.step ?? 0) - (b.step ?? 0));
  return turns;
}
function ledgerTrigger(entry) {
  if (!isTriggerSourceKind(entry.sourceKind)) return void 0;
  return {
    kind: entry.sourceKind,
    ...entry.sourceSummary === void 0 ? {} : { summary: entry.sourceSummary },
    time: entry.time,
    seq: entry.assistantSeq || entry.firstSeq,
    step: entry.step
  };
}
function deriveInternalRounds(data, triggers) {
  const entries = data.entries;
  if (entries.length === 0) return [];
  const byStep = /* @__PURE__ */ new Map();
  const unbound = [];
  for (const trigger of triggers) {
    if (trigger.step === void 0) unbound.push(trigger);
    else if (!byStep.has(trigger.step)) byStep.set(trigger.step, trigger);
  }
  let lastSeq = Number.NEGATIVE_INFINITY;
  const drafts = [];
  for (const entry of entries) {
    let trigger = byStep.get(entry.step);
    if (trigger === void 0) {
      const index = unbound.findIndex((candidate) => candidate.seq > lastSeq && candidate.seq <= entry.firstSeq);
      if (index >= 0) trigger = unbound.splice(index, 1)[0];
    }
    lastSeq = Math.max(lastSeq, entry.firstSeq);
    const current = drafts.at(-1);
    const ledger = ledgerTrigger(entry);
    const startsNew = current === void 0 || trigger !== void 0 && trigger.seq !== current.triggerSeq || trigger === void 0 && ledger !== void 0 && ledger.kind !== current.triggerKind;
    if (startsNew) {
      const chosen = trigger ?? ledger;
      drafts.push({
        triggerKind: chosen?.kind ?? "unknown",
        ...chosen?.summary === void 0 ? {} : { triggerSummary: chosen.summary },
        triggerTime: chosen?.time ?? entry.time,
        triggerSeq: chosen?.seq ?? (entry.assistantSeq || entry.firstSeq),
        firstStep: entry.step,
        lastStep: entry.step,
        steps: [entry.step],
        entries: [entry]
      });
    } else {
      current.lastStep = entry.step;
      current.steps.push(entry.step);
      current.entries.push(entry);
    }
  }
  return drafts.map((draft, index) => {
    const last = index === drafts.length - 1;
    const liveEntries = draft.entries.filter((entry) => entry.status === "running" || entry.live);
    const interrupted = draft.entries.some((entry) => entry.status === "interrupted");
    const allSettled = liveEntries.length === 0;
    const ended = !last || data.turnClosed || data.resident && allSettled;
    const textEntries = draft.entries.filter((entry) => entry.textPreview !== "");
    const lastTextEntry = [...textEntries].reverse().find((entry) => !entry.isFinalReport) ?? textEntries.at(-1);
    const phase = interrupted ? "interrupted" : !ended ? "running" : data.resident && last && !data.turnClosed ? "waiting" : "completed";
    return {
      id: `${data.turn}:${index + 1}`,
      turn: data.turn,
      index: index + 1,
      triggerKind: draft.triggerKind,
      ...draft.triggerSummary === void 0 ? {} : { triggerSummary: draft.triggerSummary },
      triggerTime: draft.triggerTime,
      triggerSeq: draft.triggerSeq,
      ...lastTextEntry === void 0 ? {} : { lastText: lastTextEntry.textPreview },
      firstStep: draft.firstStep,
      lastStep: draft.lastStep,
      steps: draft.steps,
      entryCount: draft.entries.length,
      thoughtCount: draft.entries.filter((entry) => entry.hasReasoning).length,
      outputCount: draft.entries.filter((entry) => entry.hasVisibleText).length,
      toolCallCount: draft.entries.reduce((sum, entry) => sum + entry.toolCallCount, 0),
      recordCount: draft.entries.length,
      phase,
      live: !allSettled,
      ended
    };
  });
}
function flowEntryAnchorKey(entry) {
  if (entry.kind !== "group") return entry.key;
  try {
    const parsed = JSON.parse(entry.key);
    if (Array.isArray(parsed) && parsed[0] === "process" && typeof parsed[1] === "string") return parsed[1];
  } catch {
  }
  return void 0;
}
function flowEntryStep(nodeStore, entry) {
  const key = flowEntryAnchorKey(entry);
  if (key === void 0) return void 0;
  const node = nodeStore.get(key);
  if (node === void 0) return void 0;
  const location = node.location;
  if (location.kind === "step") return location.step.step;
  if (node.kind === "assistant-step") return node.data.step;
  return void 0;
}
function aggregateRoundStats(rounds) {
  return {
    rounds: rounds.length,
    thinking: rounds.reduce((sum, round) => sum + round.thoughtCount, 0),
    output: rounds.reduce((sum, round) => sum + round.outputCount, 0),
    tool: rounds.reduce((sum, round) => sum + round.toolCallCount, 0),
    record: rounds.reduce((sum, round) => sum + round.recordCount, 0)
  };
}

// source/ui-chat/client/chat/step-process.ts
function stepRunsGrouped(grouping, turnOpen, deferCollapse) {
  return grouping === "collapsed" || grouping === "history" && !turnOpen && !deferCollapse;
}
function processTitle(summary, t) {
  const labels = summary.counts.slice(0, 3).map(({ kind }) => t(`message.stepProcess.done.${kind}`));
  const first = labels[0];
  if (first === void 0) return t("message.stepProcess.done.thinking");
  const continuation = (label) => label.charAt(0).toLowerCase() + label.slice(1);
  const second = labels[1];
  if (second === void 0) return first;
  if (labels.length === 2) {
    const prefix = t("message.stepProcess.sharedPrefix");
    const shared = prefix !== "" && first.startsWith(prefix) && second.startsWith(prefix);
    return t("message.stepProcess.joinTwo", { first, second: continuation(shared ? second.slice(prefix.length) : second) });
  }
  const title = [first, ...labels.slice(1).map(continuation)].join(t("message.stepProcess.comma"));
  return summary.counts.length > 3 ? t("message.stepProcess.more", { title }) : title;
}
function thinkingTitle(summary, t) {
  const first = summary.counts[0];
  if (first === void 0 || first.kind === "context") return t("message.stepProcess.thinking");
  return t("message.stepProcess.thinkingNext", { title: processTitle(summary, t) });
}

var Resident_default = { "member": "uic_0edb307f_member", "entry": "uic_0edb307f_entry", "process": "uic_0edb307f_process", "chevron": "uic_0edb307f_chevron", "processRow": "uic_0edb307f_processRow", "source": "uic_0edb307f_source", "summary": "uic_0edb307f_summary", "preview": "uic_0edb307f_preview", "time": "uic_0edb307f_time", "status": "uic_0edb307f_status", "processLabel": "uic_0edb307f_processLabel", "count": "uic_0edb307f_count", "roundStatus": "uic_0edb307f_roundStatus", "waitDetail": "uic_0edb307f_waitDetail", "waitGlyph": "uic_0edb307f_waitGlyph", "waitText": "uic_0edb307f_waitText", "degraded": "uic_0edb307f_degraded", "degradedTitle": "uic_0edb307f_degradedTitle", "degradedBody": "uic_0edb307f_degradedBody", "degradedText": "uic_0edb307f_degradedText", "roundMember": "uic_0edb307f_roundMember", "roundNested": "uic_0edb307f_roundNested", "roundHeader": "uic_0edb307f_roundHeader", "roundToggle": "uic_0edb307f_roundToggle", "roundStatic": "uic_0edb307f_roundStatic", "roundLeading": "uic_0edb307f_roundLeading", "roundActivityIcon": "uic_0edb307f_roundActivityIcon", "roundChevron": "uic_0edb307f_roundChevron", "roundTitle": "uic_0edb307f_roundTitle", "roundEventsIndicators": "uic_0edb307f_roundEventsIndicators", "roundEventIndicator": "uic_0edb307f_roundEventIndicator", "roundSource": "uic_0edb307f_roundSource", "triggerIcon": "uic_0edb307f_triggerIcon", "roundTriggerText": "uic_0edb307f_roundTriggerText", "roundTime": "uic_0edb307f_roundTime", "roundDuration": "uic_0edb307f_roundDuration", "statsRowClip": "uic_0edb307f_statsRowClip", "statsRow": "uic_0edb307f_statsRow", "statsTitle": "uic_0edb307f_statsTitle", "statItem": "uic_0edb307f_statItem", "roundBlock": "uic_0edb307f_roundBlock", "roundEventsFrame": "uic_0edb307f_roundEventsFrame", "roundScrollBody": "uic_0edb307f_roundScrollBody", "roundScrollContent": "uic_0edb307f_roundScrollContent", "rollValue": "uic_0edb307f_rollValue" };

// source/ui-chat/client/chat/ChatNodeSeat.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function turnDataOf(node) {
  const location = node?.location;
  return location?.kind === "turn" || location?.kind === "step" ? location.turn.data : void 0;
}
function routedKindIsReply(node, groupPart) {
  return node?.kind === "assistant-step" && groupPart !== "reasoning";
}
function turnOf2(node) {
  const location = node?.location;
  return location?.kind === "turn" || location?.kind === "step" ? location.turn.turn : void 0;
}
var ChatNodeSeat = (0, import_react13.memo)(function ChatNodeSeat2({
  nodeKey,
  groupPart,
  nodeStore,
  useChatNode,
  useChatNodeProcess,
  usePresentation,
  internalRound,
  insideGroup,
  cwd,
  openFile,
  inspectCall,
  inspectRequest,
  forkAt,
  loadImage,
  useStore,
  actions,
  renderSlot,
  t,
  useChatNodeBottom,
  deferCollapse,
  useGroupAction
}) {
  const sessionEnabled = useResidentNodeGate(nodeStore);
  const liveStatus = useResidentLiveStatus(nodeStore);
  const bottom = useChatNodeBottom(nodeKey);
  const node = useChatNode(nodeKey);
  const routedNode = node;
  const turn = turnOf2(routedNode);
  const processPresentation = useChatNodeProcess(nodeKey);
  const processSpec2 = processPresentation?.spec;
  const residentMode = usePresentation((policy) => policy.residentProcess);
  const residentData = processPresentation?.resident;
  const residentActive = turn !== void 0 && (sessionEnabled || residentData?.forced === true) && residentPresentationActive(residentData, residentMode);
  const residentQualified = residentData?.report !== null && residentData?.report !== void 0;
  const outerEligible = residentActive && residentData !== void 0 && residentOuterEligible(residentData);
  const outerFoldable = residentActive && residentData !== void 0 && residentOuterFoldable(residentData);
  const outerKey = residentData !== void 0 ? residentOuterKey(residentData, outerEligible) : 0;
  const outerDefaultOpen = !outerEligible;
  const outerStoredOpen = useStore((state) => residentActive && turn !== void 0 && outerKey !== 0 ? residentOuterOpen(state, turn, outerKey, outerDefaultOpen) : outerDefaultOpen);
  const outerOpen = outerKey === 0 ? true : outerStoredOpen;
  const outerCollapsed = residentActive && outerFoldable && !outerOpen;
  const roundMode = residentActive && internalRound !== void 0;
  const roundIndex = internalRound?.index;
  const roundOpen = useStore((state) => residentActive && turn !== void 0 && roundIndex !== void 0 ? residentRoundOpen(state, turn, roundIndex, true) : true);
  const roundCollapsed = roundMode && roundOpen === false;
  const routedLocation = routedNode?.location;
  const candidateStep = routedNode?.kind === "resident-entry" ? routedNode.data.step : routedNode?.kind === "resident-process" ? void 0 : routedLocation?.kind === "step" ? routedLocation.step.step : void 0;
  const residentEntry = residentActive && residentData !== void 0 && residentData.resident === true && candidateStep !== void 0 ? residentData.entries.find((entry) => entry.step === candidateStep && !entry.isFinalReport) : void 0;
  const entryDefaultOpen = residentEntry === void 0 ? true : !residentEntry.settled;
  const entryStoredOpen = useStore((state) => residentActive && turn !== void 0 && residentEntry !== void 0 ? residentEntryOpen(state, turn, residentEntry.step, entryDefaultOpen) : true);
  const entryOpen = residentEntry === void 0 ? true : entryStoredOpen;
  const entryCollapsed2 = roundMode ? false : residentActive && residentEntry !== void 0 && residentEntry.settled && !entryOpen;
  const storedOpen = useStore((state) => processSpec2 !== void 0 && turnProcessOpen(state, processSpec2, bottom === true && deferCollapse));
  const liveProcess = !residentActive && processPresentation !== void 0 && !processPresentation.turnClosed;
  const interleavedInput = !residentActive && processPresentation?.hasInterleavedInput === true;
  const alwaysOpen = !residentActive && (liveProcess || interleavedInput || turnProcessAlwaysOpen(routedNode));
  const processOpen = alwaysOpen || storedOpen;
  const setResidentOuter = (0, import_react13.useCallback)((open) => {
    if (turn !== void 0 && outerKey !== 0) actions.setResidentOuterOpen(turn, outerKey, open);
  }, [actions, turn, outerKey]);
  const setResidentEntry = (0, import_react13.useCallback)((step, open) => {
    if (turn !== void 0) actions.setResidentEntryOpen(turn, step, open);
  }, [actions, turn]);
  const setOpen = (0, import_react13.useCallback)((open) => {
    if (processSpec2 !== void 0 && !alwaysOpen) {
      actions.setTurnProcessOpen(processSpec2.turn, processSpec2.answerStep ?? 0, open);
    }
  }, [actions, processSpec2, alwaysOpen]);
  const foldCompleted = usePresentation((policy) => policy.foldCompletedTurns);
  const keepReplies = usePresentation((policy) => policy.foldedReplies === "all");
  const processWindowReady = processSpec2 !== void 0 && processPresentation !== void 0 && foldCompleted && processPresentation.turn === processSpec2.turn && (processPresentation.turnStarted || processPresentation.turnClosed);
  const replyRow = keepReplies && routedNode?.kind === "assistant-step" && groupPart !== "reasoning" && hasAssistantReplyContent(routedNode.data.blocks);
  const processMember = !residentActive && routedNode !== void 0 && processWindowReady && !replyRow && !isAtOrOutside(routedNode, "turn") && routedNode.anchorSeq >= processSpec2.processStartSeq && (liveProcess || processSpec2.answerAnchorSeq === null || routedNode.anchorSeq < processSpec2.answerAnchorSeq || groupPart === "reasoning" && routedNode.kind === "assistant-step" && routedNode.data.step === processSpec2.answerStep);
  const processAnswer = !residentActive && routedNode !== void 0 && processWindowReady && !liveProcess && groupPart !== "reasoning" && routedNode.kind === "assistant-step" && routedNode.data.step === processSpec2.answerStep;
  const ownsDisclosure = routedNode?.kind === "turn-process" || processAnswer || replyRow;
  const foldable = !residentActive && processWindowReady && (liveProcess || processMember || ownsDisclosure);
  const turnProcess = (0, import_react13.useMemo)(() => processSpec2 === void 0 ? void 0 : {
    spec: processSpec2,
    foldable,
    hasContent: !interleavedInput && (processSpec2.inlineReasoning || (keepReplies ? processPresentation?.hasNonReplyProcess === true : processPresentation?.hasExternalProcess === true)),
    open: processOpen,
    setOpen
  }, [
    foldable,
    interleavedInput,
    keepReplies,
    processOpen,
    processSpec2,
    processPresentation?.hasExternalProcess,
    processPresentation?.hasNonReplyProcess,
    setOpen
  ]);
  const controllerInactive = residentActive ? routedNode?.kind === "turn-process" : routedNode?.kind === "turn-process" && foldCompleted && !foldable;
  const processHidden = controllerInactive || foldable && processMember && !processOpen;
  const residentKind = routedNode?.kind;
  const humanVisible = residentKind === "user" || residentKind === "steering";
  const errorVisible = residentKind === "turn-error" || residentKind === "turn-max-tokens" || residentKind === "turn-tail";
  const degradedVisible = isResidentDegradedSource(routedNode?.data?.source);
  const finalStep = residentData?.finalStep ?? null;
  const inFinalStep = residentActive && candidateStep !== void 0 && finalStep === candidateStep;
  const finalReplyVisible = inFinalStep && routedKindIsReply(routedNode, groupPart);
  const visibleOutputRow = routedNode?.kind === "assistant-step" && groupPart !== "reasoning" && hasAssistantReplyContent(routedNode.data.blocks);
  let residentHidden = false;
  if (residentActive) {
    if (residentKind === "resident-process") {
      residentHidden = residentData === void 0 || residentData.hasProcess !== true;
    } else if (residentKind === "resident-entry") {
      residentHidden = true;
    } else if (humanVisible || errorVisible || degradedVisible) {
      residentHidden = false;
    } else if (finalReplyVisible) {
      residentHidden = false;
    } else if (inFinalStep) {
      residentHidden = outerCollapsed || roundCollapsed && !finalReplyVisible;
    } else if (visibleOutputRow) {
      residentHidden = outerCollapsed;
    } else if (residentKind === "turn-process") {
      residentHidden = true;
    } else {
      residentHidden = outerCollapsed || roundCollapsed;
    }
  } else if (residentKind === "resident-process" || residentKind === "resident-entry") {
    residentHidden = true;
  }
  if (residentActive && (roundMode || insideGroup === true)) residentHidden = false;
  const revealResident = (0, import_react13.useCallback)(() => {
    if (outerCollapsed) setResidentOuter(true);
    if (roundCollapsed && turn !== void 0 && roundIndex !== void 0) {
      actions.setResidentRoundOpen(turn, roundIndex, true);
    }
    if (!roundMode && residentEntry !== void 0 && residentEntry.settled && entryCollapsed2) {
      setResidentEntry(residentEntry.step, true);
    }
    if (!residentActive && processMember) setOpen(true);
  }, [outerCollapsed, setResidentOuter, roundCollapsed, turn, roundIndex, actions, setOpen, roundMode, residentEntry, setResidentEntry, entryCollapsed2, residentActive, processMember]);
  const revealProcess = revealResident;
  const truncatedLabel = (0, import_react13.useCallback)((total) => t("json.truncated", { total }), [t]);
  const residentHiddenFinal = processHidden || residentHidden;
  const wrapperRef = useGroupAction(residentHiddenFinal, revealProcess);
  const [disclosureReset] = (0, import_react13.useState)(() => (0, import_dsh_client_store3.createSnapshotStore)(0));
  const turnData = turnDataOf(routedNode);
  const hookContext = (0, import_react13.useMemo)(
    () => ({ turnData, disclosureReset, useGroupAction, usePresentation }),
    [turnData, disclosureReset, useGroupAction, usePresentation]
  );
  (0, import_react13.useEffect)(() => {
    if (processMember && processHidden && wrapperRef.current !== null && hiddenOrCollapsing(wrapperRef.current)) {
      disclosureReset.set(disclosureReset.getSnapshot() + 1);
    }
  }, [processMember, processHidden, wrapperRef, disclosureReset]);
  const turnStatus = routedNode?.location.kind === "turn" || routedNode?.location.kind === "step" ? routedNode.location.turn.status : void 0;
  const stepRunsGroupedHere = usePresentation((policy) => stepRunsGrouped(policy.stepGrouping, turnStatus === "open", bottom === true && deferCollapse));
  const stepSource = (0, import_react13.useMemo)(() => {
    if (!residentActive || candidateStep === void 0 || routedLocation?.kind !== "step") return void 0;
    const targetTurn = routedLocation.turn.turn;
    const candidates = [];
    for (const candidate of nodeStore.values()) {
      const loc = candidate.location;
      if (loc.kind !== "step" || loc.turn.turn !== targetTurn || loc.step.step !== candidateStep) continue;
      if (candidate.kind !== "user" && candidate.kind !== "steering" && candidate.kind !== "context" && candidate.kind !== "turn-trigger") continue;
      const data = candidate.data;
      const source = data?.source;
      const kind = typeof source?.kind === "string" ? source.kind : void 0;
      if (kind === void 0 || kind === "runtime-context" || kind === "system" || kind === "unknown") continue;
      let summary;
      for (const key of ["watchName", "summary", "name"]) {
        const value = source?.[key];
        if (typeof value === "string" && value !== "") {
          summary = value.slice(0, 80);
          break;
        }
      }
      if (summary === void 0 && typeof source?.trigger?.detail === "string" && source.trigger.detail !== "") {
        summary = source.trigger.detail.slice(0, 80);
      }
      candidates.push({ seq: typeof data?.seq === "number" ? data.seq : candidate.anchorSeq, kind, ...summary !== void 0 ? { summary } : {}, time: typeof data?.time === "number" ? data.time : 0 });
    }
    candidates.sort((a, b) => a.seq - b.seq);
    const chosen = candidates[0];
    return chosen === void 0 ? void 0 : { kind: chosen.kind, ...chosen.summary !== void 0 ? { summary: chosen.summary } : {}, time: chosen.time };
  }, [residentActive, candidateStep, routedLocation, nodeStore]);
  const displayEntries = (0, import_react13.useMemo)(() => {
    if (residentData === void 0) return [];
    if (stepSource === void 0 || candidateStep === void 0) return residentData.entries;
    return residentData.entries.map((entry) => entry.step === candidateStep && entry.sourceKind === "unknown" ? {
      ...entry,
      sourceKind: stepSource.kind,
      ...stepSource.summary !== void 0 ? { sourceSummary: stepSource.summary } : {}
    } : entry);
  }, [residentData, stepSource, candidateStep]);
  const turnStats = (0, import_react13.useMemo)(() => {
    if (!residentActive || residentData === void 0 || routedNode?.kind !== "resident-process") return void 0;
    const triggers = collectTriggerNodes(nodeStore).get(residentData.turn) ?? [];
    return aggregateRoundStats(deriveInternalRounds(residentData, triggers));
  }, [residentActive, residentData, routedNode?.kind, nodeStore]);
  const roundCount = turnStats?.rounds;
  const owner = (0, import_react13.useMemo)(() => node === void 0 ? null : {
    ...groupPart === void 0 ? {} : { groupPart },
    useGroupAction,
    cwd,
    openFile,
    inspectCall,
    inspectRequest,
    forkAt,
    loadImage,
    turnProcess,
    stepRunsGrouped: stepRunsGroupedHere,
    ...residentActive && residentData !== void 0 ? {
      resident: {
        active: true,
        mode: residentMode,
        turn: residentData.turn,
        qualified: residentQualified,
        outerEligible,
        reportKey: outerKey,
        outerOpen,
        outerFoldable,
        outerCollapsed,
        pendingHolds: liveStatus.pendingHolds,
        boundHolds: liveStatus.boundSources,
        waiting: liveStatus.waiting,
        waitReason: liveStatus.waitReason,
        awaitUser: liveStatus.awaitUser,
        waitDeadline: liveStatus.waitDeadline,
        waitMode: liveStatus.waitMode,
        recentWake: liveStatus.recentWake,
        emptyWakeCount: liveStatus.emptyWakeCount,
        finishDetach: liveStatus.finishDetach,
        finishOutcome: liveStatus.finishOutcome ?? null,
        finishReminderCount: liveStatus.finishReminderCount ?? 0,
        draining: liveStatus.draining === true,
        drainRequestedAt: liveStatus.drainRequestedAt ?? null,
        drainReason: liveStatus.drainReason ?? null,
        gracefulStopAvailable: liveStatus.gracefulStopAvailable,
        drainOutcome: liveStatus.drainOutcome ?? null,
        stopRequested: liveStatus.stopRequested === true,
        drainSummary: liveStatus.drainSummary ?? null,
        entries: displayEntries,
        ...roundCount === void 0 ? {} : { roundCount },
        ...turnStats === void 0 ? {} : { stats: turnStats },
        finalStep,
        turnData: residentData,
        entryOpen: (_step) => entryOpen,
        setOuterOpen: setResidentOuter,
        setEntryOpen: setResidentEntry,
        useGroupAction
      }
    } : {}
  }, [
    node,
    groupPart,
    cwd,
    openFile,
    inspectCall,
    inspectRequest,
    forkAt,
    loadImage,
    turnProcess,
    stepRunsGroupedHere,
    residentActive,
    residentData,
    residentMode,
    residentQualified,
    outerEligible,
    outerFoldable,
    outerKey,
    displayEntries,
    roundCount,
    turnStats,
    outerOpen,
    outerCollapsed,
    finalStep,
    setResidentOuter,
    setResidentEntry,
    entryOpen,
    useGroupAction,
    liveStatus
  ]);
  if (routedNode === void 0 || owner === null) return null;
  if (routedNode.kind === "resident-entry") return null;
  const routedOwner = { ...owner, node: routedNode };
  const empty = routedNode.kind === "turn-process" && turnStatus !== "closed";
  const earlierInput = (routedNode.kind === "user" || routedNode.kind === "steering") && bottom !== true;
  const flowKey = groupPart === void 0 || groupPart === "response" ? routedNode.key : JSON.stringify([routedNode.key, groupPart]);
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
    "div",
    {
      ref: wrapperRef,
      className: roundMode && !humanVisible && !finalReplyVisible && !errorVisible && !degradedVisible && routedNode.kind !== "resident-process" ? `${ChatView_default.flowItem} ${Resident_default.roundMember}` : residentActive && residentEntry !== void 0 && !degradedVisible ? `${ChatView_default.flowItem} ${Resident_default.member}` : ChatView_default.flowItem,
      "data-chat-anchor-key": flowKey,
      "data-chat-flow-key": flowKey,
      "data-chat-paging-anchor": routedNode.kind !== "turn-process" || void 0,
      "data-chat-node-key": routedNode.key,
      "data-chat-group-part": groupPart,
      "data-chat-flow-kind": routedNode.kind,
      "data-chat-empty": empty || void 0,
      "data-chat-steering-batch": routedNode.kind === "steering" && routedNode.data.batchStart === true ? "start" : void 0,
      "data-actions-reveal": earlierInput ? "hover" : void 0,
      "data-chat-turn": turn,
      "data-turn-process-member": processMember || void 0,
      "data-turn-process-hidden": processHidden || void 0,
      "data-resident-active": residentActive || void 0,
      "data-resident-forced": residentActive && residentData?.forced === true ? "true" : void 0,
      "data-resident-hidden": residentHiddenFinal || void 0,
      "data-resident-member": residentActive && residentEntry !== void 0 ? `${residentData.turn}:${residentEntry.step}` : void 0,
      "data-resident-final-step": inFinalStep || void 0,
      "data-internal-round": roundMode ? internalRound?.id : void 0,
      "data-internal-round-turn": roundMode ? internalRound?.turn : void 0,
      "data-internal-round-index": roundMode ? internalRound?.index : void 0,
      "data-internal-round-open": roundMode ? roundOpen ? "true" : "false" : void 0,
      children: renderSlot("conversation.chat.node", routedOwner, {
        entryKey: routedNode.kind,
        hookContext,
        fallback: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          import_client2.JsonBlock,
          {
            label: t("message.unknownSurface", { type: routedNode.kind }),
            payload: routedNode.data,
            truncatedLabel
          }
        )
      })
    }
  );
});

// source/ui-chat/client/chat/ChatGroupSeat.tsx
var import_react16 = require("react");
var import_client3 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/render-entry.ts
function chatRenderKey(entry) {
  switch (entry.kind) {
    case "node":
      return JSON.stringify(["node", entry.key, entry.groupPart ?? null]);
    case "group":
      return JSON.stringify(["group", entry.key]);
    default:
      return assertNever(entry);
  }
}

// source/ui-chat/client/chat/use-disclosure.ts
var import_react14 = require("react");
function useDisclosure(version = 0) {
  const [expandedVersion, setExpandedVersion] = (0, import_react14.useState)(null);
  const expanded = expandedVersion === version;
  const setExpanded = (0, import_react14.useCallback)((open) => {
    setExpandedVersion(open ? version : null);
  }, [version]);
  const toggle = (0, import_react14.useCallback)(() => {
    setExpandedVersion((previous) => previous === version ? null : version);
  }, [version]);
  return { expanded, setExpanded, toggle };
}
function bindDisclosure(reset) {
  const subscribe = (listener) => reset.subscribe(listener);
  const getSnapshot = () => reset.getSnapshot();
  return function useBoundDisclosure() {
    const version = (0, import_react14.useSyncExternalStore)(subscribe, getSnapshot);
    return useDisclosure(version);
  };
}

// source/ui-chat/client/chat/use-process-scroll.ts
var import_react15 = require("react");
var AT_REST = { canScrollUp: false, canScrollDown: false };
var SCROLL_KEYS2 = /* @__PURE__ */ new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
function useProcessScroll(bodyRef, contentRef, open, grouped) {
  const follow = useScrollFollow(false, 1);
  const initialPosition = (0, import_react15.useRef)(null);
  const [edges, setEdges] = (0, import_react15.useState)(AT_REST);
  const initialize = (0, import_react15.useCallback)((position) => {
    initialPosition.current = position;
  }, []);
  const sync = (0, import_react15.useCallback)((cause) => {
    const body = bodyRef.current;
    let next = AT_REST;
    if (body !== null && body.closest("[hidden], [data-group-expanded-mode]") === null) {
      let metrics = scrollMetrics(body);
      const initial = cause === "resize" ? initialPosition.current : null;
      if (initial !== null) {
        metrics = follow.jump(body, metrics, initial === "bottom" ? metrics.floor : 0);
        if (initial === "top") follow.setFollowing(false);
        initialPosition.current = null;
      } else {
        const wasAnimating = follow.animating;
        if (cause === "scrollend") follow.settle(metrics);
        else follow.sample(metrics);
        if (follow.active && (cause === "resize" || cause === "scrollend" && wasAnimating)) {
          metrics = follow.toBottom(body, metrics, "smooth");
        }
      }
      next = { canScrollUp: metrics.top > 1, canScrollDown: metrics.top < metrics.floor - 1 };
    } else follow.reset();
    setEdges((previous) => previous.canScrollUp === next.canScrollUp && previous.canScrollDown === next.canScrollDown ? previous : next);
  }, [bodyRef, follow]);
  const interrupt = (0, import_react15.useCallback)(() => {
    const body = bodyRef.current;
    if (body !== null && follow.animating) follow.interrupt(body, scrollMetrics(body));
  }, [bodyRef, follow]);
  const events = (0, import_react15.useMemo)(() => ({
    onScroll: () => {
      sync("scroll");
    },
    onWheel: interrupt,
    onTouchStart: interrupt,
    onPointerDown: interrupt,
    onKeyDown: (event) => {
      if (!event.defaultPrevented && SCROLL_KEYS2.has(event.key)) interrupt();
    }
  }), [interrupt, sync]);
  (0, import_react15.useLayoutEffect)(() => {
    interrupt();
    follow.reset();
    if (!grouped || !open) initialPosition.current = null;
  }, [follow, grouped, interrupt, open]);
  (0, import_react15.useLayoutEffect)(() => {
    const body = bodyRef.current;
    if (body === null || !open || typeof ResizeObserver === "undefined") return;
    const unbind = follow.bind(body);
    const observer = new ResizeObserver(() => {
      sync("resize");
    });
    const onScrollEnd = (event) => {
      if (event.target === body) sync("scrollend");
    };
    body.addEventListener("scrollend", onScrollEnd);
    observer.observe(body);
    if (contentRef.current !== null) observer.observe(contentRef.current);
    return () => {
      unbind();
      observer.disconnect();
      body.removeEventListener("scrollend", onScrollEnd);
    };
  }, [bodyRef, contentRef, follow, open, sync]);
  return { edges, events, initialize };
}

var ChatGroupSeat_default = { "root": "uic_fb0a3e15_root", "title": "uic_fb0a3e15_title", "leading": "uic_fb0a3e15_leading", "activityIcon": "uic_fb0a3e15_activityIcon", "chevron": "uic_fb0a3e15_chevron", "body": "uic_fb0a3e15_body", "label": "uic_fb0a3e15_label", "fadeTop": "uic_fb0a3e15_fadeTop", "fadeBottom": "uic_fb0a3e15_fadeBottom", "content": "uic_fb0a3e15_content", "expandedBody": "uic_fb0a3e15_expandedBody" };

// source/ui-chat/client/chat/ChatGroupSeat.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
var import_react17 = require("react");
var PROCESS_TITLE_MINIMUM_MS = 150;
var PROCESS_ICONS = {
  thinking: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconThinkOutlineRegular, {}),
  read: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconBrowseOutlineRegular, { size: 14 }),
  readImage: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconBrowseOutlineRegular, { size: 14 }),
  search: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconSearchOutlineRegular, { size: 14 }),
  edit: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconEditOutlineRegular, { size: 14 }),
  write: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconEditOutlineRegular, { size: 14 }),
  commands: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconApiOutlineRegular, {}),
  code: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconCodeOutlineRegular, { size: 14 }),
  webSearch: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconGlobeOutlineRegular, {}),
  webFetch: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconBrowseOutlineRegular, { size: 14 }),
  subagents: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconAgentsOutlineRegular, { size: 14 }),
  plan: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconPlanOutlineRegular, {}),
  questions: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconQuestionOutlineRegular, {}),
  tools: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconSparkleRegular, { size: 14 }),
  context: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconContextInjectionOutlineRegular, { size: 14 })
};
function sameLiveProcessTitle(left, right) {
  return left.activity === right.activity && left.detail === right.detail && left.preparing === right.preparing && left.thinking === right.thinking;
}
function useStableLiveProcessTitle(desired, active) {
  const [displayed, setDisplayed] = (0, import_react16.useState)(desired);
  const displayedRef = (0, import_react16.useRef)(displayed);
  const desiredRef = (0, import_react16.useRef)(desired);
  const displayedAtRef = (0, import_react16.useRef)(Date.now());
  (0, import_react16.useEffect)(() => {
    desiredRef.current = desired;
    if (!active || sameLiveProcessTitle(displayedRef.current, desired)) return;
    const remaining = PROCESS_TITLE_MINIMUM_MS - (Date.now() - displayedAtRef.current);
    const commit = () => {
      const next = desiredRef.current;
      displayedRef.current = next;
      displayedAtRef.current = Date.now();
      setDisplayed(next);
    };
    if (remaining <= 0) {
      commit();
      return;
    }
    const timer = setTimeout(commit, remaining);
    return () => {
      clearTimeout(timer);
    };
  }, [active, desired.activity, desired.detail, desired.preparing, desired.thinking]);
  return active ? displayed : desired;
}
var GroupMembers = (0, import_react16.memo)(function GroupMembers2({ members, ...props }) {
  return members.map((member) => /* @__PURE__ */ (0, import_react17.createElement)(
    ChatNodeSeat,
    {
      ...props,
      key: chatRenderKey(member),
      nodeKey: member.key,
      insideGroup: true,
      ...member.groupPart === void 0 ? {} : { groupPart: member.groupPart }
    }
  ));
});
var ProcessGroupHeader = (0, import_react16.memo)(function ProcessGroupHeader2({ groupKey, useChatGroup, usePresentation, t, open, bodyId, toggle }) {
  const data = useChatGroup(groupKey, (group) => group?.data);
  const detailed = usePresentation((policy) => data?.closed === false && policy.liveProcessDetail);
  const live = useStableLiveProcessTitle({
    activity: data?.summary.running ?? "thinking",
    detail: data?.summary.runningDetail ?? "",
    preparing: data?.summary.preparing === true,
    thinking: data === void 0 || data.closed || data.summary.running !== void 0 ? "" : thinkingTitle(data.summary, t)
  }, data !== void 0 && !data.closed);
  if (data === void 0) return null;
  const label = data.closed ? processTitle(data.summary, t) : live.preparing ? t(`message.stepProcess.prepare.${live.activity === "thinking" ? "tools" : live.activity}`) : live.activity === "thinking" ? live.thinking : t(`message.stepProcess.${live.activity}`);
  const detail = detailed && !data.closed ? live.detail : "";
  const title = detail === "" ? label : `${label}${t("message.turnProcess.separator")}${detail}`;
  const activity2 = data.closed ? data.summary.counts[0]?.kind ?? "thinking" : live.activity;
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
    "button",
    {
      type: "button",
      className: ChatGroupSeat_default.title,
      "aria-expanded": open,
      "aria-controls": bodyId,
      "data-process-activity": activity2,
      onClick: (event) => {
        event.currentTarget.focus();
        toggle();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: ChatGroupSeat_default.leading, "aria-hidden": "true", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: ChatGroupSeat_default.activityIcon, "data-step-process-icon": true, children: PROCESS_ICONS[activity2] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: ChatGroupSeat_default.chevron, "data-step-process-chevron": true, children: open ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconChevronUpOutlineRegular, {}) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.IconChevronDownOutlineRegular, {}) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.TextShimmer, { active: !data.closed, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_client3.TextShimmer, { className: ChatGroupSeat_default.label, children: title }) })
      ]
    }
  );
});
var ChatGroupSeat = (0, import_react16.memo)(function ChatGroupSeat2({ groupKey, useChatGroup, useGroupHeaderAction, ...props }) {
  const sessionEnabled = useResidentNodeGate(props.nodeStore);
  const members = useChatGroup(groupKey, (group) => group?.members);
  const turn = useChatGroup(groupKey, (group) => group?.data.turn);
  const closed = useChatGroup(groupKey, (group) => group?.data.closed);
  const foldCompleted = props.usePresentation((policy) => policy.foldCompletedTurns);
  const { expanded: open, setExpanded: setOpen } = useDisclosure();
  const firstKey = members?.[0]?.key ?? "";
  const bottom = props.useChatNodeBottom(firstKey);
  const deferCollapse = bottom === true && props.deferCollapse;
  const presentation = props.useChatNodeProcess(firstKey);
  const residentMode = props.usePresentation((policy) => policy.residentProcess);
  const residentData = presentation?.resident;
  const residentActive = turn !== void 0 && (sessionEnabled || residentData?.forced === true) && residentPresentationActive(residentData, residentMode);
  const outerEligible = residentActive && residentData !== void 0 && residentOuterEligible(residentData);
  const outerFoldable = residentActive && residentData !== void 0 && residentOuterFoldable(residentData);
  const outerKey = residentData !== void 0 ? residentOuterKey(residentData, outerEligible) : 0;
  const outerDefaultOpen = !outerEligible;
  const residentOuterStored = props.useStore((state) => residentActive && turn !== void 0 && outerKey !== 0 ? residentOuterOpen(state, turn, outerKey, outerDefaultOpen) : outerDefaultOpen);
  const residentOuterOpenValue = outerKey === 0 ? true : residentOuterStored;
  const residentOuterCollapsed = residentActive && outerFoldable && !residentOuterOpenValue;
  const eventsMode = props.residentRoundEvents === true;
  const visibleMembers = (0, import_react16.useMemo)(() => {
    if (!eventsMode || members === void 0) return members;
    return members.filter((member) => {
      const node = props.nodeStore.get(member.key);
      if (node?.kind !== "context") return true;
      const source = node.data?.source;
      return isTriggerSourceKind(source?.kind);
    });
  }, [eventsMode, members, props.nodeStore]);
  const roundMode = residentActive && props.internalRound !== void 0;
  const roundIndex = props.internalRound?.index;
  const roundOpen = props.useStore((state) => residentActive && turn !== void 0 && roundIndex !== void 0 ? residentRoundOpen(state, turn, roundIndex, true) : true);
  const roundCollapsed = roundMode && roundOpen === false;
  const groupStep = props.useChatNode(firstKey, (node) => {
    const location = node?.location;
    return location?.kind === "step" ? location.step.step : void 0;
  });
  const groupEntry = residentActive && residentData !== void 0 && residentData.resident === true && groupStep !== void 0 ? residentData.entries.find((entry) => entry.step === groupStep && !entry.isFinalReport) : void 0;
  const groupEntryDefaultOpen = groupEntry === void 0 ? true : !groupEntry.settled;
  const groupEntryOpen = props.useStore((state) => residentActive && turn !== void 0 && groupEntry !== void 0 ? residentEntryOpen(state, turn, groupEntry.step, groupEntryDefaultOpen) : true);
  const groupEntryHidden = residentActive && groupEntry !== void 0 && groupEntry.settled && !groupEntryOpen;
  const entryHidden = eventsMode || roundMode ? false : groupEntryHidden;
  const turnLocation3 = props.useChatNode(firstKey, (node) => {
    const location = node?.location;
    return location?.kind === "turn" || location?.kind === "step" ? location.turn : void 0;
  });
  const groupedMode = props.usePresentation((policy) => stepRunsGrouped(policy.stepGrouping, turnLocation3?.status === "open", deferCollapse));
  const grouped = groupedMode;
  const reason = turnLocation3?.end?.data.reason.kind;
  const alwaysOpen = presentation?.turnClosed === false || presentation?.hasInterleavedInput === true || reason === "aborted" || reason === "interrupted" || reason === "error";
  const spec = presentation?.spec;
  const selectOpen = (0, import_react16.useCallback)((state) => spec !== void 0 && turnProcessOpen(state, spec, deferCollapse), [spec, deferCollapse]);
  const storedOpen = props.useStore(selectOpen);
  const outerHidden = residentActive ? eventsMode ? false : residentOuterCollapsed || entryHidden || roundCollapsed : foldCompleted && presentation?.turnClosed === true && spec !== void 0 && !alwaysOpen && !storedOpen;
  const revealOuter = (0, import_react16.useCallback)(() => {
    if (residentActive) {
      if (residentOuterCollapsed && outerFoldable && turn !== void 0 && outerKey !== 0) {
        props.actions.setResidentOuterOpen(turn, outerKey, true);
      }
      if (roundCollapsed && turn !== void 0 && roundIndex !== void 0) {
        props.actions.setResidentRoundOpen(turn, roundIndex, true);
      }
      if (!roundMode && groupEntry !== void 0 && groupEntry.settled && !groupEntryOpen && turn !== void 0) {
        props.actions.setResidentEntryOpen(turn, groupEntry.step, true);
      }
      return;
    }
    if (spec !== void 0 && !alwaysOpen) props.actions.setTurnProcessOpen(spec.turn, spec.answerStep ?? 0, true);
  }, [props.actions, spec, alwaysOpen, residentActive, residentOuterCollapsed, outerFoldable, turn, outerKey, roundMode, roundCollapsed, roundIndex, groupEntry, groupEntryOpen]);
  const rootRef = props.useGroupAction(outerHidden, revealOuter);
  const headerRef = (0, import_react16.useRef)(null);
  const deferCompletedTurns = props.usePresentation((policy) => policy.collapseTiming === "next-input");
  useGroupHeaderAction(headerRef, !grouped || deferCompletedTurns && outerHidden);
  (0, import_react16.useEffect)(() => {
    if (outerHidden && rootRef.current !== null && hiddenOrCollapsing(rootRef.current)) setOpen(false);
  }, [outerHidden, rootRef, setOpen]);
  const reveal = (0, import_react16.useCallback)(() => {
    setOpen(true);
  }, [setOpen]);
  const bodyVisible = eventsMode ? true : open;
  const bodyRef = props.useGroupAction(eventsMode ? false : grouped && !open, reveal);
  const contentRef = (0, import_react16.useRef)(null);
  const bodyId = (0, import_react16.useId)();
  const capEligible = eventsMode ? false : residentActive || grouped;
  const { edges, events, initialize } = useProcessScroll(bodyRef, contentRef, eventsMode ? false : open || !grouped, capEligible);
  const toggle = (0, import_react16.useCallback)(() => {
    if (!open) initialize(closed === false ? "bottom" : "top");
    setOpen(!open);
  }, [closed, initialize, open, setOpen]);
  const shownCap = !capEligible ? false : bodyVisible ? true : void 0;
  const [closingCap, setClosingCap] = (0, import_react16.useState)(shownCap ?? true);
  if (shownCap !== void 0 && shownCap !== closingCap) setClosingCap(shownCap);
  if (members === void 0) return null;
  if (eventsMode && (visibleMembers === void 0 || visibleMembers.length === 0)) return null;
  const capped = eventsMode ? false : capEligible;
  const classes = [
    ChatGroupSeat_default.body,
    !capped || eventsMode ? ChatGroupSeat_default.expandedBody : "",
    capped && edges.canScrollUp ? ChatGroupSeat_default.fadeTop : "",
    capped && edges.canScrollDown ? ChatGroupSeat_default.fadeBottom : ""
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
    "div",
    {
      ref: rootRef,
      className: roundMode ? `${ChatGroupSeat_default.root} ${Resident_default.roundNested}` : ChatGroupSeat_default.root,
      "data-chat-group-key": groupKey,
      "data-chat-flow-key": groupKey,
      "data-chat-anchor-key": `group:${groupKey}`,
      "data-chat-turn": turn,
      "data-chat-paging-anchor": grouped && !open || void 0,
      "data-step-process": true,
      "data-group-expanded-mode": eventsMode ? void 0 : !capped || void 0,
      "data-resident-round-event-group": eventsMode || void 0,
      "data-resident-active": residentActive || void 0,
      "data-resident-forced": residentActive && residentData?.forced === true ? "true" : void 0,
      "data-resident-group-hidden": residentOuterCollapsed || entryHidden || roundCollapsed || void 0,
      "data-resident-entry-hidden": entryHidden || void 0,
      "data-internal-round": props.internalRound?.id,
      "data-internal-round-turn": props.internalRound?.turn,
      "data-internal-round-index": props.internalRound?.index,
      "data-internal-round-open": roundMode ? roundOpen ? "true" : "false" : void 0,
      children: [
        !eventsMode && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { ref: headerRef, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
          ProcessGroupHeader,
          {
            groupKey,
            useChatGroup,
            usePresentation: props.usePresentation,
            t: props.t,
            open,
            bodyId,
            toggle
          }
        ) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
          "div",
          {
            ref: bodyRef,
            id: bodyId,
            className: classes.join(" "),
            "data-step-process-body": true,
            "data-resident-round-events-body": eventsMode || void 0,
            "data-resident-scroll": residentActive && !eventsMode ? "step" : void 0,
            "data-scroll-up": edges.canScrollUp || void 0,
            "data-scroll-down": edges.canScrollDown || void 0,
            ...events,
            children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { ref: contentRef, className: ChatGroupSeat_default.content, "data-step-process-content": true, "data-chat-flow": "", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(GroupMembers, { ...props, members: visibleMembers ?? members }) })
          }
        )
      ]
    }
  );
});

// source/ui-chat/client/chat/InternalRoundViews.tsx
var import_react19 = require("react");
var import_client5 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/ResidentViews.tsx
var import_react18 = require("react");
var import_client4 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_jsx_runtime6 = require("react/jsx-runtime");
var SOURCE_KEYS = {
  user: "resident.source.user",
  "runtime-context": "resident.source.system",
  "subagent-settled": "resident.source.subagent",
  "agent-message": "resident.source.agent",
  "team-message": "resident.source.agent",
  "tool-jobs": "resident.source.job",
  watcher: "resident.source.watcher",
  "turn-resident-watcher": "resident.source.watcher",
  sentinel: "resident.source.sentinel",
  schedule: "resident.source.schedule",
  webhook: "resident.source.watcher",
  "cordis-host-runner": "resident.source.other",
  goal: "resident.source.other",
  "turn-resident-final-report": "resident.source.finalReport",
  "turn-resident-report-revision": "resident.source.revision",
  "turn-resident-degraded": "resident.source.degraded",
  "turn-resident/wait": "resident.source.system",
  "turn-resident-wait": "resident.source.system",
  "turn-resident/wait-timeout": "resident.source.system",
  "wait-all-gone": "resident.source.system",
  "wait-sources-gone": "resident.source.system",
  "waits-gone": "resident.source.system",
  "holds-gone": "resident.source.system",
  "wait-timeout": "resident.source.system",
  "wait-lost": "resident.source.system",
  "wait-lost-holds": "resident.source.system",
  "lost-holds": "resident.source.system",
  unknown: "resident.round.source.unknown"
};
var STATUS_KEYS = {
  running: "resident.status.running",
  settled: "resident.status.settled",
  interrupted: "resident.status.interrupted"
};
function formatClock(time) {
  if (!Number.isFinite(time) || time <= 0) return "";
  const date2 = new Date(time);
  const hh = String(date2.getHours()).padStart(2, "0");
  const mm = String(date2.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
function isSystemTriggerKind(kind) {
  return /^(?:turn-resident\/|turn-resident-)?wait(?:$|[-/])/.test(kind) || /^(?:holds|sources?)[-_ ]?gone$/.test(kind) || /^(?:wait|wait-timeout|wait-lost|lost-holds|turn-resident-wait|turn-resident\/wait-timeout)\b/.test(kind) || kind === "runtime-context" || kind === "system";
}
function sourceLabel(t, kind) {
  const key = SOURCE_KEYS[kind];
  if (key !== void 0) return t(key);
  if (isSystemTriggerKind(kind)) return t("resident.source.system");
  return t("resident.source.other");
}
function triggerSummaryText(t, kind, summary) {
  const raw = summary ?? "";
  const haystack = `${kind} ${raw}`;
  if (/all[-_ ]?gone|holds[-_ ]?gone|sources?[-_ ]?(?:gone|ended)|等待源结束/i.test(haystack)) return t("resident.trigger.waitAllGone");
  if (/time[-_ ]?out|等待超时/i.test(haystack)) return t("resident.trigger.waitTimeout");
  if (/(?:lost|missing|drop)(?:[-_ ]?holds?)?\b|丢失/i.test(haystack)) return t("resident.trigger.waitLost");
  return raw;
}
var HOLD_SOURCE_KEYS = {
  job: "resident.source.job",
  jobs: "resident.source.job",
  "tool-jobs": "resident.source.job",
  subagent: "resident.source.subagent",
  watcher: "resident.source.watcher",
  sentinel: "resident.source.sentinel",
  schedule: "resident.source.schedule",
  user: "resident.source.user",
  agent: "resident.source.agent",
  team: "resident.source.agent",
  "team-message": "resident.source.agent"
};
function holdLabel(t, hold) {
  const prefix = hold.split(/[:/]/)[0] ?? "";
  const key = HOLD_SOURCE_KEYS[prefix];
  return key === void 0 ? hold : `${t(key)}[${hold}]`;
}
function reasonLabel(t, reason) {
  if (/all[-_ ]?gone|holds[-_ ]?gone|sources?[-_ ]?(?:gone|ended)/i.test(reason)) return t("resident.wait.reason.allGone");
  if (/time[-_ ]?out|deadline|checkpoint/i.test(reason)) return t("resident.wait.reason.timeout");
  if (/lost|missing|drop/i.test(reason)) return t("resident.wait.reason.lost");
  if (/user|await/i.test(reason)) return t("resident.wait.reason.user");
  return reason;
}
function waitDetailText(t, holds, awaitUser, deadline, reason) {
  const parts = [];
  if (holds.length > 0) parts.push(t("resident.wait.holds", { holds: holds.map((hold) => holdLabel(t, hold)).join(" \xB7 ") }));
  if (awaitUser) parts.push(t("resident.wait.user"));
  if (deadline !== null && Number.isFinite(deadline) && deadline > 0) parts.push(t("resident.wait.deadline", { time: formatClock(deadline) }));
  if (reason !== null && reason !== "") {
    const code = /^(?:auto-owned-holds|auto-hold\b.+|await-user|timeout-checkpoint)$/i.test(reason);
    if (!code) {
      if (parts.length === 0) parts.push(reasonLabel(t, reason));
      else if (/^(?:auto|explicit|await|timeout)/i.test(reason) === false && reason.length <= 80) parts.push(reason);
    }
  }
  return parts.join(" \xB7 ");
}
function entryPreview(entry) {
  if (entry.textPreview !== "") return entry.textPreview;
  if (entry.sourceSummary !== void 0) return entry.sourceSummary;
  if (entry.toolCallCount > 0) return "";
  return "";
}
function formatDuration(ms, t) {
  const total = Math.max(0, Math.floor(ms / 1e3));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = total % 60;
  if (hours > 0) return t("resident.duration.hours", { hours, minutes, seconds });
  if (total >= 60) return t("resident.duration.minutes", { minutes, seconds });
  return t("resident.duration.seconds", { seconds });
}
function useLiveNow(active) {
  const [now, setNow] = (0, import_react18.useState)(() => Date.now());
  (0, import_react18.useEffect)(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1e3);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}
var STAT_KEYS = ["rounds", "thinking", "output", "tool", "record"];
var ResidentProcessNodeView = (0, import_react18.memo)(function ResidentProcessNodeView2(props) {
  if (typeof props.useGroupAction !== "function") return null;
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ResidentProcessNodeContent, { ...props });
});
function ResidentProcessNodeContent(props) {
  const { resident, t, useGroupAction } = props;
  const turnData = resident?.turnData;
  const live = turnData !== void 0 && turnData.turnClosed !== true;
  const now = useLiveNow(live);
  const open = resident !== void 0 && resident.active === true && turnData?.hasProcess !== false && resident.outerOpen === true;
  const revealStats = (0, import_react18.useCallback)(() => {
    if (!open && resident?.setOuterOpen !== void 0) resident.setOuterOpen(true);
  }, [open, resident]);
  const statsRef = useGroupAction(!open, revealStats);
  if (resident === void 0 || resident.active !== true) return null;
  if (turnData?.hasProcess === false) return null;
  const roundCount = typeof resident.roundCount === "number" ? resident.roundCount : 0;
  const baseStatus = residentTurnStatus(turnData);
  const stoppedByDrain = resident.stopRequested === true || resident.drainOutcome === "summarized";
  const status = stoppedByDrain && baseStatus === "completed" ? "stopped" : baseStatus;
  const durationMs = residentTurnDurationMs(turnData, live ? now : void 0);
  const durationText = formatDuration(durationMs, t);
  const headerText = t("resident.header.status", { status: t(`resident.status.label.${status}`), duration: durationText });
  const waitHolds = Array.isArray(resident.boundHolds) && resident.boundHolds.length > 0 ? resident.boundHolds : Array.isArray(resident.pendingHolds) ? resident.pendingHolds : [];
  const waitDeadline = typeof resident.waitDeadline === "number" && Number.isFinite(resident.waitDeadline) ? resident.waitDeadline : null;
  const waitingActive = live && (status === "waiting" || resident.waiting === true);
  const waitText = waitingActive ? waitDetailText(t, waitHolds, resident.awaitUser === true, waitDeadline, typeof resident.waitReason === "string" ? resident.waitReason : null) : "";
  const waitAttrs = waitingActive ? {
    "data-resident-waiting": "true",
    "data-resident-wait-mode": typeof resident.waitMode === "string" && resident.waitMode !== "" ? resident.waitMode : void 0,
    "data-resident-wait-reason": typeof resident.waitReason === "string" && resident.waitReason !== "" ? resident.waitReason : void 0,
    "data-resident-wait-holds": waitHolds.length > 0 ? waitHolds.join("|") : void 0,
    "data-resident-await-user": resident.awaitUser === true ? "true" : void 0,
    "data-resident-wait-deadline": waitDeadline !== null ? String(waitDeadline) : void 0,
    "data-recent-wake": typeof resident.recentWake === "string" && resident.recentWake !== "" ? resident.recentWake : void 0,
    "data-empty-wake-count": resident.emptyWakeCount > 0 ? String(resident.emptyWakeCount) : void 0,
    "data-resident-finish-detach": resident.finishDetach === true ? "true" : void 0
  } : {};
  const stats = resident.stats ?? { rounds: roundCount, thinking: 0, output: 0, tool: 0, record: 0 };
  const totalAttrs = {
    "data-resident-total-rounds": stats.rounds,
    "data-resident-total-thinking": stats.thinking,
    "data-resident-total-output": stats.output,
    "data-resident-total-tool": stats.tool,
    "data-resident-total-record": stats.record
  };
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      "div",
      {
        ref: statsRef,
        className: Resident_default.statsRowClip,
        "data-resident-stats": "true",
        "data-resident-stats-scope": "turn",
        "data-resident-stats-turn": resident.turn,
        "data-resident-motion": "",
        ...totalAttrs,
        children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: Resident_default.statsRow, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.statsTitle, children: t("resident.stats.title") }),
          STAT_KEYS.map((key) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.statItem, "data-resident-stat": key, "data-resident-stat-value": stats[key], children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.rollValue, "data-resident-stat-roll": "true", children: t(`resident.stats.${key}`, { count: stats[key] }) }, stats[key]) }, key))
        ] })
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
      "button",
      {
        type: "button",
        className: Resident_default.process,
        "data-resident-process": "true",
        "data-resident-forced": turnData.forced === true ? "true" : void 0,
        "data-turn-trigger": "",
        "data-resident-process-turn": resident.turn,
        "data-resident-process-open": open ? "true" : "false",
        "data-resident-qualified": resident.qualified ? "true" : "false",
        "data-resident-outer-eligible": resident.outerEligible ? "true" : "false",
        "data-resident-outer-foldable": resident.outerFoldable ? "true" : "false",
        "data-resident-outer-key": resident.reportKey,
        "data-resident-round-count": roundCount,
        "data-resident-final-step": resident.finalStep ?? void 0,
        "data-resident-status": status,
        "data-resident-duration-ms": durationMs,
        "data-resident-duration-live": live && turnData.startTime > 0 ? "true" : void 0,
        "data-resident-start-time": turnData.startTime > 0 ? turnData.startTime : void 0,
        "data-resident-end-time": turnData.endTime ?? void 0,
        ...totalAttrs,
        "aria-expanded": resident.outerFoldable ? open : true,
        disabled: !resident.outerFoldable,
        "data-resident-pending-holds": resident.pendingHolds?.length ? resident.pendingHolds.join("|") : void 0,
        "data-resident-finish-outcome": resident.finishOutcome ?? void 0,
        "data-resident-finish-reminders": resident.finishReminderCount > 0 ? String(resident.finishReminderCount) : void 0,
        "data-resident-outer-draining": resident.draining === true ? "true" : void 0,
        "data-resident-drain-outcome": resident.drainOutcome ?? void 0,
        "data-resident-stop-requested": resident.stopRequested === true ? "true" : void 0,
        "data-resident-drain-reason": resident.drainReason ?? void 0,
        ...waitAttrs,
        title: waitingActive && waitText !== "" ? `${headerText} \u2014 ${waitText}` : resident.pendingHolds?.length ? `${headerText} \u2014 ${resident.pendingHolds.join(" \xB7 ")}` : void 0,
        onClick: (event) => {
          event.currentTarget.focus();
          resident.setOuterOpen(!open);
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: Resident_default.processRow, "data-resident-process-row": "true", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.processLabel, "data-resident-header-label": true, children: headerText }),
            roundCount > 1 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.count, "data-resident-header-rounds": true, children: t("resident.process.rounds", { count: roundCount }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.chevron, "data-resident-process-chevron": "true", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_client4.IconChevronDownOutlineRegular, { size: 14 }) })
          ] }),
          waitingActive && waitText !== "" && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: Resident_default.waitDetail, "data-resident-wait-detail": "true", "data-resident-wait-text": waitText, children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.waitGlyph, "data-resident-wait-glyph": "true", "aria-hidden": "true" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.waitText, children: waitText })
          ] })
        ]
      }
    )
  ] });
}
var ResidentEntryNodeView = (0, import_react18.memo)(function ResidentEntryNodeView2(props) {
  const { node, resident, t } = props;
  if (resident === void 0 || resident.active !== true) return null;
  const data = node.data;
  const entry = resident.entries.find((candidate) => candidate.step === data.step);
  if (entry === void 0 || entry.isFinalReport) return null;
  const foldable = entry.settled;
  const open = foldable ? resident.entries.length > 0 && !entryCollapsed(entry, resident, props) : true;
  const statusKey = STATUS_KEYS[entry.status] ?? "resident.status.settled";
  const preview2 = entryPreview(entry);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    "button",
    {
      type: "button",
      className: Resident_default.entry,
      "data-resident-entry": "true",
      "data-resident-entry-turn": data.turn,
      "data-resident-entry-step": data.step,
      "data-resident-entry-open": open ? "true" : "false",
      "data-resident-entry-status": entry.status,
      "data-resident-source": entry.sourceKind,
      "aria-expanded": open,
      disabled: !foldable,
      onClick: (event) => {
        event.currentTarget.focus();
        resident.setEntryOpen(data.step, !open);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.chevron, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_client4.IconChevronDownOutlineRegular, {}) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.source, children: sourceLabel(t, entry.sourceKind) }),
        entry.sourceSummary !== void 0 && entry.sourceKind === "unknown" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.summary, children: entry.sourceSummary }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.preview, children: preview2 }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.time, children: formatClock(entry.time) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.status, "data-status": entry.status, children: t(statusKey) })
      ]
    }
  );
});
function entryCollapsed(entry, resident, props) {
  if (typeof resident.entryOpen === "function") return !resident.entryOpen(entry.step);
  return false;
}
var ResidentDegradedNotice = (0, import_react18.memo)(function ResidentDegradedNotice2({ node, t }) {
  const data = node?.data ?? {};
  const content = Array.isArray(data.content) ? data.content : [];
  const texts = content.filter((block) => block && block.type === "text" && typeof block.text === "string" && block.text.trim() !== "").map((block) => block.text);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    "section",
    {
      className: Resident_default.degraded,
      "data-resident-degraded-notice": "true",
      "data-turn-resident-degraded": "true",
      role: "status",
      "aria-live": "polite",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.degradedTitle, children: t("resident.source.degraded") }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.degradedBody, children: texts.length > 0 ? texts.map((text, index) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.degradedText, children: text }, index)) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: Resident_default.degradedText, children: t("resident.source.degraded") }) })
      ]
    }
  );
});

// source/ui-chat/client/chat/InternalRoundViews.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
function roundDurationText(ms) {
  const total = Math.max(0, Math.round(ms / 1e3));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${seconds}s`;
}
function formatClock2(time) {
  if (!Number.isFinite(time) || time <= 0) return "";
  const date2 = new Date(time);
  return `${String(date2.getHours()).padStart(2, "0")}:${String(date2.getMinutes()).padStart(2, "0")}`;
}
function phaseKey(phase) {
  return `resident.round.status.${phase}`;
}
var EVENT_KEYS = ["thinking", "tool", "record"];
function roundEventCount(round, key) {
  if (key === "thinking") return round.thoughtCount;
  if (key === "tool") return round.toolCallCount;
  return round.recordCount;
}
function RoundSource({ round, t, triggerSummary: triggerSummary2, systemTrigger }) {
  const text = `${sourceLabel(t, round.triggerKind)}${triggerSummary2 !== "" ? `[${triggerSummary2}]` : ""}`;
  const outerRef = (0, import_react19.useRef)(null);
  const innerRef = (0, import_react19.useRef)(null);
  const [distance, setDistance] = (0, import_react19.useState)(0);
  (0, import_react19.useLayoutEffect)(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (outer === null || inner === null) return;
    const measure = () => {
      const next = Math.max(0, Math.ceil(inner.scrollWidth - outer.clientWidth));
      setDistance((prev) => prev === next ? prev : next);
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(outer);
    observer?.observe(inner);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [text]);
  const overflow = distance > 1;
  const duration = Math.max(1.2, Math.min(9, distance / 38));
  const style = {
    "--resident-marquee-distance": `-${distance}px`,
    "--resident-marquee-duration": `${duration.toFixed(2)}s`
  };
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
    "span",
    {
      ref: outerRef,
      className: Resident_default.roundSource,
      "data-internal-round-source": round.triggerKind,
      "data-internal-round-source-label": true,
      "data-internal-round-trigger": "true",
      "data-internal-round-trigger-text": triggerSummary2 || void 0,
      "data-marquee-overflow": overflow ? "true" : "false",
      "data-marquee-distance": distance,
      style,
      children: [
        systemTrigger && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.triggerIcon, "data-internal-round-system-icon": "true", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_client5.IconContextInjectionOutlineRegular, { size: 12 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { ref: innerRef, className: Resident_default.roundTriggerText, "data-resident-marquee-text": "true", children: text })
      ]
    }
  );
}
function RoundHeaderTokens({ round, t, triggerSummary: triggerSummary2, systemTrigger, durationMs }) {
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundTitle, "data-internal-round-title": true, children: t("resident.round.title", { index: round.index }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundEventsIndicators, "data-internal-round-event-indicators": "true", children: EVENT_KEYS.map((key) => {
      const count = roundEventCount(round, key);
      if (count <= 0) return null;
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
        "span",
        {
          className: Resident_default.roundEventIndicator,
          "data-round-event-indicator": key,
          "data-round-event-count": count,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.rollValue, "data-round-event-roll": "true", children: t(`resident.stats.${key}`, { count }) }, count),
            " "
          ]
        },
        key
      );
    }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RoundSource, { round, t, triggerSummary: triggerSummary2, systemTrigger }),
    round.triggerTime > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundTime, "data-internal-round-time": "true", children: formatClock2(round.triggerTime) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundStatus, "data-status": round.phase, "data-internal-round-status-token": "true", children: t(phaseKey(round.phase)) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundDuration, "data-internal-round-duration": durationMs, children: roundDurationText(durationMs) })
  ] });
}
var ResidentRoundBlock = (0, import_react19.memo)(function ResidentRoundBlock2({
  round,
  anchorKey,
  processRows,
  outputRows,
  useChatNodeProcess,
  usePresentation,
  useStore,
  actions,
  useGroupAction,
  t
}) {
  const presentation = useChatNodeProcess(anchorKey);
  const residentMode = usePresentation((policy) => policy.residentProcess);
  const data = presentation?.resident;
  const active = data !== void 0 && data.hasProcess && residentPresentationActive(data, residentMode);
  const eligible = data !== void 0 && residentOuterEligible(data);
  const foldable = data !== void 0 && residentOuterFoldable(data);
  const outerKey = data !== void 0 ? residentOuterKey(data, eligible) : 0;
  const defaultOpen = !eligible;
  const storedOpen = useStore((state) => active && data !== void 0 && outerKey !== 0 ? residentOuterOpen(state, data.turn, outerKey, defaultOpen) : defaultOpen);
  const open = outerKey === 0 ? true : storedOpen;
  const collapsed = active && foldable && !open;
  const roundDefaultOpen = round.phase === "running" || round.phase === "waiting";
  const roundOpen = useStore((state) => active && data !== void 0 ? residentRoundOpen(state, data.turn, round.index, roundDefaultOpen) : roundDefaultOpen);
  const roundCollapsed = active && !roundOpen;
  const revealOuter = (0, import_react19.useCallback)(() => {
    if (data === void 0) return;
    if (outerKey !== 0) actions.setResidentOuterOpen(data.turn, outerKey, true);
  }, [actions, data, outerKey]);
  const revealRound = (0, import_react19.useCallback)(() => {
    if (data === void 0) return;
    if (outerKey !== 0) actions.setResidentOuterOpen(data.turn, outerKey, true);
    if (roundCollapsed) actions.setResidentRoundOpen(data.turn, round.index, true);
  }, [actions, data, outerKey, roundCollapsed, round.index]);
  const blockRef = useGroupAction(collapsed, revealOuter);
  const processRef = useGroupAction(roundCollapsed, revealRound);
  const bodyRef = (0, import_react19.useRef)(null);
  const contentRef = (0, import_react19.useRef)(null);
  const { edges, events } = useProcessScroll(bodyRef, contentRef, !roundCollapsed, true);
  if (!active || data === void 0) return null;
  const toggleRound = () => {
    actions.setResidentRoundOpen(data.turn, round.index, !roundOpen);
  };
  const steps = round.steps.join(",");
  const hasProcess = Array.isArray(processRows) ? processRows.length > 0 : processRows !== void 0 && processRows !== null && processRows !== false;
  const triggerSummary2 = triggerSummaryText(t, round.triggerKind, round.triggerSummary);
  const systemTrigger = isSystemTriggerKind(round.triggerKind);
  const activityIcon = round.thoughtCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_client5.IconThinkOutlineRegular, {}) : round.toolCallCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_client5.IconSparkleRegular, { size: 14 }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_client5.IconContextInjectionOutlineRegular, { size: 14 });
  const roundTimes = (data.entries ?? []).filter((entry) => round.steps.includes(entry.step)).map((entry) => entry.time).filter((time) => Number.isFinite(time) && time > 0);
  const roundEndedTime = roundTimes.length > 0 ? Math.max(...roundTimes) : round.triggerTime;
  const durationMs = Math.max(0, roundEndedTime - round.triggerTime);
  const scrollClass = [
    Resident_default.roundScrollBody,
    edges.canScrollUp ? Resident_default.roundFadeTop : "",
    edges.canScrollDown ? Resident_default.roundFadeBottom : ""
  ].join(" ").trim();
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
    "div",
    {
      ref: blockRef,
      className: Resident_default.roundBlock,
      "data-resident-motion": "",
      "data-resident-forced": data.forced === true ? "true" : void 0,
      "data-resident-round-block": round.id,
      "data-internal-round-block": round.id,
      "data-internal-round-turn": round.turn,
      "data-internal-round-index": round.index,
      "data-internal-round-status": round.phase,
      "data-internal-round-open": roundOpen ? "true" : "false",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "div",
          {
            className: Resident_default.roundHeader,
            "data-internal-round-header": "true",
            "data-internal-round": round.id,
            "data-internal-round-turn": round.turn,
            "data-internal-round-index": round.index,
            "data-internal-round-steps": steps,
            "data-internal-round-source": round.triggerKind,
            "data-internal-round-status": round.phase,
            "data-internal-round-open": roundOpen ? "true" : "false",
            "data-chat-anchor-key": `round:${round.turn}:${round.index}:header`,
            "data-chat-flow-kind": "internal-round-header",
            "data-chat-turn": round.turn,
            children: hasProcess ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
              "button",
              {
                type: "button",
                className: Resident_default.roundToggle,
                "aria-expanded": roundOpen,
                "data-turn-trigger": "",
                onClick: (event) => {
                  event.currentTarget.focus();
                  toggleRound();
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: Resident_default.roundLeading, "aria-hidden": "true", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundActivityIcon, "data-internal-round-activity-icon": "true", children: activityIcon }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundChevron, "data-internal-round-chevron": "true", children: roundOpen ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_client5.IconChevronUpOutlineRegular, {}) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_client5.IconChevronDownOutlineRegular, {}) })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RoundHeaderTokens, { round, t, triggerSummary: triggerSummary2, systemTrigger, durationMs })
                ]
              }
            ) : /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: Resident_default.roundStatic, "data-internal-round-static": "true", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundLeading, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: Resident_default.roundActivityIcon, "data-internal-round-activity-icon": "true", children: activityIcon }) }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RoundHeaderTokens, { round, t, triggerSummary: triggerSummary2, systemTrigger, durationMs })
            ] })
          }
        ),
        hasProcess && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "div",
          {
            ref: processRef,
            className: Resident_default.roundEventsFrame,
            "data-resident-round-events-frame": round.id,
            "data-internal-round-events": round.id,
            children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
              "div",
              {
                ref: bodyRef,
                className: scrollClass,
                "data-resident-scroll": "round",
                "data-resident-round-scroll": "true",
                "data-resident-round-events": "true",
                "data-scroll-up": edges.canScrollUp || void 0,
                "data-scroll-down": edges.canScrollDown || void 0,
                ...events,
                children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { ref: contentRef, className: Resident_default.roundScrollContent, "data-resident-round-events-content": "true", children: processRows })
              }
            )
          }
        ),
        outputRows
      ]
    }
  );
});

// source/ui-chat/client/chat/MessageItem.tsx
var import_react26 = require("react");
var import_client11 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/CommandStatusRow.tsx
var import_react20 = require("react");
var import_client6 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var accessibility_default = { "visuallyHidden": "uic_9cc6cb5a_visuallyHidden" };

var CommandStatusRow_default = { "root": "uic_af2e82a8_root", "leading": "uic_af2e82a8_leading", "title": "uic_af2e82a8_title", "separator": "uic_af2e82a8_separator", "summary": "uic_af2e82a8_summary", "body": "uic_af2e82a8_body" };

// source/ui-chat/client/chat/CommandStatusRow.tsx
var import_jsx_runtime8 = require("react/jsx-runtime");
var COMMAND_ICON = /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(import_client6.IconApiOutlineRegular, { size: 14 });
var CommandStatusRow = (0, import_react20.memo)(function CommandStatusRow2({ title, state, summary, body, t }) {
  const [expanded, setExpanded] = (0, import_react20.useState)(false);
  const running = state === "running";
  const open = expanded && body !== null;
  const toggle = (0, import_react20.useCallback)(() => {
    setExpanded((value) => !value);
  }, []);
  const collapsedContent = (0, import_react20.useMemo)(() => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: CommandStatusRow_default.separator, "data-shimmer-decoration": true, "aria-hidden": true }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: CommandStatusRow_default.summary, "data-error": state === "error" || void 0, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(import_client6.TextShimmer, { children: summary }) })
  ] }), [state, summary]);
  const content = (0, import_react20.useMemo)(() => open ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("pre", { className: CommandStatusRow_default.body, "data-error": state === "error" || void 0, children: body }) : void 0, [body, open, state]);
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: CommandStatusRow_default.root, "data-variant": "others", "data-state": state, children: [
    state === "running" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: accessibility_default.visuallyHidden, children: t("row.running") }),
    state === "error" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: accessibility_default.visuallyHidden, children: t("row.failed") }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
      import_client6.DisclosureRow,
      {
        leadingClassName: CommandStatusRow_default.leading,
        titleClassName: CommandStatusRow_default.title,
        icon: COMMAND_ICON,
        title,
        running,
        open,
        expandable: body !== null,
        expandOnRowClick: true,
        keepContentWhenOpen: true,
        onToggle: toggle,
        collapsedContent,
        children: content
      }
    )
  ] });
});

// source/ui-chat/client/chat/CompactionItem.tsx
var import_react21 = require("react");
var import_client7 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var MessageItem_default = { "userRow": "uic_76b56425_userRow", "userStack": "uic_76b56425_userStack", "referenceSummary": "uic_76b56425_referenceSummary", "contextRow": "uic_76b56425_contextRow", "inheritedHistoryRow": "uic_76b56425_inheritedHistoryRow", "inheritedHistoryLine": "uic_76b56425_inheritedHistoryLine", "inheritedHistoryCaption": "uic_76b56425_inheritedHistoryCaption", "inheritedHistoryIcon": "uic_76b56425_inheritedHistoryIcon", "inheritedHistoryLabel": "uic_76b56425_inheritedHistoryLabel", "compactionRow": "uic_76b56425_compactionRow", "compactionButton": "uic_76b56425_compactionButton", "compactionLeading": "uic_76b56425_compactionLeading", "compactionContextIcon": "uic_76b56425_compactionContextIcon", "compactionOpenIcon": "uic_76b56425_compactionOpenIcon", "compactionTitle": "uic_76b56425_compactionTitle", "compactionSep": "uic_76b56425_compactionSep", "compactionSummary": "uic_76b56425_compactionSummary", "retryRow": "uic_76b56425_retryRow", "retryLeading": "uic_76b56425_retryLeading", "retryTitle": "uic_76b56425_retryTitle", "retrySeparator": "uic_76b56425_retrySeparator", "retryProgress": "uic_76b56425_retryProgress", "retryBesideGroups": "uic_76b56425_retryBesideGroups", "retryDetails": "uic_76b56425_retryDetails", "retryDetailLabel": "uic_76b56425_retryDetailLabel", "turnErrorRow": "uic_76b56425_turnErrorRow", "turnErrorDot": "uic_76b56425_turnErrorDot", "turnErrorCopy": "uic_76b56425_turnErrorCopy", "turnErrorTitle": "uic_76b56425_turnErrorTitle", "turnErrorMessage": "uic_76b56425_turnErrorMessage", "turnErrorCode": "uic_76b56425_turnErrorCode", "maxTokensTitle": "uic_76b56425_maxTokensTitle", "attachmentRow": "uic_76b56425_attachmentRow", "fileCard": "uic_76b56425_fileCard", "fileIcon": "uic_76b56425_fileIcon", "fileContent": "uic_76b56425_fileContent", "fileName": "uic_76b56425_fileName", "fileMeta": "uic_76b56425_fileMeta" };

// source/ui-chat/client/chat/CompactionItem.tsx
var import_jsx_runtime9 = require("react/jsx-runtime");
var CompactionItem = (0, import_react21.memo)(function CompactionItem2({
  node,
  openCompaction,
  title,
  fallbackSummary,
  t
}) {
  const summarySeq = node.summaryEventSeq;
  const available2 = openCompaction !== void 0 && summarySeq !== null;
  const pending = (0, import_react21.useRef)(null);
  const [opening, setOpening] = (0, import_react21.useState)(false);
  const [failure, setFailure] = (0, import_react21.useState)(null);
  (0, import_react21.useEffect)(() => {
    pending.current = null;
    setOpening(false);
    setFailure(null);
    return () => {
      pending.current?.abort();
    };
  }, [node.seq, summarySeq, openCompaction]);
  const open = async () => {
    if (!available2 || pending.current !== null) return;
    const controller = new AbortController();
    pending.current = controller;
    setOpening(true);
    setFailure(null);
    try {
      const result = await openCompaction(summarySeq, controller.signal);
      if (!controller.signal.aborted) setFailure(result);
    } catch (error) {
      if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setOpening(false);
    }
  };
  const summary = node.shadowedItemCount !== null && node.shadowedTokenCount !== null ? t("message.compaction.completed", {
    items: node.shadowedItemCount,
    tokens: node.shadowedTokenCount
  }) : fallbackSummary ?? t("message.compaction.landed");
  const action = t("message.compaction.open");
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: MessageItem_default.compactionRow, children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_client7.Tooltip, { label: action, side: "top", portal: true, delayMs: 200, disabled: !available2, children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
      "button",
      {
        type: "button",
        className: MessageItem_default.compactionButton,
        disabled: !available2 || opening,
        "aria-busy": opening,
        "data-compaction-seq": node.seq,
        onClick: () => {
          void open();
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: MessageItem_default.compactionLeading, "aria-hidden": true, children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: MessageItem_default.compactionContextIcon, "data-compaction-icon": "context", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_client7.IconApiOutlineRegular, {}) }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: MessageItem_default.compactionOpenIcon, "data-compaction-icon": "open", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_client7.IconChevronRightOutlineRegular, {}) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: MessageItem_default.compactionTitle, children: title ?? t("message.compaction") }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: MessageItem_default.compactionSep, "aria-hidden": true }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: MessageItem_default.compactionSummary, children: summary }),
          available2 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: accessibility_default.visuallyHidden, children: action })
        ]
      }
    ) }),
    failure !== null && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { role: "alert", children: failure })
  ] });
});

// source/ui-chat/client/chat/ContextInjectionRow.tsx
var import_react23 = require("react");
var import_client9 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/ContextBody.tsx
var import_react22 = require("react");
var import_client8 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var ContextBody_default = { "text": "uic_2269cd51_text", "fields": "uic_2269cd51_fields", "field": "uic_2269cd51_field", "fieldKey": "uic_2269cd51_fieldKey", "fieldValue": "uic_2269cd51_fieldValue", "files": "uic_2269cd51_files", "file": "uic_2269cd51_file", "filePath": "uic_2269cd51_filePath", "fileAction": "uic_2269cd51_fileAction", "catalogNotice": "uic_2269cd51_catalogNotice", "entries": "uic_2269cd51_entries", "entry": "uic_2269cd51_entry", "entryName": "uic_2269cd51_entryName", "entryDescription": "uic_2269cd51_entryDescription", "sections": "uic_2269cd51_sections", "section": "uic_2269cd51_section", "sectionName": "uic_2269cd51_sectionName", "sectionText": "uic_2269cd51_sectionText", "sectionNotice": "uic_2269cd51_sectionNotice", "relaySender": "uic_2269cd51_relaySender", "recalls": "uic_2269cd51_recalls", "recall": "uic_2269cd51_recall", "recallLabel": "uic_2269cd51_recallLabel", "recallCounts": "uic_2269cd51_recallCounts" };

// source/ui-chat/client/chat/ContextBody.tsx
var import_jsx_runtime10 = require("react/jsx-runtime");
var MAX_CHARS = 2e4;
var MAX_ENTRIES = 200;
function asRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
function contentRuns(content) {
  const runs = [];
  for (const block of content) {
    if (block.type !== "text") {
      runs.push({ block });
      continue;
    }
    const last = runs[runs.length - 1];
    if (last !== void 0 && "text" in last) last.text += block.text;
    else runs.push({ text: block.text });
  }
  return runs;
}
function unknownBlocks(content) {
  return contentRuns(content).flatMap((run) => "block" in run ? [run.block] : []);
}
function boundedText(text, t) {
  return text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}
${t("json.truncated", { total: text.length })}` : text;
}
function fieldValue(value, t) {
  const text = typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : JSON.stringify(value);
  return boundedText(text, t);
}
function SourceFields({ source, formRendered, t }) {
  const record3 = asRecord(source);
  if (record3 === null) return null;
  const hidden = formRendered ? ["kind", "form"] : ["kind"];
  const rows = Object.entries(record3).filter(([key]) => !hidden.includes(key));
  if (rows.length === 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dl", { className: ContextBody_default.fields, "data-context-fields": true, children: rows.map(([key, value]) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: ContextBody_default.field, children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dt", { className: ContextBody_default.fieldKey, children: key }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dd", { className: ContextBody_default.fieldValue, children: fieldValue(value, t) })
  ] }, key)) });
}
function UnknownBlocks({ blocks, t }) {
  const truncatedLabel = (0, import_react22.useCallback)((total) => t("json.truncated", { total }), [t]);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(import_jsx_runtime10.Fragment, { children: blocks.map((block, index) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
    import_client8.JsonBlock,
    {
      label: t("message.unknownBlock"),
      payload: block,
      truncatedLabel
    },
    index
  )) });
}
function ModelFacingContent({ content, t }) {
  const truncatedLabel = (0, import_react22.useCallback)((total) => t("json.truncated", { total }), [t]);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(import_jsx_runtime10.Fragment, { children: contentRuns(content).map((run, index) => "text" in run ? run.text !== "" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("pre", { className: ContextBody_default.text, "data-context-text": true, children: boundedText(run.text, t) }, index) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
    import_client8.JsonBlock,
    {
      label: t("message.unknownBlock"),
      payload: run.block,
      truncatedLabel
    },
    index
  )) });
}
function OpaqueBody({ content, source, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ModelFacingContent, { content, t }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SourceFields, { source, formRendered: false, t })
  ] });
}
function instructionChanges(source) {
  const record3 = asRecord(source);
  const list = record3 === null ? void 0 : record3["changes"];
  if (!Array.isArray(list)) return null;
  const changes = [];
  const seen = /* @__PURE__ */ new Set();
  for (const entry of list) {
    const change = asRecord(entry);
    if (change === null) return null;
    const path = change["path"];
    if (typeof path !== "string" || path === "") return null;
    const action = change["action"];
    if (action !== "set" && action !== "replace" && action !== "remove") return null;
    const digest = change["digest"];
    if (seen.has(path)) continue;
    seen.add(path);
    changes.push({ action, path, ...typeof digest === "string" ? { digest } : {} });
  }
  return changes.length === 0 ? null : changes;
}
function instructionAction(action, baseline) {
  if (action === "remove") return "message.context.instructions.removed";
  if (baseline) return "message.context.instructions.loaded";
  return action === "set" ? "message.context.instructions.added" : "message.context.instructions.updated";
}
function InstructionsBody({ content, source, t }) {
  const changes = instructionChanges(source);
  if (changes === null) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OpaqueBody, { content, source, t });
  const baseline = asRecord(source)?.["baseline"] === true;
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ul", { className: ContextBody_default.files, "data-context-files": true, children: changes.map((change) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("li", { className: ContextBody_default.file, title: change.digest, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: ContextBody_default.filePath, children: change.path }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: ContextBody_default.fileAction, children: t(instructionAction(change.action, baseline)) })
    ] }, change.path)) }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ModelFacingContent, { content, t })
  ] });
}
function catalogEntries(source) {
  const record3 = asRecord(source);
  const list = record3 === null ? void 0 : record3["entries"];
  if (!Array.isArray(list)) return null;
  const entries = [];
  for (const item of list) {
    const entry = asRecord(item);
    if (entry === null) return null;
    const name = entry["name"];
    const description = entry["description"];
    if (typeof name !== "string" || name === "" || typeof description !== "string") return null;
    entries.push({ name, description });
  }
  return entries;
}
function CatalogBody({ content, source, t }) {
  const entries = catalogEntries(source);
  if (entries === null) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OpaqueBody, { content, source, t });
  const update = asRecord(source)?.["update"] === true;
  const shown = entries.slice(0, MAX_ENTRIES);
  const rest = unknownBlocks(content);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    update && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: ContextBody_default.catalogNotice, "data-context-catalog-update": true, children: t("message.context.catalog.replaced") }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ul", { className: ContextBody_default.entries, "data-context-entries": true, children: shown.map((entry, index) => (
      // Index key: a hand-edited or foreign log may repeat a name, and a
      // duplicate React key would drop a row the model did see.
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("li", { className: ContextBody_default.entry, children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { className: ContextBody_default.entryName, children: entry.name }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: ContextBody_default.entryDescription, children: entry.description })
      ] }, index)
    )) }),
    shown.length < entries.length && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: ContextBody_default.catalogNotice, "data-context-entries-truncated": true, children: t("message.context.catalog.more", { count: entries.length - shown.length }) }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(UnknownBlocks, { blocks: rest, t })
  ] });
}
function snapshotSections(source) {
  const record3 = asRecord(source);
  const list = record3 === null ? void 0 : record3["sections"];
  if (!Array.isArray(list)) return null;
  const sections = [];
  for (const item of list) {
    const section = asRecord(item);
    if (section === null) return null;
    const name = section["name"];
    const text = section["text"];
    if (typeof name !== "string" || name === "" || typeof text !== "string") return null;
    sections.push({ name, text });
  }
  return sections.length === 0 ? null : sections;
}
function SnapshotBody({ content, source, t }) {
  const sections = snapshotSections(source);
  if (sections === null) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OpaqueBody, { content, source, t });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: ContextBody_default.catalogNotice, "data-context-snapshot-supersedes": true, children: t("message.context.snapshot.supersedes") }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dl", { className: ContextBody_default.sections, "data-context-sections": true, children: sections.map((section, index) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: ContextBody_default.section, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dt", { className: ContextBody_default.sectionName, children: section.name }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dd", { className: ContextBody_default.sectionText, children: boundedText(section.text, t) })
    ] }, index)) })
  ] });
}
function SystemSectionsBody({ message, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    message.reset && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: ContextBody_default.catalogNotice, "data-system-reset": true, children: t("message.systemPromptReset") }),
    message.notices.map((notice, index) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: ContextBody_default.catalogNotice, "data-system-notice": true, children: boundedText(notice, t) }, index)),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dl", { className: ContextBody_default.sections, "data-system-sections": true, children: message.changes.map((change) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: ContextBody_default.section, "data-system-section": change.change, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dt", { className: ContextBody_default.sectionName, children: t(`message.systemSection.${change.change}`, { name: change.name }) }),
      change.notices.map((notice, index) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dd", { className: ContextBody_default.sectionNotice, "data-system-notice": true, children: boundedText(notice, t) }, index)),
      change.text !== "" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("dd", { className: ContextBody_default.sectionText, children: boundedText(change.text, t) })
    ] }, change.name)) })
  ] });
}
function NoticeBody({ content, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ModelFacingContent, { content, t });
}
function RelayBody({ content, source, t }) {
  const sender = relaySender(source);
  if (sender === null) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OpaqueBody, { content, source, t });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: ContextBody_default.relaySender, "data-context-relay-sender": true, children: t("message.context.relay.from", { session: sender }) }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ModelFacingContent, { content, t })
  ] });
}
function relaySender(source) {
  const sender = asRecord(source)?.["senderSessionId"];
  return typeof sender === "string" && sender !== "" ? sender : null;
}
function recalledSessions(source) {
  const record3 = asRecord(source);
  const list = record3 === null ? void 0 : record3["references"];
  if (!Array.isArray(list)) return null;
  const sessions = [];
  for (const item of list) {
    const reference = asRecord(item);
    if (reference === null) return null;
    const label = reference["label"];
    const retained = reference["retainedMessages"];
    const omitted = reference["omittedMessages"];
    const truncated = reference["truncated"];
    if (typeof label !== "string" || label === "" || typeof retained !== "number" || typeof omitted !== "number" || typeof truncated !== "boolean") return null;
    sessions.push({ label, retained, omitted, truncated });
  }
  return sessions.length === 0 ? null : sessions;
}
function RecallBody({ content, source, t }) {
  const sessions = recalledSessions(source);
  if (sessions === null) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OpaqueBody, { content, source, t });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ul", { className: ContextBody_default.recalls, "data-context-recalls": true, children: sessions.map((session, index) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("li", { className: ContextBody_default.recall, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: ContextBody_default.recallLabel, children: session.label }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: ContextBody_default.recallCounts, children: t("message.context.recall.counts", {
        retained: session.retained,
        omitted: session.omitted
      }) }),
      session.truncated && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: ContextBody_default.recallCounts, children: t("message.context.recall.truncated") })
    ] }, index)) }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ModelFacingContent, { content, t })
  ] });
}
function noticeSummary(source) {
  const summary = asRecord(source)?.["summary"];
  return typeof summary === "string" && summary !== "" ? summary : null;
}
function contextBody(form, props) {
  const opaque = { rendered: null, summary: null, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OpaqueBody, { ...props }) };
  switch (form) {
    case "instructions":
      return instructionChanges(props.source) === null ? opaque : { rendered: "instructions", summary: null, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(InstructionsBody, { ...props }) };
    case "catalog":
      return catalogEntries(props.source) === null ? opaque : { rendered: "catalog", summary: null, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(CatalogBody, { ...props }) };
    case "snapshot":
      return snapshotSections(props.source) === null ? opaque : { rendered: "snapshot", summary: null, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SnapshotBody, { ...props }) };
    case "notice": {
      const summary = noticeSummary(props.source);
      return summary === null ? opaque : { rendered: "notice", summary, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NoticeBody, { ...props }) };
    }
    case "relay":
      return relaySender(props.source) === null ? opaque : { rendered: "relay", summary: null, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(RelayBody, { ...props }) };
    case "recall":
      return recalledSessions(props.source) === null ? opaque : { rendered: "recall", summary: null, body: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(RecallBody, { ...props }) };
    case null:
      return opaque;
    /* v8 ignore next 4 -- closed-union backstop; the compiler rejects a new
    KnownContextForm here rather than letting it degrade to opaque silently. */
    default: {
      const unreachable = form;
      throw new Error(`unreachable context form: ${String(unreachable)}`);
    }
  }
}

var ContextInjectionRow_default = { "root": "uic_a7810207_root", "chevron": "uic_a7810207_chevron", "sep": "uic_a7810207_sep", "source": "uic_a7810207_source", "summary": "uic_a7810207_summary", "body": "uic_a7810207_body", "toolChanges": "uic_a7810207_toolChanges" };

// source/ui-chat/client/chat/ContextInjectionRow.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
function ContextInjectionRow({ content, source, producer, form, t }) {
  const [open, setOpen] = (0, import_react23.useState)(false);
  const toggleOpen = (0, import_react23.useCallback)(() => {
    setOpen((value) => !value);
  }, []);
  const { rendered, summary, body } = contextBody(form, { content, source, t });
  const toolBlocks = content.length > 0 && content.every((block) => block.type === "tool-addition" || block.type === "tool-removal") ? content : void 0;
  const added = toolBlocks?.flatMap((block) => block.type === "tool-addition" ? [block.toolName] : []) ?? [];
  const removed = toolBlocks?.flatMap((block) => block.type === "tool-removal" ? [block.toolName] : []) ?? [];
  const single = toolBlocks?.length === 1 ? toolBlocks[0] : void 0;
  const toolSummary = toolBlocks === void 0 || single !== void 0 ? null : added.length > 0 && removed.length > 0 ? t("message.toolsChanged", { added: added.length, removed: removed.length }) : added.length > 0 ? t("message.toolsAddedCount", { count: added.length }) : t("message.toolsRemovedCount", { count: removed.length });
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
    import_client9.DisclosureRow,
    {
      className: ContextInjectionRow_default.root,
      icon: toolBlocks !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(import_client9.IconBrowseOutlineRegular, { size: 14 }) : producer.role === "recall" ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { "data-context-recall-icon": true, children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(import_client9.ReferenceIconRegular, { kind: "session" }) }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(import_client9.IconContextInjectionOutlineRegular, { size: 14 }),
      chevronClassName: ContextInjectionRow_default.chevron,
      title: single !== void 0 ? t(single.type === "tool-addition" ? "message.toolAdded" : "message.toolRemoved", { name: single.toolName }) : t(toolBlocks !== void 0 ? "message.toolsUpdated" : producer.role === "recall" ? "message.contextRecall" : "message.contextInjection"),
      collapsedContent: toolSummary !== null ? /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: ContextInjectionRow_default.sep, "aria-hidden": true }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: ContextInjectionRow_default.summary, children: toolSummary })
      ] }) : toolBlocks !== void 0 || producer.label === null ? void 0 : (
        /* ToolRow's separator shape: an aria-hidden dot, so the accessible name
           stays the two readable parts and the two disclosure rows expose one
           name shape. A source that names no producer drops the dot with it. */
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: ContextInjectionRow_default.sep, "aria-hidden": true }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: ContextInjectionRow_default.source, "data-context-source": true, children: producer.label }),
          summary !== null && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: ContextInjectionRow_default.sep, "aria-hidden": true }),
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: ContextInjectionRow_default.summary, "data-context-summary": true, children: summary })
          ] })
        ] })
      ),
      keepContentWhenOpen: true,
      open: open && single === void 0,
      expandable: single === void 0,
      expandOnRowClick: true,
      onToggle: toggleOpen,
      children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: ContextInjectionRow_default.body, "data-context-injection-body": true, "data-context-form": rendered ?? void 0, children: toolBlocks === void 0 ? body : /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: ContextInjectionRow_default.toolChanges, children: [
        added.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: t("message.toolsAdded", { names: added.join(", ") }) }),
        removed.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: t("message.toolsRemoved", { names: removed.join(", ") }) })
      ] }) })
    }
  );
}

// source/ui-chat/client/chat/MessageIconActions.tsx
var import_react25 = require("react");
var import_client10 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/message-chrome.ts
var LIVE_RUN_CLOCK_INTERVAL_MS = 1e3;
function pad2(n) {
  return String(n).padStart(2, "0");
}
function startOfLocalDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function msUntilNextLocalMidnight(ms) {
  const next = new Date(ms);
  next.setHours(24, 0, 0, 0);
  return Math.max(next.getTime() - ms, 1);
}
function formatRunDuration(ms, t) {
  const total = Math.max(0, Math.floor(ms / 1e3));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = total % 60;
  const parts = [];
  if (hours > 0) parts.push({ text: String(hours), numeric: true }, { text: t("duration.hourUnit"), numeric: false });
  if (total >= 60) parts.push({ text: String(minutes), numeric: true }, { text: t("duration.minuteUnit"), numeric: false });
  parts.push({ text: String(seconds), numeric: true }, { text: t("duration.secondUnit"), numeric: false });
  return parts;
}
function formatTokensPerSecond(tps) {
  const clamped = Math.max(0, tps);
  return clamped >= 10 ? String(Math.round(clamped)) : String(Math.round(clamped * 10) / 10);
}
function formatMessageClock(time, t, now = Date.now()) {
  const d = new Date(time);
  const n = new Date(now);
  const clock = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()) {
    return clock;
  }
  const params = { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  const md = d.getFullYear() === n.getFullYear() ? t("clock.md", params) : t("clock.ymd", params);
  return `${md} ${clock}`;
}

// source/ui-chat/client/chat/use-calendar-day.ts
var import_react24 = require("react");
function useCalendarDay() {
  const [day, setDay] = (0, import_react24.useState)(() => startOfLocalDay(Date.now()));
  (0, import_react24.useEffect)(() => {
    let timer;
    const arm = () => {
      const now = Date.now();
      setDay(startOfLocalDay(now));
      timer = setTimeout(arm, msUntilNextLocalMidnight(now));
    };
    timer = setTimeout(arm, msUntilNextLocalMidnight(Date.now()));
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return day;
}

var MessageIconActions_default = { "actions": "uic_f20d57cf_actions", "timeStart": "uic_f20d57cf_timeStart", "timeEnd": "uic_f20d57cf_timeEnd", "endInfo": "uic_f20d57cf_endInfo", "action": "uic_f20d57cf_action", "visuallyHidden": "uic_f20d57cf_visuallyHidden" };

// source/ui-chat/client/chat/MessageIconActions.tsx
var import_jsx_runtime12 = require("react/jsx-runtime");
function MessageIconActions({
  text,
  time,
  clock,
  onBranch,
  branchUnavailable = false,
  className,
  extraActions,
  usageAction,
  t
}) {
  const day = useCalendarDay();
  const reasonId = (0, import_react25.useId)();
  const { copied, onCopy } = (0, import_client10.useClipboardCopy)(text);
  const clockEl = time === void 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: clock === "start" ? MessageIconActions_default.timeStart : MessageIconActions_default.timeEnd, children: formatMessageClock(time, t, day) });
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: className === void 0 ? MessageIconActions_default.actions : `${MessageIconActions_default.actions} ${className}`, "data-clock": clock, children: [
    clock === "start" ? clockEl : null,
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_client10.Tooltip, { label: copied ? t("copied") : t("copy"), side: "bottom", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("button", { type: "button", className: MessageIconActions_default.action, "aria-label": copied ? t("copied") : t("copy"), onClick: onCopy, children: copied ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_client10.IconCheckOutlineRegular, {}) : /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_client10.IconCopyOutlineRegular, {}) }) }),
    extraActions,
    onBranch !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_client10.Tooltip, { label: branchUnavailable ? t("message.branchUnavailable") : t("message.branch"), side: "bottom", openOnClick: branchUnavailable, children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      "button",
      {
        type: "button",
        className: MessageIconActions_default.action,
        "aria-label": t("message.branch"),
        "aria-disabled": branchUnavailable || void 0,
        "aria-describedby": branchUnavailable ? reasonId : void 0,
        "data-unavailable": branchUnavailable || void 0,
        onClick: branchUnavailable ? void 0 : onBranch,
        children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_client10.IconBranchOutlineRegular, {})
      }
    ) }),
    onBranch !== void 0 && branchUnavailable && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { id: reasonId, className: MessageIconActions_default.visuallyHidden, children: t("message.branchUnavailable") }),
    clock === "end" ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: MessageIconActions_default.endInfo, children: [
      usageAction,
      clockEl
    ] }) : usageAction
  ] });
}

// source/ui-chat/client/chat/MessageItem.tsx
var import_jsx_runtime13 = require("react/jsx-runtime");
var EMPTY_TEXT_FACTS = {};
function contentParts(content) {
  const texts = [];
  const attachments = [];
  const rest = [];
  for (const block of content) {
    const b = block;
    if (b.type === "text" && typeof b.text === "string") texts.push(b.text);
    else if (b.type === "image" && b.attachment !== void 0) {
      attachments.push({ type: "image", image: { attachment: b.attachment } });
    } else if (b.type === "file" && b.attachment !== void 0) {
      attachments.push({ type: "file", file: b.attachment });
    } else rest.push(block);
  }
  return { text: texts.join(""), attachments, rest };
}
function retrySeconds(milliseconds) {
  return Math.max(1, Math.ceil(milliseconds / 1e3));
}
function failureMessage(message, code, t) {
  if (code === "ACCOUNT_SIGNED_OUT") return t("message.failure.accountSignedOut");
  if (code === "INTERRUPTED") return t("message.failure.interrupted");
  if (code === "ACCOUNT_SIGN_IN_REQUIRED") return t("message.failure.accountSignInRequired");
  if (code === "QUOTA" || code === "ACCOUNT_QUOTA") return t("message.failure.quota");
  return code === "AUTH" ? t("message.failure.auth") : message;
}
function retryIcon(node, failed) {
  if (node.failure.code === "EMPTY_RESPONSE") return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.IconWarningOutlineRegular, {});
  return failed ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.IconWifiOffOutlineRegular, {}) : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.IconWifiOutlineRegular, {});
}
function ModelRetryItem({ node, active, inFlight, failed, grouped, inspect, t }) {
  const [open, setOpen] = (0, import_react26.useState)(false);
  const toggle = (0, import_react26.useCallback)(() => {
    setOpen((value) => !value);
  }, []);
  const deadline = (0, import_react26.useMemo)(() => Date.now() + node.delayMs, [node.delayMs, node.seq]);
  const scheduledSeconds = retrySeconds(node.delayMs);
  const maximum = node.mode === "normal" ? node.maxRetries : "\u221E";
  const [countdown, setCountdown] = (0, import_react26.useState)(() => ({
    deadline,
    seconds: retrySeconds(deadline - Date.now())
  }));
  const remainingSeconds = countdown.deadline === deadline ? countdown.seconds : retrySeconds(deadline - Date.now());
  (0, import_react26.useEffect)(() => {
    if (!active) return;
    const updateCountdown = () => {
      const next = retrySeconds(deadline - Date.now());
      setCountdown((current) => current.deadline === deadline && current.seconds === next ? current : { deadline, seconds: next });
      return next;
    };
    if (updateCountdown() === 1) return;
    const timer = window.setInterval(() => {
      if (updateCountdown() === 1) window.clearInterval(timer);
    }, 250);
    return () => {
      window.clearInterval(timer);
    };
  }, [active, deadline]);
  const retrying = active || inFlight;
  const label = retrying ? t("message.retry.active") : node.retryState === "cancelled" ? t("message.retry.cancelled") : node.retryState === "started" ? t("message.retry.started") : t("message.retry.scheduled");
  const seconds = active ? remainingSeconds : scheduledSeconds;
  const status = t("message.retry.status", { label, retry: node.retry, maximum, seconds });
  const title = t("message.retry.title", { label, retry: node.retry, maximum });
  const remaining = t("message.retry.countdown", { seconds });
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
    "div",
    {
      className: grouped ? MessageItem_default.retryBesideGroups : void 0,
      "data-retry-row": true,
      "data-inspect-scope": true,
      "data-active": retrying || void 0,
      "data-failed": failed || void 0,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: accessibility_default.visuallyHidden, role: "status", "aria-atomic": "true", children: status }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
          import_client11.DisclosureRow,
          {
            icon: retryIcon(node, failed),
            title,
            rowClassName: MessageItem_default.retryRow,
            leadingClassName: MessageItem_default.retryLeading,
            titleClassName: MessageItem_default.retryTitle,
            running: retrying,
            open,
            expandable: true,
            expandOnRowClick: true,
            keepContentWhenOpen: true,
            onToggle: toggle,
            collapsedContent: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.retrySeparator, "data-shimmer-decoration": true, "aria-hidden": true }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.retryProgress, children: remaining })
            ] }),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: MessageItem_default.retryDetails, children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.retryDetailLabel, children: t("message.retry.delay") }),
                  t("duration.milliseconds", { milliseconds: Math.round(node.delayMs) })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.retryDetailLabel, children: t("message.retry.failure") }),
                  failureMessage(node.failure.message, node.failure.code, t)
                ] })
              ] }),
              inspect !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.InspectButton, { label: t("message.retry.inspect"), onClick: inspect })
            ]
          }
        )
      ]
    }
  );
}
function TurnErrorItem({ node, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: MessageItem_default.turnErrorRow, role: "status", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.StateDot, { state: "error", className: MessageItem_default.turnErrorDot }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: MessageItem_default.turnErrorCopy, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.turnErrorTitle, children: node.code === "ACCOUNT_SIGNED_OUT" || node.code === "INTERRUPTED" ? t("message.taskStopped") : t("message.turnError") }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.turnErrorMessage, children: failureMessage(node.message, node.code, t) })
    ] }),
    node.code !== void 0 && node.code !== "INTERRUPTED" && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { className: MessageItem_default.turnErrorCode, children: node.code })
  ] });
}
function TurnMaxTokensItem({ t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: MessageItem_default.turnErrorRow, role: "status", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.StateDot, { state: "warning", className: MessageItem_default.turnErrorDot }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: MessageItem_default.turnErrorCopy, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.maxTokensTitle, children: t("message.maxTokens") }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.turnErrorMessage, children: t("message.maxTokens.hint") })
    ] })
  ] });
}
var UNDECORATED_ROW = { kind: "user", data: { source: null } };
var NO_MESSAGE_SOURCE = () => null;
function UserStyleBubble({
  node,
  renderSlotChain,
  content,
  loadImage,
  renderFactorySlot,
  actions,
  pending = false,
  echo = false,
  referenceLabels,
  skillNames,
  previewAttachments,
  facts: inputFacts = EMPTY_TEXT_FACTS,
  interactive = false
}) {
  const parts = (0, import_react26.useMemo)(() => contentParts(content), [content]);
  const prepared = (0, import_react26.useMemo)(() => ({
    text: parts.text,
    attachments: previewAttachments ?? parts.attachments,
    extraBlocks: parts.rest,
    ...referenceLabels === void 0 ? {} : { referenceLabels }
  }), [parts, previewAttachments, referenceLabels]);
  const facts = (0, import_react26.useMemo)(() => ({
    ...inputFacts,
    ...referenceLabels === void 0 ? {} : { sessionLabels: referenceLabels },
    ...skillNames === void 0 ? {} : { skillNames }
  }), [inputFacts, referenceLabels, skillNames]);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
    "div",
    {
      className: MessageItem_default.userRow,
      "data-pending-steering": pending || void 0,
      "data-submission-echo": echo || void 0,
      children: [
        renderSlotChain("conversation.chat.user.before", { source: node.data.source, kind: node.kind }, { fallback: null }),
        renderFactorySlot("conversation.chat.user.content", {
          content: prepared,
          loadImage,
          facts,
          interactive
        }),
        actions?.(prepared.text)
      ]
    }
  );
}
function PendingSteeringBubble({ content, loadImage, renderFactorySlot, t }) {
  const renderActions = (0, import_react26.useCallback)((text) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    MessageIconActions,
    {
      text,
      clock: "start",
      className: MessageItem_default.actions,
      t
    }
  ), [t]);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    UserStyleBubble,
    {
      node: UNDECORATED_ROW,
      renderSlotChain: NO_MESSAGE_SOURCE,
      content,
      renderFactorySlot,
      loadImage,
      pending: true,
      actions: renderActions
    }
  );
}
function PendingSubmissionBubble({ submission, loadImage, renderFactorySlot, t }) {
  const content = (0, import_react26.useMemo)(
    () => submission.text === "" ? [] : [{ type: "text", text: submission.text }],
    [submission.text]
  );
  const previewAttachments = (0, import_react26.useMemo)(
    () => submission.attachments.map((attachment) => attachment.type === "image" ? {
      type: "image",
      image: {
        preview: {
          url: attachment.value.previewUrl,
          ...attachment.value.name === void 0 ? {} : { name: attachment.value.name },
          ...attachment.value.width === void 0 ? {} : { width: attachment.value.width },
          ...attachment.value.height === void 0 ? {} : { height: attachment.value.height }
        }
      }
    } : { type: "file", file: attachment.value }),
    [submission.attachments]
  );
  const renderActions = (0, import_react26.useCallback)((text) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    MessageIconActions,
    {
      text,
      time: submission.time,
      clock: "start",
      className: MessageItem_default.actions,
      t
    }
  ), [submission.time, t]);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    UserStyleBubble,
    {
      node: UNDECORATED_ROW,
      renderSlotChain: NO_MESSAGE_SOURCE,
      content,
      previewAttachments,
      renderFactorySlot,
      loadImage,
      pending: submission.placement === "steering",
      echo: true,
      actions: renderActions
    }
  );
}
var UserMessageNodeView = (0, import_react26.memo)(function UserMessageNodeView2({
  node,
  renderFactorySlot,
  loadImage,
  renderSlotChain,
  renderSlot,
  t
}) {
  const data = node.data;
  const userActions = node.kind === "user" && data.messageId !== void 0 ? renderSlot("conversation.chat.user-actions", { messageId: data.messageId }) : null;
  const renderActions = (0, import_react26.useCallback)((text) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    MessageIconActions,
    {
      text,
      time: data.time,
      clock: "start",
      className: MessageItem_default.actions,
      extraActions: userActions,
      t
    }
  ), [data.time, t, userActions]);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    UserStyleBubble,
    {
      node,
      renderSlotChain,
      content: data.content,
      interactive: true,
      renderFactorySlot,
      loadImage,
      ...data.referenceLabels === void 0 ? {} : { referenceLabels: data.referenceLabels },
      ...data.skillNames === void 0 ? {} : { skillNames: data.skillNames },
      actions: renderActions
    }
  );
});
var ContextMessageNodeView = (0, import_react26.memo)(function ContextMessageNodeView2({ node, t }) {
  const data = node.data;
  if (isResidentDegradedSource(data.source)) {
    return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(ResidentDegradedNotice, { node, t });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    ContextInjectionRow,
    {
      content: data.content,
      source: data.source,
      producer: data.producer,
      form: data.form,
      t
    }
  );
});
var CompactionNodeView = (0, import_react26.memo)(function CompactionNodeView2({
  node,
  openCompaction,
  useCompactionPreview,
  t
}) {
  const available2 = useCompactionPreview((value) => value);
  const data = node.data;
  if (data.kind === "compaction-progress") {
    const title = t("message.compaction.commandTitle");
    if (data.status === "running") return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(CommandStatusRow, { title, state: "running", summary: t("message.compaction.running"), body: null, t });
    const error = data.status === "interrupted" ? t("message.taskStopped") : data.error;
    return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
      CommandStatusRow,
      {
        title,
        state: error === void 0 ? "ok" : "error",
        summary: error ?? t("command.done"),
        body: error?.includes("\n") ? error : null,
        t
      }
    );
  }
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(CompactionItem, { node: data, openCompaction: available2 ? openCompaction : void 0, t });
});
var InheritedHistoryNodeView = (0, import_react26.memo)(function InheritedHistoryNodeView2({ sessionId, useSessions, t }) {
  const origin = useSessions((s) => s.byId[sessionId]?.origin);
  if (origin === "rewind") return null;
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: MessageItem_default.inheritedHistoryRow, role: "separator", "aria-label": t("message.inheritedHistory"), children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.inheritedHistoryLine, "aria-hidden": true }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: MessageItem_default.inheritedHistoryCaption, "aria-hidden": true, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_client11.IconBranchOutlineRegular, { className: MessageItem_default.inheritedHistoryIcon }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.inheritedHistoryLabel, children: t("message.inheritedHistory") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: MessageItem_default.inheritedHistoryLine, "aria-hidden": true })
  ] });
});
var RetryNodeView = (0, import_react26.memo)(function RetryNodeView2({ node, inspectRequest, stepRunsGrouped: stepRunsGrouped2, t }) {
  const { current, failed, inFlight } = node.data;
  const inspect = (0, import_react26.useMemo)(() => inspectRequest === void 0 ? void 0 : () => {
    inspectRequest(current.turn, current.step);
  }, [inspectRequest, current.turn, current.step]);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(ModelRetryItem, { node: current, active: current.retryState === "scheduled", inFlight, failed, grouped: stepRunsGrouped2 === true, inspect, t });
});
var TurnErrorNodeView = (0, import_react26.memo)(function TurnErrorNodeView2({ node, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(TurnErrorItem, { node: node.data, t });
});
var TurnMaxTokensNodeView = (0, import_react26.memo)(function TurnMaxTokensNodeView2({ t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(TurnMaxTokensItem, { t });
});
var UnknownNodeView = (0, import_react26.memo)(function UnknownNodeView2({ node, t }) {
  const data = node.data;
  const truncatedLabel = (0, import_react26.useCallback)((total) => t("json.truncated", { total }), [t]);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: MessageItem_default.contextRow, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    import_client11.JsonBlock,
    {
      label: t("message.unknownSurface", { type: data.type }),
      payload: data.data,
      truncatedLabel
    }
  ) });
});

// source/ui-chat/client/chat/RunningStatus.tsx
var import_react27 = require("react");
var import_client12 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/RunningWhaleTail.tsx
var import_jsx_runtime14 = require("react/jsx-runtime");
var REST_PATH = "M8.844 13.742C8.967 12.328 8.45 10.4 8.45 9.65C8.45 8.94 8.88 8.43 9.6 8.43C11.285 8.43 12.106 8.281 12.685 8.104C13.71 7.791 14.585 6.768 15.055 5.945C15.137 5.803 14.99 5.641 14.829 5.671C13.829 5.86 12.828 5.376 11.827 4.978C10.659 4.514 9.491 4.707 8.935 4.876C8.805 4.915 8.658 4.819 8.636 4.686C8.468 3.643 7.405 2.615 5.498 2.238C4.54 2.048 3.748 1.574 3.347 1.202C3.252 1.113 3.088 1.125 3.03 1.242C2.628 2.059 2.168 3.82 5.248 6.115C5.82 6.494 6.31 6.785 6.574 7.637C6.72 8.104 6.157 9.168 6.061 9.368C5.157 11.27 5.089 12.19 4.926 13.742";
function RunningWhaleTail() {
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: ChatView_default.runningIcon, "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: ChatView_default.runningWhaleAnimated }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("svg", { className: ChatView_default.runningWhaleStill, width: "100%", height: "100%", viewBox: "0 0 16 16", fill: "none", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("path", { d: REST_PATH, stroke: "currentColor", strokeWidth: 1 }) })
  ] });
}

// source/ui-chat/client/chat/RunningStatus.tsx
var import_jsx_runtime15 = require("react/jsx-runtime");
var RunningStatus = (0, import_react27.memo)(function RunningStatus2({ startTime, paused, holding = false, t }) {
  const [now, setNow] = (0, import_react27.useState)(Date.now);
  (0, import_react27.useEffect)(() => {
    if (startTime === void 0 || paused || holding) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
    }, LIVE_RUN_CLOCK_INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [startTime, paused, holding]);
  const label = startTime === void 0 ? t("chat.deepDiving") : t("chat.deepDivingFor", {
    duration: formatRunDuration(Math.max(1e3, now - startTime), t).map((part) => part.text).join("")
  });
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: ChatView_default.running, "data-chat-running": true, "data-holding": holding ? "" : void 0, "aria-hidden": holding || void 0, children: [
    holding ? null : /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: accessibility_default.visuallyHidden, role: "status", "aria-live": "polite", "aria-atomic": "true", children: t("chat.deepDiving") }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: ChatView_default.runningDivider, "aria-hidden": "true" }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: ChatView_default.runningContent, children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(RunningWhaleTail, {}),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(import_client12.TextShimmer, { active: !holding, className: ChatView_default.runningText, children: label })
    ] })
  ] });
});

// source/ui-chat/client/chat/ChatFlow.tsx
var import_jsx_runtime16 = require("react/jsx-runtime");
var import_react29 = require("react");
function isLocalSubmission(item) {
  return "requestId" in item;
}
function isTranscriptEcho(item) {
  return isLocalSubmission(item) && item.placement === "transcript";
}
var ChatFlow = (0, import_react28.memo)(function ChatFlow2({
  entries,
  pendingInputs,
  lastInputTurn,
  deferCollapse,
  useSession,
  useChat,
  useChatNode,
  useChatNodeBottom,
  useChatNodeProcess,
  useChatGroup,
  usePresentation,
  useConnectionState,
  useStore,
  actions,
  renderSlot,
  renderFactorySlot,
  t,
  useGroupAction,
  useGroupHeaderAction,
  cwd,
  openFile,
  inspectCall,
  inspectRequest,
  forkAt,
  loadImage
}) {
  const nodeStore = useChat((snapshot2) => snapshot2.nodes);
  const residentMode = usePresentation((policy) => policy.residentProcess);
  const sessionEnabled = useResidentNodeGate(nodeStore);
  const running = useSession((snapshot2) => snapshot2.running);
  const disconnected = useConnectionState((state) => state === "disconnected" || state === "connecting");
  const latestTurnAnchor = useChat((snapshot2) => snapshot2.navigation.items().at(-1)?.anchorKey);
  const runningStartTime = useChatNode(latestTurnAnchor ?? "", (node2) => {
    const location = node2?.location;
    return location?.kind === "turn" || location?.kind === "step" ? location.turn.status === "open" ? location.turn.start?.time : void 0 : void 0;
  });
  const latestTurnOpen = useChatNode(latestTurnAnchor ?? "", (node2) => {
    const location = node2?.location;
    return (location?.kind === "turn" || location?.kind === "step") && location.turn.status === "open";
  });
  const holding = !running && latestTurnOpen;
  const seatProps = {
    nodeStore,
    useChatNode,
    useChatNodeBottom,
    useChatNodeProcess,
    usePresentation,
    useStore,
    actions,
    renderSlot,
    t,
    useGroupAction,
    deferCollapse,
    cwd,
    openFile,
    inspectCall,
    inspectRequest,
    forkAt,
    loadImage
  };
  useChatNodeProcess(latestTurnAnchor ?? "");
  const turnForEntry = (entry) => {
    const anchor = flowEntryAnchorKey(entry) ?? entry.key;
    const node2 = nodeStore.get(anchor);
    if (node2 === void 0) return void 0;
    const location = node2.location;
    if (location?.kind === "turn" || location?.kind === "step") return location.turn.turn;
    return node2.kind === "assistant-step" ? node2.data.turn : void 0;
  };
  const entryMeta = (0, import_react28.useMemo)(() => {
    const triggerIndex = collectTriggerNodes(nodeStore);
    const roundsByTurn = /* @__PURE__ */ new Map();
    const firstAnchorByRound = /* @__PURE__ */ new Map();
    const infos = entries.map((entry) => {
      const anchorKey = flowEntryAnchorKey(entry) ?? entry.key;
      const node2 = nodeStore.get(anchorKey);
      if (node2?.kind === "resident-entry") return { skip: true, showHeader: false, showFooter: false };
      const step = flowEntryStep(nodeStore, entry);
      const location = node2?.location;
      const turn = location?.kind === "turn" || location?.kind === "step" ? location.turn.turn : node2?.kind === "assistant-step" ? node2.data.turn : void 0;
      if (turn === void 0 || node2 === void 0) return { skip: false, showHeader: false, showFooter: false };
      const residentData = nodeStore.process(anchorKey)?.resident;
      const turnEnabled = sessionEnabled || residentData?.forced === true;
      if (residentData === void 0 || !residentData.hasProcess || !turnEnabled || !residentPresentationActive(residentData, residentMode)) {
        return { skip: false, showHeader: false, showFooter: false, ...turn === void 0 ? {} : { turn } };
      }
      let rounds = roundsByTurn.get(turn);
      if (rounds === void 0) {
        rounds = deriveInternalRounds(residentData, triggerIndex.get(turn) ?? []);
        roundsByTurn.set(turn, rounds);
      }
      const isGroup = entry.kind === "group";
      const anchorSourceKind = node2.data?.source?.kind;
      const contextAnchoredGroup = isGroup && node2.kind === "context" && !isTriggerSourceKind(anchorSourceKind);
      let round = step === void 0 ? void 0 : rounds.find((candidate) => step >= candidate.firstStep && step <= candidate.lastStep);
      const roundHasProcessContent = round !== void 0 && (round.thoughtCount > 0 || round.toolCallCount > 0);
      if (round === void 0 && contextAnchoredGroup) {
        round = rounds.find((candidate) => candidate.phase === "running" && (candidate.thoughtCount > 0 || candidate.toolCallCount > 0));
      }
      const processRound = round !== void 0 && (round.thoughtCount > 0 || round.toolCallCount > 0);
      const excluded = isGroup ? contextAnchoredGroup && !(roundHasProcessContent || processRound) : node2.kind === "user" || node2.kind === "steering" || node2.kind === "resident-process" || node2.kind === "resident-entry" || node2.kind === "turn-process" || node2.kind === "turn-tail" || node2.kind === "turn-error" || node2.kind === "turn-max-tokens" || node2.kind === "inherited-history" || node2.kind === "context" && !isTriggerSourceKind(anchorSourceKind) || node2.kind === "assistant-step" && entry.groupPart === "response" && residentData.finalStep === step;
      if (round === void 0 || excluded) return { skip: false, showHeader: false, showFooter: false, turn };
      return {
        skip: false,
        turn,
        round,
        showHeader: false,
        showFooter: false,
        roundAnchorKey: anchorKey
      };
    });
    infos.forEach((info, index) => {
      if (info.round === void 0) return;
      if (!firstAnchorByRound.has(info.round.id)) firstAnchorByRound.set(info.round.id, info.roundAnchorKey ?? entries[index].key);
    });
    return infos;
  }, [entries, nodeStore, residentMode, sessionEnabled]);
  const togglePlan = (0, import_react28.useMemo)(() => {
    const residentByTurn = /* @__PURE__ */ new Map();
    for (const entry of entries) {
      const anchor = flowEntryAnchorKey(entry) ?? entry.key;
      const resident = nodeStore.process(anchor)?.resident;
      const turn = turnForEntry(entry);
      if (resident !== void 0 && turn !== void 0) residentByTurn.set(turn, resident);
    }
    const plans = /* @__PURE__ */ new Map();
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      if (entry.kind !== "node") continue;
      const node2 = nodeStore.get(entry.key);
      if (node2 === void 0) continue;
      const turn = turnForEntry(entry);
      if (turn === void 0) continue;
      const resident = residentByTurn.get(turn) ?? nodeStore.process(flowEntryAnchorKey(entry) ?? entry.key)?.resident;
      let plan = plans.get(turn);
      if (plan === void 0) {
        plan = { toggleIndex: null, finalIndex: null, active: false };
        plans.set(turn, plan);
      }
      if (resident === void 0) continue;
      const active = (sessionEnabled || resident.forced === true) && resident.hasProcess === true && residentPresentationActive(resident, residentMode);
      if (active) plan.active = true;
      if (active && node2.kind === "resident-process" && plan.toggleIndex === null) plan.toggleIndex = index;
      if (active && node2.kind === "assistant-step" && entry.groupPart === "response") {
        const step = flowEntryStep(nodeStore, entry);
        if (resident.finalStep !== null && resident.finalStep !== void 0 && step === resident.finalStep) plan.finalIndex = index;
      }
    }
    return plans;
  }, [entries, nodeStore, residentMode, sessionEnabled]);
  const renderEntry = (entry, roundRef, eventsMode) => {
    switch (entry.kind) {
      case "node":
        return [/* @__PURE__ */ (0, import_react29.createElement)(
          ChatNodeSeat,
          {
            ...seatProps,
            key: chatRenderKey(entry),
            nodeKey: entry.key,
            internalRound: roundRef,
            ...entry.groupPart === void 0 ? {} : { groupPart: entry.groupPart }
          }
        )];
      case "group":
        return [/* @__PURE__ */ (0, import_react29.createElement)(
          ChatGroupSeat,
          {
            ...seatProps,
            key: chatRenderKey(entry),
            groupKey: entry.key,
            internalRound: roundRef,
            residentRoundEvents: eventsMode,
            useChatGroup,
            useGroupHeaderAction
          }
        )];
      default:
        return assertNever(entry);
    }
  };
  const membersByRound = /* @__PURE__ */ new Map();
  const firstIndexByRound = /* @__PURE__ */ new Map();
  for (let index = 0; index < entries.length; index += 1) {
    const info = entryMeta[index];
    if (info === void 0 || info.skip || info.round === void 0) continue;
    const id = info.round.id;
    const list = membersByRound.get(id);
    if (list === void 0) {
      membersByRound.set(id, [{ index, entry: entries[index], info }]);
      firstIndexByRound.set(id, index);
    } else list.push({ index, entry: entries[index], info });
  }
  const items = [];
  const seenToggles = /* @__PURE__ */ new Set();
  const memberRoundIds = /* @__PURE__ */ new Set();
  for (const info of entryMeta) if (info.round !== void 0) memberRoundIds.add(info.round.id);
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const info = entryMeta[index] ?? { skip: false, round: void 0, showHeader: false, showFooter: false };
    if (info.skip) continue;
    const entryTurn = info.turn ?? turnForEntry(entry);
    const plan = entryTurn !== void 0 ? togglePlan.get(entryTurn) : void 0;
    if (info.round !== void 0) {
      if (firstIndexByRound.get(info.round.id) !== index) continue;
      const round = info.round;
      const members = membersByRound.get(round.id) ?? [];
      const roundRef = { id: round.id, turn: round.turn, index: round.index };
      const processRows = [];
      const outputRows = [];
      for (const member of members) {
        const elements = renderEntry(member.entry, roundRef, true);
        const node2 = member.entry.kind === "node" ? nodeStore.get(member.entry.key) : void 0;
        const isVisibleOutput = member.entry.kind === "node" && member.entry.groupPart === "response" && node2?.kind === "assistant-step";
        if (isVisibleOutput) outputRows.push(...elements);
        else processRows.push(...elements);
      }
      const anchorKey = members[0]?.info.roundAnchorKey ?? members[0]?.entry.key ?? round.id;
      items.push({
        role: "row",
        turn: round.turn,
        elements: [/* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
          ResidentRoundBlock,
          {
            round,
            anchorKey,
            processRows,
            outputRows,
            useChatNodeProcess,
            usePresentation,
            useStore,
            actions,
            useGroupAction,
            t
          },
          `round-block:${round.id}`
        )]
      });
      continue;
    }
    if (plan?.active && entryTurn !== void 0 && entry.kind === "node" && nodeStore.get(entry.key)?.kind === "resident-process") {
      if (seenToggles.has(entryTurn)) continue;
      seenToggles.add(entryTurn);
      const toggleAnchorKey = flowEntryAnchorKey(entry) ?? entry.key;
      const toggleResident = nodeStore.process(toggleAnchorKey)?.resident;
      if (toggleResident !== void 0 && toggleResident.hasProcess) {
        const triggers = collectTriggerNodes(nodeStore).get(entryTurn) ?? [];
        for (const round of deriveInternalRounds(toggleResident, triggers)) {
          if (memberRoundIds.has(round.id)) continue;
          items.push({
            role: "row",
            turn: entryTurn,
            elements: [/* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
              ResidentRoundBlock,
              {
                round,
                anchorKey: toggleAnchorKey,
                processRows: [],
                outputRows: [],
                useChatNodeProcess,
                usePresentation,
                useStore,
                actions,
                useGroupAction,
                t
              },
              `round-block:${round.id}`
            )]
          });
        }
      }
      items.push({ role: "toggle", turn: entryTurn, elements: renderEntry(entry, void 0, false) });
      continue;
    }
    const isFinal = plan?.active === true && plan.finalIndex === index;
    items.push({ role: isFinal ? "final" : "row", turn: entryTurn, elements: renderEntry(entry, void 0, false) });
  }
  const ordered = [...items];
  for (const [turn, plan] of togglePlan) {
    if (!plan.active || plan.toggleIndex === null) continue;
    const togglePos = ordered.findIndex((item) => item.role === "toggle" && item.turn === turn);
    if (togglePos < 0) continue;
    const [toggleItem] = ordered.splice(togglePos, 1);
    if (toggleItem === void 0) continue;
    const finalPos = plan.finalIndex === null ? -1 : ordered.findIndex((item) => item.role === "final" && item.turn === turn);
    if (finalPos >= 0) {
      ordered.splice(finalPos, 0, toggleItem);
      continue;
    }
    let insertAt = -1;
    for (let k = ordered.length - 1; k >= 0; k -= 1) {
      if (ordered[k].turn === turn) {
        insertAt = k + 1;
        break;
      }
    }
    if (insertAt < 0) insertAt = ordered.length;
    ordered.splice(insertAt, 0, toggleItem);
  }
  const rows = ordered.flatMap((item) => item.elements);
  const firstTranscript = pendingInputs.findIndex(isTranscriptEcho);
  const leadingRows = [];
  const openingRows = [];
  const pendingRows = [];
  for (const [index, item] of pendingInputs.entries()) {
    const row = isLocalSubmission(item) ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
      PendingSubmissionBubble,
      {
        submission: item,
        loadImage,
        renderFactorySlot,
        t
      },
      item.requestId
    ) : /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
      PendingSteeringBubble,
      {
        content: item.content,
        loadImage,
        renderFactorySlot,
        t
      },
      item.id
    );
    if (index <= firstTranscript) leadingRows.push(row);
    else if (isTranscriptEcho(item)) openingRows.push(row);
    else pendingRows.push(row);
  }
  const tail = entries.at(-1);
  const node = tail?.kind === "node" ? nodeStore.get(tail.key) : void 0;
  if (node?.kind === "turn-process" && node.location.kind === "turn" && node.location.turn.status === "open" && node.location.turn.turn !== lastInputTurn) {
    rows.splice(rows.length - 1, 0, ...leadingRows.splice(0));
  }
  return [
    ...rows,
    ...leadingRows,
    ...openingRows,
    ...running || holding ? [/* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
      RunningStatus,
      {
        startTime: runningStartTime,
        paused: disconnected,
        holding,
        t
      },
      "running"
    )] : [],
    ...pendingRows
  ];
});

// source/ui-chat/client/chat/compaction-preview.ts
var import_dsh_client_store4 = require("@deepseek-ai/dsh-client-store");

// source/ui-chat/client/locale.ts
var NS = "chat";
var zh = {
  "resident.source.user": "\u7528\u6237",
  "resident.source.system": "\u7CFB\u7EDF",
  "resident.source.subagent": "\u5B50\u4EE3\u7406",
  "resident.source.agent": "\u4EE3\u7406\u6D88\u606F",
  "resident.source.job": "\u540E\u53F0\u4EFB\u52A1",
  "resident.source.watcher": "\u76D1\u542C\u4EFB\u52A1",
  "resident.source.sentinel": "\u54E8\u5175",
  "resident.source.schedule": "\u5B9A\u65F6\u4EFB\u52A1",
  "resident.source.finalReport": "\u6700\u7EC8\u62A5\u544A\u6307\u4EE4",
  "resident.source.revision": "\u62A5\u544A\u4FEE\u8BA2",
  "resident.source.degraded": "\u964D\u7EA7\u6062\u590D",
  "resident.source.other": "\u5176\u4ED6\u6765\u6E90",
  "resident.status.running": "\u8FDB\u884C\u4E2D",
  "resident.status.settled": "\u5DF2\u5B8C\u6210",
  "resident.trigger.waitAllGone": "\u7B49\u5F85\u6E90\u7ED3\u675F",
  "resident.trigger.waitTimeout": "\u7B49\u5F85\u8D85\u65F6",
  "resident.trigger.waitLost": "\u7B49\u5F85\u6E90\u4E22\u5931",
  "resident.wait.holds": "\u7B49\u5F85 {holds}",
  "resident.wait.user": "\u7B49\u5F85\u7528\u6237\u56DE\u590D",
  "resident.wait.deadline": "\u68C0\u67E5\u70B9 {time}",
  "resident.wait.reason.allGone": "\u7B49\u5F85\u6E90\u7ED3\u675F",
  "resident.wait.reason.timeout": "\u7B49\u5F85\u8D85\u65F6",
  "resident.wait.reason.lost": "\u7B49\u5F85\u6E90\u4E22\u5931",
  "resident.wait.reason.user": "\u7B49\u5F85\u7528\u6237\u56DE\u590D",
  "resident.status.interrupted": "\u5DF2\u4E2D\u65AD",
  "resident.process.expanded": "\u8FC7\u7A0B",
  "resident.process.collapsed": "\u8FC7\u7A0B\u5DF2\u6536\u8D77",
  "resident.process.count": "{count} \u6761\u8BB0\u5F55",
  "resident.process.rounds": "\xB7 {count} \u8F6E",
  "resident.switch.label": "\u957F\u8F6E\u6B21\u6A21\u5F0F",
  "resident.switch.hint": "\u6309\u4F1A\u8BDD\u5F00\u542F/\u5173\u95ED\u957F\u8F6E\u6B21\u8FC7\u7A0B\u5C55\u793A\uFF1B\u9ED8\u8BA4\u5F00\u542F",
  "resident.draining.notice": "\u6B63\u5728\u751F\u6210\u6536\u5C3E\u603B\u7ED3\uFF08\u518D\u6B21\u70B9\u51FB\u7ACB\u5373\u5F3A\u505C\uFF09",
  "resident.settings.title": "\u957F\u8F6E\u6B21\u6A21\u5F0F",
  "resident.settings.description": "\u63A7\u5236\u4E3B\u4EE3\u7406\u4F1A\u8BDD\u7684\u957F\u8F6E\u6B21\u751F\u547D\u5468\u671F\u4E0E\u8FC7\u7A0B\u6536\u7EB3\uFF0C\u4EE5\u53CA\u5B50\u4EE3\u7406\u7684\u81EA\u4E3B\u51B3\u7B56\u534F\u8BAE\u3002",
  "resident.settings.global.label": "\u5168\u5C40\u957F\u8F6E\u6B21",
  "resident.settings.global.description": "\u5F00\u542F\uFF1A\u6240\u6709\u4E3B\u4EE3\u7406\u4F1A\u8BDD\u81EA\u52A8\u542F\u7528\u957F\u8F6E\u6B21\uFF1B\u4ECD\u53EF\u5728\u6BCF\u4E2A\u4F1A\u8BDD\u8F93\u5165\u6846\u4E0B\u65B9\u5355\u72EC\u5173\u95ED\uFF08opt-out\uFF09\u3002\u5173\u95ED\uFF1A\u5168\u5C40\u505C\u7528\u672C\u63D2\u4EF6\u529F\u80FD\uFF0C\u6240\u6709\u4F1A\u8BDD\u7ACB\u5373\u8FD8\u539F DSH \u539F\u751F\u8868\u73B0\uFF1B\u8F93\u5165\u6846\u5F00\u5173\u4E0E /long-turn \u5747\u4E0D\u53EF\u7528\u3002",
  "resident.settings.subagent.label": "\u5B50\u4EE3\u7406\u51B3\u7B56\u534F\u8BAE\uFF08\u9ED8\u8BA4\u5173\u95ED\uFF09",
  "resident.settings.subagent.description": "\u9ED8\u8BA4\u5173\u95ED\uFF08opt-in\uFF09\u3002\u5F00\u542F\u540E\u4EC5\u5BF9 DSH \u5B50\u4EE3\u7406/\u5B50\u4F1A\u8BDD\u6CE8\u5165 Lead/Executor \u534F\u8BAE\u63D0\u793A\uFF0C\u5E76\u542F\u7528 turn_resident_lead_decision \u6279\u91CF\u4E0A\u62A5\u91CD\u5927\u95F8\u95E8\uFF08[NEED_LEAD_DECISION]\uFF09\uFF1B\u5173\u95ED\u65F6\u5DE5\u5177\u59CB\u7EC8\u6CE8\u518C\u4F46\u8FD4\u56DE disabled\u3002\u4E0D\u63A7\u5236\u3001\u4E0D\u6539\u53D8 AgentTeams \u6210\u5458\u4E0E lead \u4E4B\u95F4\u7684\u534F\u4F5C\u6216\u6D88\u606F\u534F\u8BAE\uFF0C\u4E5F\u4E0D\u5F71\u54CD\u4E3B\u4EE3\u7406\u4F1A\u8BDD\u3002",
  "resident.settings.autoFinish.label": "\u5224\u65AD\u4E0D\u660E\u786E\u65F6\u81EA\u52A8\u7ED3\u675F\u957F\u8F6E\u6B21",
  "resident.settings.autoFinish.description": "\u5173\u95ED\uFF08\u9ED8\u8BA4\uFF09\uFF1A\u6A21\u578B\u672A\u660E\u786E\u51B3\u5B9A\u65F6\u4FDD\u6301\u957F\u8F6E\u6B21\u7B49\u5F85\uFF1B\u5F00\u542F\uFF1A\u81EA\u52A8\u7ED3\u675F\u672C\u8F6E\u3002",
  "resident.settings.group.core": "\u6838\u5FC3\u8FD0\u884C",
  "resident.settings.group.coreDesc": "\u957F\u8F6E\u6B21\u5185\u6838\u3001Host \u6838\u5FC3\u4E0E\u8D39\u7528\u9632\u62A4\u65F6\u95F4\u7EBF\uFF1B\u968F\u63D2\u4EF6\u542F\u7528\uFF0C\u59CB\u7EC8\u5F00\u542F\u3002",
  "resident.settings.group.decision": "\u51B3\u7B56\u4E0E\u4E8B\u4EF6",
  "resident.settings.group.decisionDesc": "\u505C\u70B9\u51B3\u7B56\u3001\u5B50\u4EE3\u7406\u534F\u8BAE\u4E0E\u4E8B\u4EF6\u7B49\u5F85\u5C42\uFF1B\u53EF\u6309\u9700\u5F00\u542F\u5B50\u9879\u3002",
  "resident.settings.group.ui": "\u754C\u9762\u5448\u73B0",
  "resident.settings.group.uiDesc": "\u91CD\u5EFA\u7684 Web \u5BF9\u8BDD\u754C\u9762\u5C42\uFF1A\u4E24\u7EA7\u8FC7\u7A0B\u6536\u7EB3\u3001\u5185\u90E8\u8F6E\u6B21\u4E0E\u4E3B\u9898\u5BF9\u9F50\u3002",
  "resident.settings.alwaysOnBadge": "\u59CB\u7EC8\u5F00\u542F",
  "resident.settings.always.agentLoop.label": "\u5E38\u9A7B\u5355\u8F6E\u5185\u6838",
  "resident.settings.always.agentLoop.desc": "\u5E26\u4E8B\u4EF6\u9A71\u52A8 parked \u9636\u6BB5\u7684 agent-loop \u6784\u5EFA\uFF1B\u968F\u63D2\u4EF6\u542F\u7528\uFF0C\u4E0D\u53EF\u5355\u72EC\u5173\u95ED\u3002",
  "resident.settings.always.host.label": "\u5E38\u9A7B\u5355\u8F6E Host \u6838\u5FC3",
  "resident.settings.always.host.desc": "parked \u751F\u547D\u5468\u671F\u3001\u4E8B\u4EF6\u5165\u53E3\u3001\u8F93\u51FA\u53F0\u8D26\u3001turn_resident_* \u5DE5\u5177\u4E0E\u6700\u7EC8\u62A5\u544A\u534F\u8BAE\uFF1B\u968F\u63D2\u4EF6\u542F\u7528\uFF0C\u4E0D\u53EF\u5355\u72EC\u5173\u95ED\u3002",
  "resident.settings.always.timeline.label": "\u8D39\u7528\u9632\u62A4\u65F6\u95F4\u7EBF\uFF08\u5185\u7F6E\u5B88\u536B\uFF09",
  "resident.settings.always.timeline.desc": "\u5185\u7F6E\u8865\u4E01\u7684\u5B98\u65B9 Timeline 0.4.0-rc.1\uFF1Aparked \u6682\u505C\u3001\u91CD\u8BD5\u4E0A\u9650\u4E0E\u8BCA\u65AD\uFF0C\u9632\u6B62\u957F\u8F6E\u6B21\u7A7A\u8F6C\u8D39\u7528\uFF1B\u59CB\u7EC8\u5F00\u542F\uFF0C\u4E0D\u63D0\u4F9B\u72EC\u7ACB\u5F00\u5173\u3002",
  "resident.settings.always.watcher.label": "\u5E38\u9A7B Watcher \u4E0E Sentinel \u517C\u5BB9",
  "resident.settings.always.watcher.desc": "\u6301\u4E45 Host watcher \u4E0E sentinel 0.16/0.17 \u517C\u5BB9\u6295\u9012\uFF1B\u968F\u63D2\u4EF6\u542F\u7528\uFF0C\u4E0D\u53EF\u5355\u72EC\u5173\u95ED\u3002",
  "resident.settings.always.uiChat.label": "\u957F\u8F6E\u6B21\u754C\u9762\uFF08\u8FC7\u7A0B\u6536\u7EB3\u4E0E\u5185\u90E8\u8F6E\u6B21\uFF09",
  "resident.settings.always.uiChat.desc": "\u91CD\u5EFA\u7684 Web \u5BF9\u8BDD\u754C\u9762\u5C42\uFF1A\u957F\u8F6E\u6B21\u4E24\u7EA7\u6298\u53E0\u3001\u5185\u90E8\u8F6E\u6B21\u4E0E dsh-claude-style \u4E3B\u9898\u5BF9\u9F50\uFF1B\u968F\u63D2\u4EF6\u542F\u7528\uFF0C\u4E0D\u63D0\u4F9B\u72EC\u7ACB\u5F00\u5173\u3002",
  "resident.settings.loading": "\u6B63\u5728\u52A0\u8F7D\u914D\u7F6E\u2026",
  "resident.settings.unavailable": "\u914D\u7F6E\u4E0D\u53EF\u7528\uFF08\u63D2\u4EF6\u672A\u63D0\u4F9B\u914D\u7F6E\u6216 Host \u672A\u542F\u7528\uFF09\u3002",
  "resident.settings.readonly": "\u5F53\u524D\u914D\u7F6E\u4E3A\u53EA\u8BFB\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u3002",
  "resident.settings.saved": "\u5DF2\u4FDD\u5B58\uFF0C\u7ACB\u5373\u751F\u6548\u3002",
  "resident.settings.saveError": "\u4FDD\u5B58\u5931\u8D25\u6216\u914D\u7F6E\u5DF2\u88AB\u5176\u4ED6\u9875\u9762\u4FEE\u6539\uFF1B\u5DF2\u91CD\u65B0\u8BFB\u53D6\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "resident.settings.globalOffHint": "\u5168\u5C40\u957F\u8F6E\u6B21\u5DF2\u5173\u95ED\uFF1B\u8BF7\u5728 \u63D2\u4EF6 \u2192 dsh-longer-turn \u4E2D\u5F00\u542F",
  "resident.settings.roamingNote": "\u957F\u8F6E\u6B21\u6A21\u5F0F\u4F1A\u81EA\u52A8\u5E94\u7528\u5230\u4E4B\u540E\u7684\u6240\u6709\u4E3B\u4EE3\u7406\u4F1A\u8BDD\uFF1B\u4F1A\u8BDD\u7EA7\u5F00\u5173\u53EA\u5F71\u54CD\u5F53\u524D\u4F1A\u8BDD\u3002",
  "resident.status.label.running": "\u8FD0\u884C\u4E2D",
  "resident.status.label.waiting": "\u7B49\u5F85\u4E2D",
  "resident.status.label.completed": "\u5DF2\u5B8C\u6210",
  "resident.status.label.failed": "\u5931\u8D25",
  "resident.status.label.stopped": "\u5DF2\u505C\u6B62",
  "resident.header.status": "{status}\uFF0C\u7528\u65F6 {duration}",
  "resident.duration.hours": "{hours} \u5C0F\u65F6 {minutes} \u5206 {seconds} \u79D2",
  "resident.duration.minutes": "{minutes} \u5206 {seconds} \u79D2",
  "resident.duration.seconds": "{seconds} \u79D2",
  "resident.stats.title": "\u7D2F\u8BA1\u7EDF\u8BA1",
  "resident.stats.rounds": "\u8F6E\u6B21\xD7{count}",
  "resident.stats.thinking": "\u601D\u8003\xD7{count}",
  "resident.stats.output": "\u8F93\u51FA\xD7{count}",
  "resident.stats.tool": "\u5DE5\u5177\xD7{count}",
  "resident.stats.record": "\u8BB0\u5F55\xD7{count}",
  "resident.round.title": "\u5185\u90E8\u7B2C {index} \u8F6E",
  "resident.round.source.unknown": "\u8FC7\u7A0B",
  "resident.round.thoughts": "{count} \u6B21\u601D\u8003",
  "resident.round.thoughtOne": "1 \u6B21\u601D\u8003",
  "resident.round.commands": "\u6267\u884C {count} \u6761\u547D\u4EE4",
  "resident.round.commandOne": "\u6267\u884C 1 \u6761\u547D\u4EE4",
  "resident.round.noWork": "\u8FC7\u7A0B",
  "resident.round.status.running": "\u8FDB\u884C\u4E2D",
  "resident.round.status.waiting": "\u7B49\u5F85\u4E2D",
  "resident.round.status.completed": "\u5DF2\u5B8C\u6210",
  "resident.round.status.interrupted": "\u5DF2\u4E2D\u65AD",
  "resident.round.footer": "\u7B2C {index} \u8F6E\u7EDF\u8BA1",
  "resident.round.waitingNote": "\u7B49\u5F85\u65B0\u4E8B\u4EF6\u5524\u9192\uFF0C\u4E0D\u4E2D\u65AD\u672C\u8F6E",
  "resident.round.doneNote": "\u672C\u8F6E\u7ED3\u675F",
  "resident.round.interruptedNote": "\u672C\u8F6E\u4E2D\u65AD",
  "resident.process.countOne": "1 \u6761\u8BB0\u5F55",
  "settings.residentProcess.title": "\u5E38\u9A7B\u8F6E\u6B21\u7684\u6761\u76EE\u6536\u7EB3",
  "settings.residentProcess.description": "\u4E3A\u8F6E\u6B21\u542F\u7528\u5916\u5C42\u8FC7\u7A0B\u6536\u7EB3\uFF1A\u5E38\u9A7B\u8F6E\u6B21\u4FDD\u7559\u9010\u6761\u54CD\u5E94\u5E76\u53EF\u5C55\u5F00\uFF0C\u666E\u901A\u8F6E\u6B21\u6CBF\u7528\u539F\u751F\u6B65\u9AA4\u5206\u7EC4\uFF1B\u5B8C\u6210\u540E\u6536\u8D77\u8FC7\u7A0B\uFF0C\u53EA\u4FDD\u7559\u6700\u7EC8\u56DE\u590D\u3002",
  "settings.residentProcess.resident": "\u4EC5\u5E38\u9A7B\u8F6E\u6B21",
  "settings.residentProcess.extended": "\u540C\u65F6\u9002\u7528\u4E8E\u7B26\u5408\u6761\u4EF6\u7684\u666E\u901A\u8F6E\u6B21\uFF08\u9ED8\u8BA4\uFF09",
  "message.stepProcess.thinking": "\u6B63\u5728\u5206\u6790\u8BF7\u6C42",
  "message.stepProcess.thinkingNext": "{title}\uFF0C\u6B63\u5728\u601D\u8003\u4E0B\u4E00\u6B65",
  "message.stepProcess.read": "\u6B63\u5728\u8BFB\u53D6\u6587\u4EF6",
  "message.stepProcess.readImage": "\u6B63\u5728\u8BFB\u53D6\u56FE\u7247",
  "message.stepProcess.write": "\u6B63\u5728\u5199\u5165\u6587\u4EF6",
  "message.stepProcess.search": "\u6B63\u5728\u641C\u7D22\u4EE3\u7801",
  "message.stepProcess.edit": "\u6B63\u5728\u7F16\u8F91\u6587\u4EF6",
  "message.stepProcess.commands": "\u6B63\u5728\u8FD0\u884C\u547D\u4EE4",
  "message.stepProcess.code": "\u6B63\u5728\u8FD0\u884C\u4EE3\u7801",
  "message.stepProcess.webSearch": "\u6B63\u5728\u641C\u7D22\u7F51\u9875",
  "message.stepProcess.webFetch": "\u6B63\u5728\u8BBF\u95EE\u7F51\u9875",
  "message.stepProcess.subagents": "\u6B63\u5728\u534F\u8C03\u5B50\u667A\u80FD\u4F53",
  "message.stepProcess.plan": "\u6B63\u5728\u66F4\u65B0\u8BA1\u5212",
  "message.stepProcess.questions": "\u7B49\u5F85\u4F60\u7684\u64CD\u4F5C",
  "message.stepProcess.tools": "\u6B63\u5728\u8C03\u7528\u5DE5\u5177",
  "message.stepProcess.prepare.read": "\u51C6\u5907\u8BFB\u53D6\u6587\u4EF6",
  "message.stepProcess.prepare.readImage": "\u51C6\u5907\u8BFB\u53D6\u56FE\u7247",
  "message.stepProcess.prepare.write": "\u51C6\u5907\u5199\u5165\u6587\u4EF6",
  "message.stepProcess.prepare.search": "\u51C6\u5907\u641C\u7D22\u4EE3\u7801",
  "message.stepProcess.prepare.edit": "\u51C6\u5907\u7F16\u8F91\u6587\u4EF6",
  "message.stepProcess.prepare.commands": "\u51C6\u5907\u8FD0\u884C\u547D\u4EE4",
  "message.stepProcess.prepare.code": "\u51C6\u5907\u8FD0\u884C\u4EE3\u7801",
  "message.stepProcess.prepare.webSearch": "\u51C6\u5907\u641C\u7D22\u7F51\u9875",
  "message.stepProcess.prepare.webFetch": "\u51C6\u5907\u8BBF\u95EE\u7F51\u9875",
  "message.stepProcess.prepare.subagents": "\u51C6\u5907\u534F\u8C03\u5B50\u667A\u80FD\u4F53",
  "message.stepProcess.prepare.plan": "\u51C6\u5907\u66F4\u65B0\u8BA1\u5212",
  "message.stepProcess.prepare.questions": "\u51C6\u5907\u63D0\u95EE",
  "message.stepProcess.prepare.tools": "\u51C6\u5907\u8C03\u7528\u5DE5\u5177",
  "message.stepProcess.done.thinking": "\u5DF2\u5B8C\u6210\u5206\u6790",
  "message.stepProcess.done.read": "\u5DF2\u8BFB\u53D6\u6587\u4EF6",
  "message.stepProcess.done.readImage": "\u5DF2\u8BFB\u53D6\u56FE\u7247",
  "message.stepProcess.done.write": "\u5DF2\u5199\u5165\u6587\u4EF6",
  "message.stepProcess.done.search": "\u5DF2\u641C\u7D22\u4EE3\u7801",
  "message.stepProcess.done.edit": "\u4FEE\u6539\u4E86\u6587\u4EF6",
  "message.stepProcess.done.commands": "\u6267\u884C\u4E86\u547D\u4EE4",
  "message.stepProcess.done.code": "\u8FD0\u884C\u4E86\u4EE3\u7801",
  "message.stepProcess.done.webSearch": "\u5DF2\u641C\u7D22\u7F51\u9875",
  "message.stepProcess.done.webFetch": "\u5DF2\u8BBF\u95EE\u7F51\u9875",
  "message.stepProcess.done.subagents": "\u5DF2\u534F\u8C03\u5B50\u667A\u80FD\u4F53",
  "message.stepProcess.done.plan": "\u66F4\u65B0\u4E86\u8BA1\u5212",
  "message.stepProcess.done.questions": "\u5411\u7528\u6237\u63D0\u51FA\u4E86\u95EE\u9898",
  "message.stepProcess.done.tools": "\u5DF2\u8C03\u7528\u5DE5\u5177",
  "message.stepProcess.done.context": "\u5DF2\u6CE8\u5165\u4E0A\u4E0B\u6587",
  "message.stepProcess.joinTwo": "{first}\u5E76{second}",
  "message.stepProcess.comma": "\uFF0C",
  "message.stepProcess.sharedPrefix": "\u5DF2",
  "message.stepProcess.more": "{title}\u7B49",
  "message.trigger.request": "\u6536\u5230\u6267\u884C\u8BF7\u6C42",
  "message.trigger.goal": "\u7EE7\u7EED\u6267\u884C\u76EE\u6807",
  "message.trigger.agent": "\u6536\u5230\u4EFB\u52A1\u6D88\u606F",
  "message.trigger.team": "\u6536\u5230\u56E2\u961F\u6D88\u606F",
  "message.trigger.subagent": "\u5B50\u4EFB\u52A1\u72B6\u6001\u66F4\u65B0",
  "message.trigger.subagent.completed": "\u5B50\u667A\u80FD\u4F53\u5DF2\u5B8C\u6210\u4EFB\u52A1",
  "message.trigger.subagent.aborted": "\u5B50\u667A\u80FD\u4F53\u4EFB\u52A1\u5DF2\u505C\u6B62",
  "message.trigger.subagent.error": "\u5B50\u667A\u80FD\u4F53\u6267\u884C\u5931\u8D25",
  "message.trigger.subagent.maxTokens": "\u5B50\u667A\u80FD\u4F53\u5DF2\u8FBE token \u4E0A\u9650",
  "message.trigger.subagent.refusal": "\u5B50\u667A\u80FD\u4F53\u62D2\u7EDD\u6267\u884C",
  "message.trigger.subagent.unknown": "\u5B50\u667A\u80FD\u4F53\u5F02\u5E38\u7ED3\u675F",
  "message.trigger.github": "\u6536\u5230 GitHub \u4E8B\u4EF6",
  "message.trigger.webhook": "\u6536\u5230\u5916\u90E8\u4E8B\u4EF6",
  "message.trigger.schedule": "\u81EA\u52A8\u5316\u4EFB\u52A1",
  "message.trigger.job": "\u540E\u53F0\u4EFB\u52A1\u72B6\u6001\u66F4\u65B0",
  "message.trigger.plugin": "\u63D2\u4EF6\u72B6\u6001\u66F4\u65B0",
  "message.trigger.explanation": "\u8FD9\u6761\u901A\u77E5\u89E6\u53D1\u4E86\u672C\u8F6E\u56DE\u590D\u3002",
  "message.turnProcess.worked": "\u5DF2\u5B8C\u6210",
  "message.turnProcess.took": "\u5DF2\u5B8C\u6210\uFF0C\u7528\u65F6 ",
  "message.turnProcess.failed": "\u5904\u7406\u5931\u8D25",
  "view.chat": "\u5BF9\u8BDD",
  "image.open": "\u67E5\u770B\u5927\u56FE",
  "image.loading": "\u52A0\u8F7D\u56FE\u7247\u2026",
  "image.failed": "\u56FE\u7247\u65E0\u6CD5\u9884\u89C8",
  "image.dialog": "\u56FE\u7247\u9884\u89C8",
  "image.close": "\u5173\u95ED\u56FE\u7247\u9884\u89C8",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}\u79D2",
  "duration.compactMinutes": "{minutes}\u5206{seconds}\u79D2",
  "duration.milliseconds": "{milliseconds}\u6BEB\u79D2",
  "stats.counts": "{turns} \u8F6E {steps} \u6B65",
  "stats.cacheHit": "\u7F13\u5B58\u547D\u4E2D {percent}%",
  "stats.dialog.title": "\u4F1A\u8BDD\u7EDF\u8BA1",
  "stats.dialog.usageTitle": "Token \u7528\u91CF",
  "stats.dialog.llmTime": "\u6A21\u578B\u7528\u65F6",
  "stats.dialog.toolTime": "\u5DE5\u5177\u8C03\u7528\u7528\u65F6",
  "stats.dialog.ttft": "\u9996 token \u5E73\u5747\uFF08TTFT\uFF09",
  "stats.dialog.speed": "\u8F93\u51FA\u901F\u5EA6\uFF08TPS\uFF09",
  "chat.loadingHistory": "\u8F7D\u5165\u5386\u53F2\u2026",
  "chat.loadError": "\u5386\u53F2\u52A0\u8F7D\u5931\u8D25\uFF1A{message}\uFF08{code}\uFF09",
  "chat.loadOlder": "\u52A0\u8F7D\u66F4\u65E9",
  "chat.loadingOlder": "\u6B63\u5728\u52A0\u8F7D",
  "chat.processingOlder": "\u6B63\u5728\u5904\u7406",
  "chat.retryOlder": "\u91CD\u65B0\u52A0\u8F7D",
  "chat.historyStart": "\u5DF2\u5230\u4F1A\u8BDD\u5F00\u5934",
  "chat.toBottom": "\u56DE\u5230\u5E95\u90E8",
  "chat.deepDiving": "\u6DF1\u5EA6\u6C42\u7D22\u4E2D",
  "chat.deepDivingFor": "\u6DF1\u5EA6\u6C42\u7D22\u4E2D\uFF0C\u7528\u65F6 {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "\u8F6E\u6B21\u5BFC\u822A",
  "chat.turnNavigation.jump": "\u8DF3\u8F6C\u5230\u7B2C {turn} \u8F6E",
  "chat.turnNavigation.jumpLoad": "\u52A0\u8F7D\u5E76\u8DF3\u8F6C\u5230\u7B2C {turn} \u8F6E",
  "chat.turnNavigation.turn": "\u7B2C {turn} \u8F6E",
  "settings.performance.title": "\u6027\u80FD\u4E0E\u7528\u91CF",
  "settings.performance.description": "\u9009\u62E9\u6027\u80FD\u4E0E\u7528\u91CF\u4FE1\u606F\u5C55\u793A\u7684\u8BE6\u7EC6\u7A0B\u5EA6",
  "settings.performance.compact": "\u7B80\u6D01",
  "settings.performance.detailed": "\u8BE6\u7EC6",
  "settings.links.title": "\u7F51\u9875\u94FE\u63A5\u9ED8\u8BA4\u6253\u5F00\u65B9\u5F0F",
  "settings.links.description": "\u5BF9\u8BDD\u4E2D\u7F51\u9875\u94FE\u63A5\u7684\u6253\u5F00\u4F4D\u7F6E",
  "settings.links.sidebar": "\u5E94\u7528\u5185\u4FA7\u8FB9\u680F",
  "settings.links.newTab": "\u9ED8\u8BA4\u6D4F\u89C8\u5668",
  "settings.transcript.title": "\u5DE5\u4F5C\u6B65\u9AA4\u5C55\u793A",
  "settings.transcript.description": "\u9009\u62E9\u5E0C\u671B\u770B\u5230\u591A\u5C11\u5DE5\u5177\u8C03\u7528\u7EC6\u8282",
  "settings.collapse.title": "\u5DE5\u4F5C\u6B65\u9AA4\u6536\u8D77\u65F6\u673A",
  "settings.collapse.description": "\u9009\u62E9\u4F55\u65F6\u81EA\u52A8\u6536\u8D77\u5DE5\u4F5C\u6B65\u9AA4",
  "settings.collapse.completion": "\u56DE\u7B54\u7ED3\u675F\u540E",
  "settings.collapse.nextInput": "\u4E0B\u6B21\u6709\u65B0\u6D88\u606F\u65F6",
  "settings.foldedReplies.title": "\u6536\u8D77\u540E\u663E\u793A\u7684\u56DE\u590D",
  "settings.foldedReplies.description": "\u5DE5\u4F5C\u6B65\u9AA4\u6536\u8D77\u540E\uFF0C\u4FDD\u7559\u54EA\u4E9B\u52A9\u624B\u56DE\u590D",
  "settings.foldedReplies.all": "\u5168\u90E8\u56DE\u590D",
  "settings.foldedReplies.final": "\u4EC5\u6700\u7EC8\u56DE\u7B54",
  "settings.transcript.compact": "\u7B80\u6D01",
  "settings.transcript.standard": "\u6807\u51C6",
  "settings.transcript.detailed": "\u8BE6\u7EC6",
  "settings.transcript.verbose": "\u5B8C\u5168\u5C55\u5F00",
  "fileOpen.title": "\u65E0\u6CD5\u6253\u5F00\u6587\u4EF6",
  "fileOpen.unknown": "\u65E0\u6CD5\u6253\u5F00\u6B64\u6587\u4EF6",
  "message.extraBlock": "\u9644\u52A0\u5185\u5BB9\u5757",
  "message.systemPrompt": "\u7CFB\u7EDF\u63D0\u793A\u8BCD",
  "message.systemPromptUpdate": "\u7CFB\u7EDF\u63D0\u793A\u8BCD\u66F4\u65B0",
  "message.systemSection.added": "\u65B0\u589E {name}",
  "message.systemSection.updated": "\u66F4\u65B0 {name}",
  "message.systemSection.cleared": "\u6E05\u7A7A {name}",
  "message.systemSection.reordered": "\u8C03\u6574\u987A\u5E8F {name}",
  "message.systemSection.removed": "\u79FB\u9664 {name}",
  "message.systemSection.unchanged": "\u672A\u53D8\u5316 {name}",
  "message.systemPromptReset": "\u53D6\u4EE3\u6B64\u524D\u7684\u5168\u90E8\u6307\u4EE4",
  "message.systemPromptSections": "{count} \u4E2A\u7AE0\u8282",
  "message.toolAdded": "\u5DF2\u6DFB\u52A0\u5DE5\u5177\uFF1A{name}",
  "message.toolRemoved": "\u5DF2\u79FB\u9664\u5DE5\u5177\uFF1A{name}",
  "message.toolsAdded": "\u65B0\u589E\uFF1A{names}",
  "message.toolsAddedCount": "\u65B0\u589E {count} \u4E2A",
  "message.toolsChanged": "\u65B0\u589E {added} \u4E2A\uFF0C\u79FB\u9664 {removed} \u4E2A",
  "message.toolsRemoved": "\u79FB\u9664\uFF1A{names}",
  "message.toolsRemovedCount": "\u79FB\u9664 {count} \u4E2A",
  "message.toolsUpdated": "\u5DE5\u5177\u5DF2\u66F4\u65B0",
  "message.contextInjection": "\u4E0A\u4E0B\u6587\u6CE8\u5165",
  "message.contextRecall": "\u8DE8\u4F1A\u8BDD\u53EC\u56DE",
  "message.referenceSummary": "\u5F15\u7528\u4F1A\u8BDD \xB7 {labels}",
  "message.referenceSeparator": "\u3001",
  "message.context.instructions.loaded": "\u5DF2\u8F7D\u5165",
  "message.context.instructions.added": "\u5DF2\u65B0\u589E",
  "message.context.instructions.updated": "\u5DF2\u66F4\u65B0",
  "message.context.instructions.removed": "\u5DF2\u79FB\u9664",
  "message.context.catalog.replaced": "\u66FF\u6362\u76EE\u5F55",
  "message.context.catalog.more": "\u2026\u8FD8\u6709 {count} \u6761",
  "message.context.snapshot.supersedes": "\u53D6\u4EE3\u5148\u524D\u7684\u5FEB\u7167",
  "message.context.relay.from": "\u6765\u81EA\u4F1A\u8BDD {session}",
  "message.context.recall.counts": "\u4FDD\u7559 {retained} \u6761 \xB7 \u7701\u7565 {omitted} \u6761",
  "message.context.recall.truncated": "\u5DF2\u622A\u65AD",
  "message.compaction": "\u4E0A\u4E0B\u6587\u5DF2\u538B\u7F29",
  "message.inheritedHistory": "\u4EE5\u4E0A\u4E3A\u7EE7\u627F\u7684\u5386\u53F2\u6D88\u606F",
  "message.compaction.running": "\u6B63\u5728\u538B\u7F29\u2026",
  "message.compaction.completed": "\u5DF2\u538B\u7F29 {items} \u6761\u5386\u53F2\u8BB0\u5F55\uFF08\u7EA6 {tokens} tokens\uFF09",
  "message.compaction.open": "\u5728\u4FA7\u680F\u67E5\u770B\u538B\u7F29\u6458\u8981",
  "message.compaction.notFound": "\u6458\u8981\u4E0D\u53EF\u7528\uFF1A\u9884\u89C8\u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u6216\u6458\u8981\u8BB0\u5F55\u7F3A\u5931\u3001\u4E3A\u7A7A\u6216\u65E0\u6548\u3002",
  "message.compaction.readFailed": "\u65E0\u6CD5\u8BFB\u53D6\u6458\u8981",
  "message.compaction.landed": "\u8F83\u65E9\u7684\u5386\u53F2\u5DF2\u538B\u7F29\u4E3A\u6458\u8981",
  "message.compaction.commandTitle": "compact",
  "message.think": "\u601D\u8003",
  "message.unknownSurface": "\u672A\u77E5 surface \u4E8B\u4EF6\uFF1A{type}",
  "message.unknownBlock": "\u672A\u77E5\u5185\u5BB9\u5757",
  "message.turnProcess.toolCalls.one": "{count} \u6B21\u5DE5\u5177\u8C03\u7528",
  "message.turnProcess.toolCalls.other": "{count} \u6B21\u5DE5\u5177\u8C03\u7528",
  "message.turnProcess.messages.one": "{count} \u6761\u6D88\u606F",
  "message.turnProcess.messages.other": "{count} \u6761\u6D88\u606F",
  "message.turnProcess.subagents.one": "{count} \u4E2A subagent",
  "message.turnProcess.subagents.other": "{count} \u4E2A subagent",
  "message.turnProcess.thoughtForAWhile": "\u5DF2\u601D\u8003",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "\u5DF2\u505C\u6B62",
  "message.branch": "\u5728\u65B0\u5BF9\u8BDD\u4E2D\u5206\u652F",
  "message.branchUnavailable": "\u4EC5\u53EF\u4ECE\u5DF2\u5B8C\u6210\u8F6E\u6B21\u7684\u6700\u540E\u4E00\u6761\u6D88\u606F\u5206\u652F",
  "message.retry.active": "\u6B63\u5728\u91CD\u8BD5\u6A21\u578B\u8BF7\u6C42",
  "message.retry.cancelled": "\u6A21\u578B\u8BF7\u6C42\u91CD\u8BD5\u5DF2\u53D6\u6D88",
  "message.retry.started": "\u5DF2\u91CD\u8BD5\u6A21\u578B\u8BF7\u6C42",
  "message.continuation.requested": "\u5DF2\u8BF7\u6C42\u7EE7\u7EED\u751F\u6210",
  "message.retry.scheduled": "\u7B49\u5F85\u91CD\u8BD5\u6A21\u578B\u8BF7\u6C42",
  "message.retry.status": "{label}\uFF08{retry}/{maximum}\uFF09 \xB7 {seconds}s",
  "message.retry.title": "{label}\uFF08{retry}/{maximum}\uFF09",
  "message.retry.countdown": "{seconds}s",
  "message.retry.delay": "\u91CD\u8BD5\u5EF6\u8FDF\uFF1A",
  "message.retry.failure": "\u5931\u8D25\u539F\u56E0\uFF1A",
  "message.retry.inspect": "\u67E5\u770B",
  "message.failure.auth": "API \u5BC6\u94A5\u65E0\u6548",
  "message.taskStopped": "\u4EFB\u52A1\u5DF2\u505C\u6B62",
  "message.failure.accountSignedOut": "\u4EFB\u52A1\u5DF2\u56E0\u9000\u51FA DeepSeek \u767B\u5F55\u800C\u505C\u6B62\u3002",
  "message.failure.interrupted": "DSH \u8FDB\u7A0B\u5728\u672C\u8F6E\u5B8C\u6210\u524D\u9000\u51FA\uFF08\u4F8B\u5982\u88AB\u5F3A\u5236\u7ED3\u675F\u3001\u5D29\u6E83\u6216\u5173\u95ED\u8D85\u65F6\uFF09\uFF0C\u91CD\u65B0\u542F\u52A8\u540E\u672C\u8F6E\u5DF2\u4E2D\u6B62\u3002\u672A\u5B8C\u6210\u7684\u5DE5\u5177\u8C03\u7528\u7ED3\u679C\u672A\u77E5\u3002",
  "message.failure.accountSignInRequired": "\u8BF7\u5148\u767B\u5F55 DeepSeek\uFF0C\u5E76\u786E\u8BA4\u8BF7\u6C42\u5730\u5740\u652F\u6301\u8D26\u53F7\u8BA4\u8BC1\u3002",
  "message.failure.quota": "\u5F53\u524D\u8BF7\u6C42\u7684\u989D\u5EA6\u5DF2\u7528\u5C3D",
  "message.turnError": "\u672C\u8F6E\u8FD0\u884C\u5931\u8D25",
  "message.maxTokens": "\u5DF2\u8FBE\u5230\u8F93\u51FA token \u4E0A\u9650",
  "message.maxTokens.hint": "\u56DE\u7B54\u88AB\u622A\u65AD\uFF0C\u5DF2\u6709\u8F93\u51FA\u4FDD\u7559\u5728\u5BF9\u8BDD\u4E2D\u3002\u53D1\u9001\u201C\u7EE7\u7EED\u201D\u53EF\u8BA9\u6A21\u578B\u63A5\u7740\u8F93\u51FA\u3002",
  "message.tokensPerSecond": "{tps} tok/s",
  "message.turnUsage.title": "\u672C\u8F6E\u7528\u91CF",
  "message.turnUsage.consumed": "\u7528\u91CF {total}",
  "message.turnUsage.model": "\u63D0\u4F9B\u65B9 / \u6A21\u578B",
  "message.turnUsage.cacheHit": "\u7F13\u5B58\u547D\u4E2D",
  "message.turnUsage.input": "\u672A\u7F13\u5B58\u8F93\u5165",
  "message.turnUsage.cacheRead": "\u7F13\u5B58\u8BFB\u53D6",
  "message.turnUsage.cacheWrite": "\u7F13\u5B58\u5199\u5165",
  "message.turnUsage.output": "\u8F93\u51FA",
  "message.turnUsage.reasoning": "\uFF08\u5176\u4E2D\u63A8\u7406 {tokens}\uFF09",
  "message.turnUsage.count": "{count} tok",
  "duration.secondUnit": "\u79D2",
  "duration.minuteUnit": "\u5206",
  "duration.hourUnit": "\u5C0F\u65F6",
  "command.running": "\u6267\u884C\u4E2D\u2026",
  "command.failed": "\u6307\u4EE4\u5931\u8D25",
  "command.done": "\u5DF2\u5B8C\u6210",
  "command.title": "\u6307\u4EE4",
  "row.running": "\u8FD0\u884C\u4E2D",
  "row.failed": "\u5931\u8D25",
  "json.truncated": "\u2026 \u5DF2\u622A\u65AD\uFF0C\u5171 {total} \u5B57\u7B26",
  "clock.md": "{m}\u6708{d}\u65E5",
  "clock.ymd": "{y}\u5E74{m}\u6708{d}\u65E5"
};
var en = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.trigger.waitAllGone": "wait sources ended",
  "resident.trigger.waitTimeout": "wait timed out",
  "resident.trigger.waitLost": "wait sources lost",
  "resident.wait.holds": "waiting for {holds}",
  "resident.wait.user": "waiting for user reply",
  "resident.wait.deadline": "checkpoint until {time}",
  "resident.wait.reason.allGone": "wait sources ended",
  "resident.wait.reason.timeout": "wait timed out",
  "resident.wait.reason.lost": "wait sources lost",
  "resident.wait.reason.user": "waiting for user reply",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "Long-turn mode",
  "resident.switch.hint": "Per-session long-turn process view; default on",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol (off by default)",
  "resident.settings.subagent.description": "Off by default (opt-in). On: only DSH child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]); Off: no prompt is injected and the tool is still registered but reports disabled. Does not control or alter AgentTeams member\u2194lead collaboration or messaging, and does not affect main sessions.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "Running",
  "resident.status.label.waiting": "Waiting",
  "resident.status.label.completed": "Completed",
  "resident.status.label.failed": "Failed",
  "resident.status.label.stopped": "Stopped",
  "resident.header.status": "{status}, took {duration}",
  "resident.duration.hours": "{hours}h {minutes}m {seconds}s",
  "resident.duration.minutes": "{minutes}m {seconds}s",
  "resident.duration.seconds": "{seconds}s",
  "resident.stats.title": "Cumulative stats",
  "resident.stats.rounds": "Rounds\xD7{count}",
  "resident.stats.thinking": "Thinking\xD7{count}",
  "resident.stats.output": "Output\xD7{count}",
  "resident.stats.tool": "Tools\xD7{count}",
  "resident.stats.record": "Records\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "resident.process.countOne": "1 entry",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "Analyzing the request",
  "message.stepProcess.thinkingNext": "{title}, thinking about the next step",
  "message.stepProcess.read": "Reading files",
  "message.stepProcess.readImage": "Reading images",
  "message.stepProcess.write": "Writing files",
  "message.stepProcess.search": "Searching code",
  "message.stepProcess.edit": "Editing files",
  "message.stepProcess.commands": "Running commands",
  "message.stepProcess.code": "Running code",
  "message.stepProcess.webSearch": "Searching the web",
  "message.stepProcess.webFetch": "Visiting web pages",
  "message.stepProcess.subagents": "Coordinating subagents",
  "message.stepProcess.plan": "Updating the plan",
  "message.stepProcess.questions": "Waiting for your action",
  "message.stepProcess.tools": "Calling tools",
  "message.stepProcess.prepare.read": "Preparing to read files",
  "message.stepProcess.prepare.readImage": "Preparing to read images",
  "message.stepProcess.prepare.write": "Preparing to write files",
  "message.stepProcess.prepare.search": "Preparing to search code",
  "message.stepProcess.prepare.edit": "Preparing to edit files",
  "message.stepProcess.prepare.commands": "Preparing to run commands",
  "message.stepProcess.prepare.code": "Preparing to run code",
  "message.stepProcess.prepare.webSearch": "Preparing to search the web",
  "message.stepProcess.prepare.webFetch": "Preparing to visit web pages",
  "message.stepProcess.prepare.subagents": "Preparing to coordinate subagents",
  "message.stepProcess.prepare.plan": "Preparing to update the plan",
  "message.stepProcess.prepare.questions": "Preparing questions",
  "message.stepProcess.prepare.tools": "Preparing tool calls",
  "message.stepProcess.done.thinking": "Analysis completed",
  "message.stepProcess.done.read": "Read files",
  "message.stepProcess.done.readImage": "Read images",
  "message.stepProcess.done.write": "Wrote files",
  "message.stepProcess.done.search": "Searched code",
  "message.stepProcess.done.edit": "Edited files",
  "message.stepProcess.done.commands": "Ran commands",
  "message.stepProcess.done.code": "Ran code",
  "message.stepProcess.done.webSearch": "Searched the web",
  "message.stepProcess.done.webFetch": "Visited web pages",
  "message.stepProcess.done.subagents": "Coordinated subagents",
  "message.stepProcess.done.plan": "Updated the plan",
  "message.stepProcess.done.questions": "Asked questions",
  "message.stepProcess.done.tools": "Called tools",
  "message.stepProcess.done.context": "Injected context",
  "message.stepProcess.joinTwo": "{first} and {second}",
  "message.stepProcess.comma": ", ",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title}, etc.",
  "message.trigger.request": "Execution requested",
  "message.trigger.goal": "Continuing goal",
  "message.trigger.agent": "Task message received",
  "message.trigger.team": "Team message received",
  "message.trigger.subagent": "Subtask status updated",
  "message.trigger.subagent.completed": "Subagent run completed",
  "message.trigger.subagent.aborted": "Subagent run stopped",
  "message.trigger.subagent.error": "Subagent run failed",
  "message.trigger.subagent.maxTokens": "Subagent reached the token limit",
  "message.trigger.subagent.refusal": "Subagent declined the task",
  "message.trigger.subagent.unknown": "Subagent run ended unexpectedly",
  "message.trigger.github": "GitHub event received",
  "message.trigger.webhook": "External event received",
  "message.trigger.schedule": "Automation task",
  "message.trigger.job": "Background task updated",
  "message.trigger.plugin": "Plugin status updated",
  "message.trigger.explanation": "This notification triggered this response.",
  "message.turnProcess.worked": "Completed",
  "message.turnProcess.took": "Completed in ",
  "message.turnProcess.failed": "Failed",
  "view.chat": "Chat",
  "image.open": "View full image",
  "image.loading": "Loading image\u2026",
  "image.failed": "Image preview unavailable",
  "image.dialog": "Image preview",
  "image.close": "Close image preview",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}s",
  "duration.compactMinutes": "{minutes}m{seconds}s",
  "duration.milliseconds": "{milliseconds}ms",
  "stats.counts": "{turns} turns {steps} steps",
  "stats.cacheHit": "Cache hit {percent}%",
  "stats.dialog.title": "Session statistics",
  "stats.dialog.usageTitle": "Token usage",
  "stats.dialog.llmTime": "LLM time",
  "stats.dialog.toolTime": "Tool time",
  "stats.dialog.ttft": "Avg time to first token (TTFT)",
  "stats.dialog.speed": "Tokens per second (TPS)",
  "chat.loadingHistory": "Loading history\u2026",
  "chat.loadError": "Failed to load history: {message} ({code})",
  "chat.loadOlder": "Load earlier",
  "chat.loadingOlder": "Loading earlier",
  "chat.processingOlder": "Processing",
  "chat.retryOlder": "Retry loading",
  "chat.historyStart": "Start of conversation",
  "chat.toBottom": "Back to bottom",
  "chat.deepDiving": "Deep diving",
  "chat.deepDivingFor": "Deep diving for {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "Turn navigation",
  "chat.turnNavigation.jump": "Jump to turn {turn}",
  "chat.turnNavigation.jumpLoad": "Load and jump to turn {turn}",
  "chat.turnNavigation.turn": "Turn {turn}",
  "settings.performance.title": "Performance & usage",
  "settings.performance.description": "Choose how much performance and usage information to show",
  "settings.performance.compact": "Compact",
  "settings.performance.detailed": "Detailed",
  "settings.links.title": "Open chat links in",
  "settings.links.description": "Choose where to open web links",
  "settings.links.sidebar": "In-App Sidebar",
  "settings.links.newTab": "Default Browser",
  "settings.transcript.title": "Work details",
  "settings.transcript.description": "Choose how much detail to show for tool calls",
  "settings.collapse.title": "When to Collapse Work Details",
  "settings.collapse.description": "Choose when to automatically collapse work details",
  "settings.collapse.completion": "On completion",
  "settings.collapse.nextInput": "On next message",
  "settings.foldedReplies.title": "Replies After Collapse",
  "settings.foldedReplies.description": "Choose which assistant replies stay visible when work details collapse",
  "settings.foldedReplies.all": "All replies",
  "settings.foldedReplies.final": "Final answer only",
  "settings.transcript.compact": "Compact",
  "settings.transcript.standard": "Standard",
  "settings.transcript.detailed": "Detailed",
  "settings.transcript.verbose": "Verbose",
  "fileOpen.title": "Couldn\u2019t open file",
  "fileOpen.unknown": "Couldn\u2019t open this file",
  "message.extraBlock": "Extra content block",
  "message.systemPrompt": "System prompt",
  "message.systemPromptUpdate": "System prompt update",
  "message.systemSection.added": "Added {name}",
  "message.systemSection.updated": "Updated {name}",
  "message.systemSection.cleared": "Cleared {name}",
  "message.systemSection.reordered": "Reordered {name}",
  "message.systemSection.removed": "Removed {name}",
  "message.systemSection.unchanged": "Unchanged {name}",
  "message.systemPromptReset": "Replaces all earlier instructions",
  "message.systemPromptSections": "{count} sections",
  "message.toolAdded": "Tool added: {name}",
  "message.toolRemoved": "Tool removed: {name}",
  "message.toolsAdded": "Added: {names}",
  "message.toolsAddedCount": "{count} added",
  "message.toolsChanged": "{added} added, {removed} removed",
  "message.toolsRemoved": "Removed: {names}",
  "message.toolsRemovedCount": "{count} removed",
  "message.toolsUpdated": "Tools updated",
  "message.contextInjection": "Context injection",
  "message.contextRecall": "Session recall",
  "message.referenceSummary": "Referenced session \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "loaded",
  "message.context.instructions.added": "added",
  "message.context.instructions.updated": "updated",
  "message.context.instructions.removed": "removed",
  "message.context.catalog.replaced": "Replacement catalog",
  "message.context.catalog.more": "\u2026 {count} more",
  "message.context.snapshot.supersedes": "Supersedes earlier snapshots",
  "message.context.relay.from": "From session {session}",
  "message.context.recall.counts": "{retained} kept \xB7 {omitted} omitted",
  "message.context.recall.truncated": "truncated",
  "message.compaction": "Context compacted",
  "message.inheritedHistory": "Inherited history above",
  "message.compaction.running": "Compacting context\u2026",
  "message.compaction.completed": "Compacted {items} history items (~{tokens} tokens)",
  "message.compaction.open": "View compaction summary in the sidebar",
  "message.compaction.notFound": "Summary unavailable: the preview service is unavailable, or the summary record is missing, empty or invalid.",
  "message.compaction.readFailed": "Unable to read the summary",
  "message.compaction.landed": "Earlier history condensed into a summary",
  "message.compaction.commandTitle": "compact",
  "message.think": "Think",
  "message.unknownSurface": "Unknown surface event: {type}",
  "message.unknownBlock": "Unknown content block",
  "message.turnProcess.toolCalls.one": "{count} tool call",
  "message.turnProcess.toolCalls.other": "{count} tool calls",
  "message.turnProcess.messages.one": "{count} message",
  "message.turnProcess.messages.other": "{count} messages",
  "message.turnProcess.subagents.one": "{count} subagent",
  "message.turnProcess.subagents.other": "{count} subagents",
  "message.turnProcess.thoughtForAWhile": "Thought for a while",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "Stopped",
  "message.branch": "Branch into a new conversation",
  "message.branchUnavailable": "Available only on the last message of a completed turn",
  "message.retry.active": "Retrying model request",
  "message.retry.cancelled": "Model request retry cancelled",
  "message.retry.started": "Retried model request",
  "message.continuation.requested": "Requested to continue generation",
  "message.retry.scheduled": "Waiting to retry model request",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds}s",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds}s",
  "message.retry.delay": "Retry delay: ",
  "message.retry.failure": "Failure reason: ",
  "message.retry.inspect": "Inspect",
  "message.failure.auth": "API key is invalid",
  "message.taskStopped": "Task stopped",
  "message.failure.accountSignedOut": "Stopped because you signed out of DeepSeek.",
  "message.failure.interrupted": "The DSH process exited before this turn finished (for example, it was killed, crashed, or timed out while shutting down), so the turn was closed when DSH restarted. Unfinished tool calls have unknown outcomes.",
  "message.failure.accountSignInRequired": "Sign in to DeepSeek and ensure the request destination supports account authentication.",
  "message.failure.quota": "Request quota exhausted.",
  "message.turnError": "This turn failed",
  "message.maxTokens": "Output token limit reached",
  "message.maxTokens.hint": 'The reply was cut off; earlier output is preserved in the conversation. Send "continue" to let the model resume.',
  "message.tokensPerSecond": "{tps} tok/s",
  "message.turnUsage.title": "Turn usage",
  "message.turnUsage.consumed": "Usage {total}",
  "message.turnUsage.model": "Provider / model",
  "message.turnUsage.cacheHit": "Cache hit",
  "message.turnUsage.input": "Uncached input",
  "message.turnUsage.cacheRead": "Cached input",
  "message.turnUsage.cacheWrite": "Cache write",
  "message.turnUsage.output": "Output",
  "message.turnUsage.reasoning": " ({tokens} reasoning)",
  "message.turnUsage.count": "{count} tok",
  "duration.secondUnit": "s",
  "duration.minuteUnit": "m ",
  "duration.hourUnit": "h ",
  "command.running": "Running\u2026",
  "command.failed": "Command failed",
  "command.done": "Completed",
  "command.title": "Command",
  "row.running": "Running",
  "row.failed": "Failed",
  "json.truncated": "\u2026 truncated, {total} characters total",
  "clock.md": "{m}/{d}",
  "clock.ymd": "{y}-{m}-{d}"
};
var ja = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "\u30ED\u30F3\u30B0\u30BF\u30FC\u30F3\u30E2\u30FC\u30C9",
  "resident.switch.hint": "\u30BB\u30C3\u30B7\u30E7\u30F3\u3054\u3068\u306E\u30ED\u30F3\u30B0\u30BF\u30FC\u30F3\u8868\u793A\uFF1B\u65E2\u5B9A\u3067\u30AA\u30F3",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol",
  "resident.settings.subagent.description": "On: child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]). Off: no prompt is injected and the tool reports disabled. Child sessions only; main sessions are unaffected.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "\u5B9F\u884C\u4E2D",
  "resident.status.label.waiting": "\u5F85\u6A5F\u4E2D",
  "resident.status.label.completed": "\u5B8C\u4E86",
  "resident.status.label.failed": "\u5931\u6557",
  "resident.status.label.stopped": "\u505C\u6B62",
  "resident.header.status": "{status}\u3001\u6240\u8981 {duration}",
  "resident.duration.hours": "{hours} \u6642\u9593 {minutes} \u5206 {seconds} \u79D2",
  "resident.duration.minutes": "{minutes} \u5206 {seconds} \u79D2",
  "resident.duration.seconds": "{seconds} \u79D2",
  "resident.stats.title": "\u7D2F\u8A08\u7D71\u8A08",
  "resident.stats.rounds": "\u30E9\u30A6\u30F3\u30C9\xD7{count}",
  "resident.stats.thinking": "\u601D\u8003\xD7{count}",
  "resident.stats.output": "\u51FA\u529B\xD7{count}",
  "resident.stats.tool": "\u30C4\u30FC\u30EB\xD7{count}",
  "resident.stats.record": "\u8A18\u9332\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "\u30EA\u30AF\u30A8\u30B9\u30C8\u3092\u5206\u6790\u4E2D",
  "message.stepProcess.thinkingNext": "{title}\u3001\u6B21\u306E\u30B9\u30C6\u30C3\u30D7\u3092\u691C\u8A0E\u4E2D",
  "message.stepProcess.read": "\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u53D6\u308A\u4E2D",
  "message.stepProcess.readImage": "\u753B\u50CF\u3092\u8AAD\u307F\u53D6\u308A\u4E2D",
  "message.stepProcess.write": "\u30D5\u30A1\u30A4\u30EB\u3092\u66F8\u304D\u8FBC\u307F\u4E2D",
  "message.stepProcess.search": "\u30B3\u30FC\u30C9\u3092\u691C\u7D22\u4E2D",
  "message.stepProcess.edit": "\u30D5\u30A1\u30A4\u30EB\u3092\u7DE8\u96C6\u4E2D",
  "message.stepProcess.commands": "\u30B3\u30DE\u30F3\u30C9\u3092\u5B9F\u884C\u4E2D",
  "message.stepProcess.code": "\u30B3\u30FC\u30C9\u3092\u5B9F\u884C\u4E2D",
  "message.stepProcess.webSearch": "\u30A6\u30A7\u30D6\u3092\u691C\u7D22\u4E2D",
  "message.stepProcess.webFetch": "\u30A6\u30A7\u30D6\u30DA\u30FC\u30B8\u3092\u95B2\u89A7\u4E2D",
  "message.stepProcess.subagents": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u3092\u8ABF\u6574\u4E2D",
  "message.stepProcess.plan": "\u8A08\u753B\u3092\u66F4\u65B0\u4E2D",
  "message.stepProcess.questions": "\u64CD\u4F5C\u3092\u5F85\u6A5F\u4E2D",
  "message.stepProcess.tools": "\u30C4\u30FC\u30EB\u3092\u547C\u3073\u51FA\u3057\u4E2D",
  "message.stepProcess.prepare.read": "\u30D5\u30A1\u30A4\u30EB\u8AAD\u307F\u53D6\u308A\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.readImage": "\u753B\u50CF\u8AAD\u307F\u53D6\u308A\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.write": "\u30D5\u30A1\u30A4\u30EB\u66F8\u304D\u8FBC\u307F\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.search": "\u30B3\u30FC\u30C9\u691C\u7D22\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.edit": "\u30D5\u30A1\u30A4\u30EB\u7DE8\u96C6\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.commands": "\u30B3\u30DE\u30F3\u30C9\u5B9F\u884C\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.code": "\u30B3\u30FC\u30C9\u5B9F\u884C\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.webSearch": "\u30A6\u30A7\u30D6\u691C\u7D22\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.webFetch": "\u30A6\u30A7\u30D6\u30DA\u30FC\u30B8\u95B2\u89A7\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.subagents": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u8ABF\u6574\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.plan": "\u8A08\u753B\u66F4\u65B0\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.questions": "\u8CEA\u554F\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.prepare.tools": "\u30C4\u30FC\u30EB\u547C\u3073\u51FA\u3057\u306E\u6E96\u5099\u4E2D",
  "message.stepProcess.done.thinking": "\u5206\u6790\u5B8C\u4E86",
  "message.stepProcess.done.read": "\u30D5\u30A1\u30A4\u30EB\u3092\u8AAD\u307F\u53D6\u308A\u307E\u3057\u305F",
  "message.stepProcess.done.readImage": "\u753B\u50CF\u3092\u8AAD\u307F\u53D6\u308A\u307E\u3057\u305F",
  "message.stepProcess.done.write": "\u30D5\u30A1\u30A4\u30EB\u3092\u66F8\u304D\u8FBC\u307F\u307E\u3057\u305F",
  "message.stepProcess.done.search": "\u30B3\u30FC\u30C9\u3092\u691C\u7D22\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.edit": "\u30D5\u30A1\u30A4\u30EB\u3092\u7DE8\u96C6\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.commands": "\u30B3\u30DE\u30F3\u30C9\u3092\u5B9F\u884C\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.code": "\u30B3\u30FC\u30C9\u3092\u5B9F\u884C\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.webSearch": "\u30A6\u30A7\u30D6\u3092\u691C\u7D22\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.webFetch": "\u30A6\u30A7\u30D6\u30DA\u30FC\u30B8\u3092\u95B2\u89A7\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.subagents": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u3092\u8ABF\u6574\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.plan": "\u8A08\u753B\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.questions": "\u8CEA\u554F\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.tools": "\u30C4\u30FC\u30EB\u3092\u547C\u3073\u51FA\u3057\u307E\u3057\u305F",
  "message.stepProcess.done.context": "\u30B3\u30F3\u30C6\u30AD\u30B9\u30C8\u3092\u6CE8\u5165\u3057\u307E\u3057\u305F",
  "message.stepProcess.joinTwo": "{first}\u3068{second}",
  "message.stepProcess.comma": "\u3001",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title}\u306A\u3069",
  "message.trigger.request": "\u5B9F\u884C\u304C\u8981\u6C42\u3055\u308C\u307E\u3057\u305F",
  "message.trigger.goal": "\u76EE\u6A19\u3092\u7D99\u7D9A\u4E2D",
  "message.trigger.agent": "\u30BF\u30B9\u30AF\u30E1\u30C3\u30BB\u30FC\u30B8\u3092\u53D7\u4FE1\u3057\u307E\u3057\u305F",
  "message.trigger.team": "\u30C1\u30FC\u30E0\u30E1\u30C3\u30BB\u30FC\u30B8\u3092\u53D7\u4FE1\u3057\u307E\u3057\u305F",
  "message.trigger.subagent": "\u30B5\u30D6\u30BF\u30B9\u30AF\u306E\u72B6\u614B\u304C\u66F4\u65B0\u3055\u308C\u307E\u3057\u305F",
  "message.trigger.subagent.completed": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u5B9F\u884C\u304C\u5B8C\u4E86\u3057\u307E\u3057\u305F",
  "message.trigger.subagent.aborted": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u5B9F\u884C\u304C\u505C\u6B62\u3057\u307E\u3057\u305F",
  "message.trigger.subagent.error": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u5B9F\u884C\u304C\u5931\u6557\u3057\u307E\u3057\u305F",
  "message.trigger.subagent.maxTokens": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u304C\u30C8\u30FC\u30AF\u30F3\u306E\u4E0A\u9650\u306B\u9054\u3057\u307E\u3057\u305F",
  "message.trigger.subagent.refusal": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u304C\u30BF\u30B9\u30AF\u3092\u62D2\u5426\u3057\u307E\u3057\u305F",
  "message.trigger.subagent.unknown": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u5B9F\u884C\u304C\u4E88\u671F\u305B\u305A\u7D42\u4E86\u3057\u307E\u3057\u305F",
  "message.trigger.github": "GitHub\u30A4\u30D9\u30F3\u30C8\u3092\u53D7\u4FE1\u3057\u307E\u3057\u305F",
  "message.trigger.webhook": "\u5916\u90E8\u30A4\u30D9\u30F3\u30C8\u3092\u53D7\u4FE1\u3057\u307E\u3057\u305F",
  "message.trigger.schedule": "\u81EA\u52D5\u5316\u30BF\u30B9\u30AF",
  "message.trigger.job": "\u30D0\u30C3\u30AF\u30B0\u30E9\u30A6\u30F3\u30C9\u30BF\u30B9\u30AF\u304C\u66F4\u65B0\u3055\u308C\u307E\u3057\u305F",
  "message.trigger.plugin": "\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u72B6\u614B\u304C\u66F4\u65B0\u3055\u308C\u307E\u3057\u305F",
  "message.trigger.explanation": "\u3053\u306E\u901A\u77E5\u304C\u3053\u306E\u5FDC\u7B54\u306E\u30C8\u30EA\u30AC\u30FC\u3068\u306A\u308A\u307E\u3057\u305F\u3002",
  "message.turnProcess.worked": "\u5B8C\u4E86",
  "message.turnProcess.took": "\u5B8C\u4E86\u307E\u3067 ",
  "message.turnProcess.failed": "\u5931\u6557",
  "view.chat": "\u30C1\u30E3\u30C3\u30C8",
  "image.open": "\u753B\u50CF\u3092\u5168\u753B\u9762\u8868\u793A",
  "image.loading": "\u753B\u50CF\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
  "image.failed": "\u753B\u50CF\u30D7\u30EC\u30D3\u30E5\u30FC\u3092\u5229\u7528\u3067\u304D\u307E\u305B\u3093",
  "image.dialog": "\u753B\u50CF\u30D7\u30EC\u30D3\u30E5\u30FC",
  "image.close": "\u753B\u50CF\u30D7\u30EC\u30D3\u30E5\u30FC\u3092\u9589\u3058\u308B",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}\u79D2",
  "duration.compactMinutes": "{minutes}\u5206{seconds}\u79D2",
  "duration.milliseconds": "{milliseconds}ms",
  "stats.counts": "{turns}\u30BF\u30FC\u30F3 {steps}\u30B9\u30C6\u30C3\u30D7",
  "stats.cacheHit": "\u30AD\u30E3\u30C3\u30B7\u30E5\u30D2\u30C3\u30C8 {percent}%",
  "stats.dialog.title": "\u30BB\u30C3\u30B7\u30E7\u30F3\u7D71\u8A08",
  "stats.dialog.usageTitle": "\u30C8\u30FC\u30AF\u30F3\u4F7F\u7528\u91CF",
  "stats.dialog.llmTime": "LLM\u6642\u9593",
  "stats.dialog.toolTime": "\u30C4\u30FC\u30EB\u6642\u9593",
  "stats.dialog.ttft": "\u5E73\u5747\u521D\u56DE\u30C8\u30FC\u30AF\u30F3\u6642\u9593\uFF08TTFT\uFF09",
  "stats.dialog.speed": "\u6BCE\u79D2\u30C8\u30FC\u30AF\u30F3\u6570\uFF08TPS\uFF09",
  "chat.loadingHistory": "\u5C65\u6B74\u3092\u8AAD\u307F\u8FBC\u307F\u4E2D\u2026",
  "chat.loadError": "\u5C65\u6B74\u306E\u8AAD\u307F\u8FBC\u307F\u306B\u5931\u6557\u3057\u307E\u3057\u305F: {message}\uFF08{code}\uFF09",
  "chat.loadOlder": "\u4EE5\u524D\u3092\u8AAD\u307F\u8FBC\u3080",
  "chat.loadingOlder": "\u8AAD\u307F\u8FBC\u307F\u4E2D",
  "chat.processingOlder": "\u51E6\u7406\u4E2D",
  "chat.retryOlder": "\u518D\u8AAD\u307F\u8FBC\u307F",
  "chat.historyStart": "\u4F1A\u8A71\u306E\u5148\u982D\u3067\u3059",
  "chat.toBottom": "\u6700\u4E0B\u90E8\u3078\u623B\u308B",
  "chat.deepDiving": "\u6DF1\u6398\u308A\u4E2D",
  "chat.deepDivingFor": "{duration} \u306E\u9593\u6DF1\u304F\u5206\u6790\u4E2D \xB7\xB7\xB7",
  "chat.turnNavigation.label": "\u30BF\u30FC\u30F3\u79FB\u52D5",
  "chat.turnNavigation.jump": "\u30BF\u30FC\u30F3 {turn} \u3078\u79FB\u52D5",
  "chat.turnNavigation.jumpLoad": "\u8AAD\u307F\u8FBC\u3093\u3067\u30BF\u30FC\u30F3 {turn} \u3078\u79FB\u52D5",
  "chat.turnNavigation.turn": "\u30BF\u30FC\u30F3 {turn}",
  "settings.performance.title": "\u30D1\u30D5\u30A9\u30FC\u30DE\u30F3\u30B9\u3068\u4F7F\u7528\u72B6\u6CC1",
  "settings.performance.description": "\u30D1\u30D5\u30A9\u30FC\u30DE\u30F3\u30B9\u3068\u4F7F\u7528\u72B6\u6CC1\u306E\u8868\u793A\u91CF\u3092\u9078\u629E",
  "settings.performance.compact": "\u30B3\u30F3\u30D1\u30AF\u30C8",
  "settings.performance.detailed": "\u8A73\u7D30",
  "settings.links.title": "\u30C1\u30E3\u30C3\u30C8\u30EA\u30F3\u30AF\u3092\u958B\u304F\u5834\u6240",
  "settings.links.description": "Web \u30EA\u30F3\u30AF\u3092\u958B\u304F\u5834\u6240\u3092\u9078\u629E",
  "settings.links.sidebar": "\u30A2\u30D7\u30EA\u5185\u30B5\u30A4\u30C9\u30D0\u30FC",
  "settings.links.newTab": "\u65E2\u5B9A\u306E\u30D6\u30E9\u30A6\u30B6\u30FC",
  "settings.transcript.title": "\u4F5C\u696D\u306E\u8A73\u7D30",
  "settings.transcript.description": "\u30C4\u30FC\u30EB\u547C\u3073\u51FA\u3057\u306E\u8868\u793A\u8A73\u7D30\u5EA6\u3092\u9078\u629E",
  "settings.collapse.title": "\u4F5C\u696D\u8A73\u7D30\u3092\u6298\u308A\u305F\u305F\u3080\u30BF\u30A4\u30DF\u30F3\u30B0",
  "settings.collapse.description": "\u4F5C\u696D\u8A73\u7D30\u3092\u81EA\u52D5\u3067\u6298\u308A\u305F\u305F\u3080\u30BF\u30A4\u30DF\u30F3\u30B0\u3092\u9078\u629E",
  "settings.collapse.completion": "\u5B8C\u4E86\u6642",
  "settings.collapse.nextInput": "\u6B21\u306E\u30E1\u30C3\u30BB\u30FC\u30B8\u9001\u4FE1\u6642",
  "settings.foldedReplies.title": "\u6298\u308A\u305F\u305F\u307F\u5F8C\u306E\u8FD4\u4FE1",
  "settings.foldedReplies.description": "\u4F5C\u696D\u8A73\u7D30\u306E\u6298\u308A\u305F\u305F\u307F\u6642\u306B\u8868\u793A\u3059\u308B\u30A2\u30B7\u30B9\u30BF\u30F3\u30C8\u306E\u8FD4\u4FE1\u3092\u9078\u629E",
  "settings.foldedReplies.all": "\u3059\u3079\u3066\u306E\u8FD4\u4FE1",
  "settings.foldedReplies.final": "\u6700\u7D42\u56DE\u7B54\u306E\u307F",
  "settings.transcript.compact": "\u30B3\u30F3\u30D1\u30AF\u30C8",
  "settings.transcript.standard": "\u6A19\u6E96",
  "settings.transcript.detailed": "\u8A73\u7D30",
  "settings.transcript.verbose": "\u5197\u9577",
  "fileOpen.title": "\u30D5\u30A1\u30A4\u30EB\u3092\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F",
  "fileOpen.unknown": "\u3053\u306E\u30D5\u30A1\u30A4\u30EB\u3092\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F",
  "message.extraBlock": "\u8FFD\u52A0\u306E\u30B3\u30F3\u30C6\u30F3\u30C4\u30D6\u30ED\u30C3\u30AF",
  "message.systemPrompt": "\u30B7\u30B9\u30C6\u30E0\u30D7\u30ED\u30F3\u30D7\u30C8",
  "message.systemPromptUpdate": "\u30B7\u30B9\u30C6\u30E0\u30D7\u30ED\u30F3\u30D7\u30C8\u306E\u66F4\u65B0",
  "message.systemSection.added": "\u8FFD\u52A0 {name}",
  "message.systemSection.updated": "\u66F4\u65B0 {name}",
  "message.systemSection.cleared": "\u30AF\u30EA\u30A2 {name}",
  "message.systemSection.reordered": "\u4E26\u3079\u66FF\u3048 {name}",
  "message.systemSection.removed": "\u524A\u9664 {name}",
  "message.systemSection.unchanged": "\u5909\u66F4\u306A\u3057 {name}",
  "message.systemPromptReset": "\u4EE5\u524D\u306E\u6307\u793A\u3092\u3059\u3079\u3066\u7F6E\u304D\u63DB\u3048\u307E\u3059",
  "message.systemPromptSections": "{count} \u30BB\u30AF\u30B7\u30E7\u30F3",
  "message.toolAdded": "\u30C4\u30FC\u30EB\u3092\u8FFD\u52A0: {name}",
  "message.toolRemoved": "\u30C4\u30FC\u30EB\u3092\u524A\u9664: {name}",
  "message.toolsAdded": "\u8FFD\u52A0: {names}",
  "message.toolsAddedCount": "{count} \u4EF6\u8FFD\u52A0",
  "message.toolsChanged": "{added} \u4EF6\u8FFD\u52A0\u3001{removed} \u4EF6\u524A\u9664",
  "message.toolsRemoved": "\u524A\u9664: {names}",
  "message.toolsRemovedCount": "{count} \u4EF6\u524A\u9664",
  "message.toolsUpdated": "\u30C4\u30FC\u30EB\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F",
  "message.contextInjection": "\u30B3\u30F3\u30C6\u30AD\u30B9\u30C8\u6CE8\u5165",
  "message.contextRecall": "\u30BB\u30C3\u30B7\u30E7\u30F3\u306E\u547C\u3073\u51FA\u3057",
  "message.referenceSummary": "\u53C2\u7167\u30BB\u30C3\u30B7\u30E7\u30F3 \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "\u8AAD\u307F\u8FBC\u307F\u6E08\u307F",
  "message.context.instructions.added": "\u8FFD\u52A0\u6E08\u307F",
  "message.context.instructions.updated": "\u66F4\u65B0\u6E08\u307F",
  "message.context.instructions.removed": "\u524A\u9664\u6E08\u307F",
  "message.context.catalog.replaced": "\u7F6E\u63DB\u30AB\u30BF\u30ED\u30B0",
  "message.context.catalog.more": "\u2026 \u4ED6 {count} \u4EF6",
  "message.context.snapshot.supersedes": "\u4EE5\u524D\u306E\u30B9\u30CA\u30C3\u30D7\u30B7\u30E7\u30C3\u30C8\u3092\u7F6E\u304D\u63DB\u3048\u307E\u3059",
  "message.context.relay.from": "\u30BB\u30C3\u30B7\u30E7\u30F3 {session} \u304B\u3089",
  "message.context.recall.counts": "{retained} \u4EF6\u4FDD\u6301 \xB7 {omitted} \u4EF6\u9664\u5916",
  "message.context.recall.truncated": "\u5207\u308A\u8A70\u3081\u6E08\u307F",
  "message.compaction": "\u30B3\u30F3\u30C6\u30AD\u30B9\u30C8\u3092\u5727\u7E2E\u3057\u307E\u3057\u305F",
  "message.inheritedHistory": "\u3053\u3053\u307E\u3067\u306F\u5F15\u304D\u7D99\u3044\u3060\u5C65\u6B74\u3067\u3059",
  "message.compaction.running": "\u30B3\u30F3\u30C6\u30AD\u30B9\u30C8\u3092\u5727\u7E2E\u4E2D\u2026",
  "message.compaction.completed": "\u5C65\u6B74 {items} \u4EF6\u3092\u5727\u7E2E\u3057\u307E\u3057\u305F\uFF08\u7D04 {tokens} \u30C8\u30FC\u30AF\u30F3\uFF09",
  "message.compaction.open": "\u5727\u7E2E\u306E\u8981\u7D04\u3092\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u8868\u793A",
  "message.compaction.notFound": "\u8981\u7D04\u3092\u5229\u7528\u3067\u304D\u307E\u305B\u3093\u3002\u30D7\u30EC\u30D3\u30E5\u30FC\u30B5\u30FC\u30D3\u30B9\u304C\u5229\u7528\u3067\u304D\u306A\u3044\u304B\u3001\u8981\u7D04\u304C\u5B58\u5728\u3057\u306A\u3044\u3001\u7A7A\u3001\u307E\u305F\u306F\u7121\u52B9\u3067\u3059\u3002",
  "message.compaction.readFailed": "\u8981\u7D04\u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093",
  "message.compaction.landed": "\u4EE5\u524D\u306E\u5C65\u6B74\u3092\u8981\u7D04\u306B\u5727\u7E2E\u3057\u307E\u3057\u305F",
  "message.compaction.commandTitle": "compact",
  "message.think": "\u601D\u8003",
  "message.unknownSurface": "\u4E0D\u660E\u306A\u30B5\u30FC\u30D5\u30A7\u30B9\u30A4\u30D9\u30F3\u30C8: {type}",
  "message.unknownBlock": "\u4E0D\u660E\u306A\u30B3\u30F3\u30C6\u30F3\u30C4\u30D6\u30ED\u30C3\u30AF",
  "message.turnProcess.toolCalls.one": "\u30C4\u30FC\u30EB\u547C\u3073\u51FA\u3057 {count} \u4EF6",
  "message.turnProcess.toolCalls.other": "\u30C4\u30FC\u30EB\u547C\u3073\u51FA\u3057 {count} \u4EF6",
  "message.turnProcess.messages.one": "\u30E1\u30C3\u30BB\u30FC\u30B8 {count} \u4EF6",
  "message.turnProcess.messages.other": "\u30E1\u30C3\u30BB\u30FC\u30B8 {count} \u4EF6",
  "message.turnProcess.subagents.one": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8 {count} \u4EF6",
  "message.turnProcess.subagents.other": "\u30B5\u30D6\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8 {count} \u4EF6",
  "message.turnProcess.thoughtForAWhile": "\u3057\u3070\u3089\u304F\u601D\u8003\u3057\u307E\u3057\u305F",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "\u505C\u6B62\u3057\u307E\u3057\u305F",
  "message.branch": "\u65B0\u3057\u3044\u4F1A\u8A71\u306B\u5206\u5C90",
  "message.branchUnavailable": "\u5B8C\u4E86\u3057\u305F\u30BF\u30FC\u30F3\u306E\u6700\u5F8C\u306E\u30E1\u30C3\u30BB\u30FC\u30B8\u3067\u306E\u307F\u5229\u7528\u3067\u304D\u307E\u3059",
  "message.retry.active": "\u30E2\u30C7\u30EB\u30EA\u30AF\u30A8\u30B9\u30C8\u3092\u518D\u8A66\u884C\u4E2D",
  "message.retry.cancelled": "\u30E2\u30C7\u30EB\u30EA\u30AF\u30A8\u30B9\u30C8\u306E\u518D\u8A66\u884C\u3092\u30AD\u30E3\u30F3\u30BB\u30EB\u3057\u307E\u3057\u305F",
  "message.retry.started": "\u30E2\u30C7\u30EB\u30EA\u30AF\u30A8\u30B9\u30C8\u3092\u518D\u8A66\u884C\u3057\u307E\u3057\u305F",
  "message.continuation.requested": "\u751F\u6210\u306E\u7D9A\u884C\u3092\u30EA\u30AF\u30A8\u30B9\u30C8\u3057\u307E\u3057\u305F",
  "message.retry.scheduled": "\u30E2\u30C7\u30EB\u30EA\u30AF\u30A8\u30B9\u30C8\u306E\u518D\u8A66\u884C\u5F85\u3061\u3067\u3059",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds}\u79D2",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds}\u79D2",
  "message.retry.delay": "\u518D\u8A66\u884C\u307E\u3067\u306E\u5F85\u6A5F\u6642\u9593: ",
  "message.retry.failure": "\u5931\u6557\u7406\u7531: ",
  "message.retry.inspect": "\u691C\u67FB",
  "message.failure.auth": "API\u30AD\u30FC\u304C\u7121\u52B9\u3067\u3059",
  "message.taskStopped": "\u30BF\u30B9\u30AF\u3092\u505C\u6B62\u3057\u307E\u3057\u305F",
  "message.failure.accountSignedOut": "DeepSeek\u304B\u3089\u30ED\u30B0\u30A2\u30A6\u30C8\u3057\u305F\u305F\u3081\u505C\u6B62\u3057\u307E\u3057\u305F\u3002",
  "message.failure.interrupted": "\u3053\u306E\u30BF\u30FC\u30F3\u304C\u5B8C\u4E86\u3059\u308B\u524D\u306BDSH\u30D7\u30ED\u30BB\u30B9\u304C\u7D42\u4E86\u3057\u305F\u305F\u3081\uFF08\u5F37\u5236\u7D42\u4E86\u3001\u30AF\u30E9\u30C3\u30B7\u30E5\u3001\u30B7\u30E3\u30C3\u30C8\u30C0\u30A6\u30F3\u4E2D\u306E\u30BF\u30A4\u30E0\u30A2\u30A6\u30C8\u306A\u3069\uFF09\u3001DSH\u306E\u518D\u8D77\u52D5\u6642\u306B\u30BF\u30FC\u30F3\u306F\u9589\u3058\u3089\u308C\u307E\u3057\u305F\u3002\u672A\u5B8C\u4E86\u306E\u30C4\u30FC\u30EB\u547C\u3073\u51FA\u3057\u306E\u7D50\u679C\u306F\u4E0D\u660E\u3067\u3059\u3002",
  "message.failure.accountSignInRequired": "DeepSeek\u306B\u30ED\u30B0\u30A4\u30F3\u3057\u3001\u30EA\u30AF\u30A8\u30B9\u30C8\u5148\u304C\u30A2\u30AB\u30A6\u30F3\u30C8\u8A8D\u8A3C\u306B\u5BFE\u5FDC\u3057\u3066\u3044\u308B\u3053\u3068\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  "message.failure.quota": "\u30EA\u30AF\u30A8\u30B9\u30C8\u306E\u30AF\u30A9\u30FC\u30BF\u3092\u4F7F\u3044\u5207\u308A\u307E\u3057\u305F\u3002",
  "message.turnError": "\u3053\u306E\u30BF\u30FC\u30F3\u306F\u5931\u6557\u3057\u307E\u3057\u305F",
  "message.maxTokens": "\u51FA\u529B\u30C8\u30FC\u30AF\u30F3\u306E\u4E0A\u9650\u306B\u9054\u3057\u307E\u3057\u305F",
  "message.maxTokens.hint": "\u5FDC\u7B54\u304C\u9014\u4E2D\u3067\u6253\u3061\u5207\u3089\u308C\u307E\u3057\u305F\u3002\u305D\u308C\u307E\u3067\u306E\u51FA\u529B\u306F\u4F1A\u8A71\u306B\u4FDD\u6301\u3055\u308C\u3066\u3044\u307E\u3059\u3002\u300C\u7D9A\u3051\u3066\u300D\u3068\u9001\u4FE1\u3059\u308B\u3068\u30E2\u30C7\u30EB\u304C\u518D\u958B\u3057\u307E\u3059\u3002",
  "message.tokensPerSecond": "{tps} tok/s",
  "message.turnUsage.title": "\u30BF\u30FC\u30F3\u306E\u4F7F\u7528\u91CF",
  "message.turnUsage.consumed": "\u4F7F\u7528\u91CF {total}",
  "message.turnUsage.model": "\u30D7\u30ED\u30D0\u30A4\u30C0\u30FC / \u30E2\u30C7\u30EB",
  "message.turnUsage.cacheHit": "\u30AD\u30E3\u30C3\u30B7\u30E5\u30D2\u30C3\u30C8",
  "message.turnUsage.input": "\u672A\u30AD\u30E3\u30C3\u30B7\u30E5\u306E\u5165\u529B",
  "message.turnUsage.cacheRead": "\u30AD\u30E3\u30C3\u30B7\u30E5\u6E08\u307F\u5165\u529B",
  "message.turnUsage.cacheWrite": "\u30AD\u30E3\u30C3\u30B7\u30E5\u66F8\u304D\u8FBC\u307F",
  "message.turnUsage.output": "\u51FA\u529B",
  "message.turnUsage.reasoning": " (\u63A8\u8AD6 {tokens})",
  "message.turnUsage.count": "{count} tok",
  "duration.secondUnit": "\u79D2",
  "duration.minuteUnit": "\u5206 ",
  "duration.hourUnit": "\u6642\u9593 ",
  "command.running": "\u5B9F\u884C\u4E2D\u2026",
  "command.failed": "\u30B3\u30DE\u30F3\u30C9\u304C\u5931\u6557\u3057\u307E\u3057\u305F",
  "command.done": "\u5B8C\u4E86",
  "command.title": "\u30B3\u30DE\u30F3\u30C9",
  "row.running": "\u5B9F\u884C\u4E2D",
  "row.failed": "\u5931\u6557",
  "json.truncated": "\u2026 \u7701\u7565\u8868\u793A\u3001\u5168{total}\u6587\u5B57",
  "clock.md": "{m}/{d}",
  "clock.ymd": "{y}-{m}-{d}"
};
var es = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "Long-turn mode",
  "resident.switch.hint": "Per-session long-turn process view; default on",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol",
  "resident.settings.subagent.description": "On: child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]). Off: no prompt is injected and the tool reports disabled. Child sessions only; main sessions are unaffected.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "Running",
  "resident.status.label.waiting": "Waiting",
  "resident.status.label.completed": "Completed",
  "resident.status.label.failed": "Failed",
  "resident.status.label.stopped": "Stopped",
  "resident.header.status": "{status}, took {duration}",
  "resident.duration.hours": "{hours}h {minutes}m {seconds}s",
  "resident.duration.minutes": "{minutes}m {seconds}s",
  "resident.duration.seconds": "{seconds}s",
  "resident.stats.title": "Cumulative stats",
  "resident.stats.rounds": "Rounds\xD7{count}",
  "resident.stats.thinking": "Thinking\xD7{count}",
  "resident.stats.output": "Output\xD7{count}",
  "resident.stats.tool": "Tools\xD7{count}",
  "resident.stats.record": "Records\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "Analizando la solicitud",
  "message.stepProcess.thinkingNext": "{title}, pensando en el siguiente paso",
  "message.stepProcess.read": "Leyendo archivos",
  "message.stepProcess.readImage": "Leyendo im\xE1genes",
  "message.stepProcess.write": "Escribir archivos",
  "message.stepProcess.search": "c\xF3digo de b\xFAsqueda",
  "message.stepProcess.edit": "Editar archivos",
  "message.stepProcess.commands": "Ejecutar comandos",
  "message.stepProcess.code": "C\xF3digo en ejecuci\xF3n",
  "message.stepProcess.webSearch": "buscando en la web",
  "message.stepProcess.webFetch": "Visitar p\xE1ginas web",
  "message.stepProcess.subagents": "Subagentes coordinadores",
  "message.stepProcess.plan": "Actualizando el plan",
  "message.stepProcess.questions": "Esperando tu acci\xF3n",
  "message.stepProcess.tools": "herramientas de llamada",
  "message.stepProcess.prepare.read": "Prepar\xE1ndose para leer archivos",
  "message.stepProcess.prepare.readImage": "Prepar\xE1ndose para leer im\xE1genes",
  "message.stepProcess.prepare.write": "Prepar\xE1ndose para escribir archivos",
  "message.stepProcess.prepare.search": "Prepar\xE1ndose para buscar el c\xF3digo",
  "message.stepProcess.prepare.edit": "Prepar\xE1ndose para editar archivos",
  "message.stepProcess.prepare.commands": "Prepar\xE1ndose para ejecutar comandos",
  "message.stepProcess.prepare.code": "Prepar\xE1ndose para ejecutar c\xF3digo",
  "message.stepProcess.prepare.webSearch": "Prepar\xE1ndose para buscar en la web",
  "message.stepProcess.prepare.webFetch": "Prepar\xE1ndose para visitar p\xE1ginas web",
  "message.stepProcess.prepare.subagents": "Prepar\xE1ndose para coordinar subagentes",
  "message.stepProcess.prepare.plan": "Prepar\xE1ndose para actualizar el plan",
  "message.stepProcess.prepare.questions": "Preparando preguntas",
  "message.stepProcess.prepare.tools": "Preparando llamadas a herramientas",
  "message.stepProcess.done.thinking": "An\xE1lisis completado",
  "message.stepProcess.done.read": "leer archivos",
  "message.stepProcess.done.readImage": "Leer im\xE1genes",
  "message.stepProcess.done.write": "Escribi\xF3 archivos",
  "message.stepProcess.done.search": "c\xF3digo buscado",
  "message.stepProcess.done.edit": "Archivos editados",
  "message.stepProcess.done.commands": "Comandos ejecutados",
  "message.stepProcess.done.code": "c\xF3digo ejecutado",
  "message.stepProcess.done.webSearch": "Busqu\xE9 en la web",
  "message.stepProcess.done.webFetch": "Paginas web visitadas",
  "message.stepProcess.done.subagents": "Subagentes coordinados",
  "message.stepProcess.done.plan": "Actualizado el plan",
  "message.stepProcess.done.questions": "preguntas hechas",
  "message.stepProcess.done.tools": "herramientas llamadas",
  "message.stepProcess.done.context": "Contexto inyectado",
  "message.stepProcess.joinTwo": "{first} y {second}",
  "message.stepProcess.comma": ", ",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title}, etc.",
  "message.trigger.request": "Ejecuci\xF3n solicitada",
  "message.trigger.goal": "Objetivo continuo",
  "message.trigger.agent": "Mensaje de tarea recibido",
  "message.trigger.team": "Mensaje del equipo recibido",
  "message.trigger.subagent": "Estado de subtarea actualizado",
  "message.trigger.subagent.completed": "Ejecuci\xF3n del subagente completada",
  "message.trigger.subagent.aborted": "Ejecuci\xF3n del subagente detenida",
  "message.trigger.subagent.error": "La ejecuci\xF3n del subagente fall\xF3",
  "message.trigger.subagent.maxTokens": "El subagente alcanz\xF3 el l\xEDmite de tokens",
  "message.trigger.subagent.refusal": "El subagente rechaz\xF3 la tarea",
  "message.trigger.subagent.unknown": "La ejecuci\xF3n del subagente termin\xF3 de forma inesperada",
  "message.trigger.github": "Evento GitHub recibido",
  "message.trigger.webhook": "Evento externo recibido",
  "message.trigger.schedule": "Tarea de automatizaci\xF3n",
  "message.trigger.job": "Tarea en segundo plano actualizada",
  "message.trigger.plugin": "Estado del complemento actualizado",
  "message.trigger.explanation": "Esta notificaci\xF3n desencaden\xF3 esta respuesta.",
  "message.turnProcess.worked": "Completado",
  "message.turnProcess.took": "Completado en ",
  "message.turnProcess.failed": "Fallido",
  "view.chat": "Chat",
  "image.open": "Ver imagen completa",
  "image.loading": "Cargando imagen\u2026",
  "image.failed": "Vista previa de la imagen no disponible",
  "image.dialog": "Vista previa de la imagen",
  "image.close": "Cerrar vista previa de la imagen",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}s",
  "duration.compactMinutes": "{minutes}m{seconds}s",
  "duration.milliseconds": "{milliseconds}ms",
  "stats.counts": "{turns} turnos, {steps} pasos",
  "stats.cacheHit": "Aciertos de cach\xE9: {percent}%",
  "stats.dialog.title": "Estad\xEDsticas de sesi\xF3n",
  "stats.dialog.usageTitle": "Uso de tokens",
  "stats.dialog.llmTime": "tiempo de maestr\xEDa",
  "stats.dialog.toolTime": "tiempo de herramienta",
  "stats.dialog.ttft": "Tiempo promedio hasta el primer token (TTFT)",
  "stats.dialog.speed": "Fichas por segundo (TPS)",
  "chat.loadingHistory": "Cargando historial\u2026",
  "chat.loadError": "No se pudo cargar el historial: {message} ({code})",
  "chat.loadOlder": "Cargar antes",
  "chat.loadingOlder": "Cargando anteriores",
  "chat.processingOlder": "Procesando",
  "chat.retryOlder": "Reintentar carga",
  "chat.historyStart": "Inicio de la conversaci\xF3n",
  "chat.toBottom": "Volver al fondo",
  "chat.deepDiving": "Razonamiento profundo",
  "chat.deepDivingFor": "Razonando a fondo durante {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "Navegaci\xF3n por turnos",
  "chat.turnNavigation.jump": "Ir al turno {turn}",
  "chat.turnNavigation.jumpLoad": "Cargar e ir al turno {turn}",
  "chat.turnNavigation.turn": "Turno {turn}",
  "settings.performance.title": "Rendimiento y uso",
  "settings.performance.description": "Elija cu\xE1nta informaci\xF3n de rendimiento y uso desea mostrar",
  "settings.performance.compact": "Compacto",
  "settings.performance.detailed": "Detallado",
  "settings.links.title": "Abrir enlaces de chat en",
  "settings.links.description": "Elija d\xF3nde abrir enlaces web",
  "settings.links.sidebar": "Barra lateral en la aplicaci\xF3n",
  "settings.links.newTab": "Navegador predeterminado",
  "settings.transcript.title": "Detalles del trabajo",
  "settings.transcript.description": "Elija cu\xE1ntos detalles mostrar para las llamadas de herramientas",
  "settings.collapse.title": "Cu\xE1ndo contraer los detalles del trabajo",
  "settings.collapse.description": "Elija cu\xE1ndo contraer autom\xE1ticamente los detalles del trabajo",
  "settings.collapse.completion": "Al finalizar",
  "settings.collapse.nextInput": "En el siguiente mensaje",
  "settings.foldedReplies.title": "Respuestas despu\xE9s del plegado",
  "settings.foldedReplies.description": "Elija qu\xE9 respuestas del asistente permanecen visibles cuando los detalles del trabajo colapsan",
  "settings.foldedReplies.all": "Todas las respuestas",
  "settings.foldedReplies.final": "Solo respuesta final",
  "settings.transcript.compact": "Compacto",
  "settings.transcript.standard": "Est\xE1ndar",
  "settings.transcript.detailed": "Detallado",
  "settings.transcript.verbose": "Detallado",
  "fileOpen.title": "No se pudo abrir el archivo",
  "fileOpen.unknown": "No se pudo abrir este archivo",
  "message.extraBlock": "Bloque de contenido adicional",
  "message.systemPrompt": "Aviso del sistema",
  "message.systemPromptUpdate": "Actualizaci\xF3n del mensaje del sistema",
  "message.systemSection.added": "A\xF1adido {name}",
  "message.systemSection.updated": "Actualizado {name}",
  "message.systemSection.cleared": "Vaciado {name}",
  "message.systemSection.reordered": "Reordenado {name}",
  "message.systemSection.removed": "Eliminado {name}",
  "message.systemSection.unchanged": "Sin cambios {name}",
  "message.systemPromptReset": "Reemplaza todas las instrucciones anteriores",
  "message.systemPromptSections": "{count} secciones",
  "message.toolAdded": "Herramienta agregada: {name}",
  "message.toolRemoved": "Herramienta eliminada: {name}",
  "message.toolsAdded": "A\xF1adido: {names}",
  "message.toolsAddedCount": "{count} a\xF1adido",
  "message.toolsChanged": "{added} agregado, {removed} eliminado",
  "message.toolsRemoved": "Eliminado: {names}",
  "message.toolsRemovedCount": "{count} eliminado",
  "message.toolsUpdated": "Herramientas actualizadas",
  "message.contextInjection": "inyecci\xF3n de contexto",
  "message.contextRecall": "Recuerdo de sesi\xF3n",
  "message.referenceSummary": "Sesi\xF3n referenciada \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "cargado",
  "message.context.instructions.added": "a\xF1adido",
  "message.context.instructions.updated": "actualizado",
  "message.context.instructions.removed": "eliminado",
  "message.context.catalog.replaced": "Cat\xE1logo de repuestos",
  "message.context.catalog.more": "\u2026 {count} m\xE1s",
  "message.context.snapshot.supersedes": "Reemplaza instant\xE1neas anteriores",
  "message.context.relay.from": "De la sesi\xF3n {session}",
  "message.context.recall.counts": "{retained} mantenido \xB7 {omitted} omitido",
  "message.context.recall.truncated": "truncado",
  "message.compaction": "Contexto compactado",
  "message.inheritedHistory": "Historial heredado arriba",
  "message.compaction.running": "Contexto de compactaci\xF3n\u2026",
  "message.compaction.completed": "Elementos del historial {items} compactados (~tokens {tokens})",
  "message.compaction.open": "Ver el resumen de compactaci\xF3n en la barra lateral",
  "message.compaction.notFound": "Resumen no disponible: el servicio no est\xE1 disponible o el registro falta, est\xE1 vac\xEDo o no es v\xE1lido.",
  "message.compaction.readFailed": "No se pudo leer el resumen",
  "message.compaction.landed": "Historial anterior condensado en un resumen",
  "message.compaction.commandTitle": "compacto",
  "message.think": "pensar",
  "message.unknownSurface": "Evento de superficie desconocido: {type}",
  "message.unknownBlock": "Bloque de contenido desconocido",
  "message.turnProcess.toolCalls.one": "Llamada a la herramienta {count}",
  "message.turnProcess.toolCalls.other": "Llamadas a herramientas {count}",
  "message.turnProcess.messages.one": "Mensaje {count}",
  "message.turnProcess.messages.other": "Mensajes {count}",
  "message.turnProcess.subagents.one": "Subagente {count}",
  "message.turnProcess.subagents.other": "Subagentes {count}",
  "message.turnProcess.thoughtForAWhile": "Razon\xF3 durante un tiempo",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "Detenido",
  "message.branch": "Pasar a una nueva conversaci\xF3n",
  "message.branchUnavailable": "Disponible solo en el \xFAltimo mensaje de un turno completado",
  "message.retry.active": "Reintentando solicitud de modelo",
  "message.retry.cancelled": "Reintento de solicitud de modelo cancelado",
  "message.retry.started": "Solicitud de modelo reintentada",
  "message.continuation.requested": "Se ha solicitado continuar la generaci\xF3n",
  "message.retry.scheduled": "Esperando para volver a intentar la solicitud de modelo",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds}s",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds}s",
  "message.retry.delay": "Retraso de reintento: ",
  "message.retry.failure": "Raz\xF3n del fracaso: ",
  "message.retry.inspect": "Inspeccionar",
  "message.failure.auth": "La clave API no es v\xE1lida",
  "message.taskStopped": "Tarea detenida",
  "message.failure.accountSignedOut": "Se detuvo porque cerr\xF3 sesi\xF3n en DeepSeek.",
  "message.failure.interrupted": "El proceso DSH sali\xF3 antes de que terminara este turno (por ejemplo, se detuvo, se estrell\xF3 o se agot\xF3 el tiempo de espera mientras se apagaba), por lo que el turno se cerr\xF3 cuando se reinici\xF3 DSH. Las llamadas a herramientas inacabadas tienen resultados desconocidos.",
  "message.failure.accountSignInRequired": "Inicie sesi\xF3n en DeepSeek y aseg\xFArese de que el destino de la solicitud admita la autenticaci\xF3n de la cuenta.",
  "message.failure.quota": "Solicitud de cupo agotado.",
  "message.turnError": "Este turno fall\xF3",
  "message.maxTokens": "Se alcanz\xF3 el l\xEDmite del token de salida",
  "message.maxTokens.hint": 'La respuesta fue cortada; La salida anterior se conserva en la conversaci\xF3n. Env\xEDe "continuar" para permitir que se reanude el modelo.',
  "message.tokensPerSecond": "{tps} tok/s",
  "message.turnUsage.title": "Uso del turno",
  "message.turnUsage.consumed": "Uso {total}",
  "message.turnUsage.model": "Proveedor / modelo",
  "message.turnUsage.cacheHit": "Aciertos de cach\xE9",
  "message.turnUsage.input": "Entrada sin cach\xE9",
  "message.turnUsage.cacheRead": "Entrada en cach\xE9",
  "message.turnUsage.cacheWrite": "escritura en cach\xE9",
  "message.turnUsage.output": "Salida",
  "message.turnUsage.reasoning": " (razonamiento {tokens})",
  "message.turnUsage.count": "Tok {count}",
  "duration.secondUnit": "s",
  "duration.minuteUnit": "m ",
  "duration.hourUnit": "h ",
  "command.running": "Corriendo\u2026",
  "command.failed": "El comando fall\xF3",
  "command.done": "Completado",
  "command.title": "Comando",
  "row.running": "corriendo",
  "row.failed": "Fallido",
  "json.truncated": "\u2026 truncado, caracteres {total} en total",
  "clock.md": "{m}/{d}",
  "clock.ymd": "{y}-{m}-{d}"
};
var fr = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "Long-turn mode",
  "resident.switch.hint": "Per-session long-turn process view; default on",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol",
  "resident.settings.subagent.description": "On: child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]). Off: no prompt is injected and the tool reports disabled. Child sessions only; main sessions are unaffected.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "Running",
  "resident.status.label.waiting": "Waiting",
  "resident.status.label.completed": "Completed",
  "resident.status.label.failed": "Failed",
  "resident.status.label.stopped": "Stopped",
  "resident.header.status": "{status}, took {duration}",
  "resident.duration.hours": "{hours}h {minutes}m {seconds}s",
  "resident.duration.minutes": "{minutes}m {seconds}s",
  "resident.duration.seconds": "{seconds}s",
  "resident.stats.title": "Cumulative stats",
  "resident.stats.rounds": "Rounds\xD7{count}",
  "resident.stats.thinking": "Thinking\xD7{count}",
  "resident.stats.output": "Output\xD7{count}",
  "resident.stats.tool": "Tools\xD7{count}",
  "resident.stats.record": "Records\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "Analyser la demande",
  "message.stepProcess.thinkingNext": "{title}, r\xE9flexion sur l'\xE9tape suivante",
  "message.stepProcess.read": "Lecture de fichiers",
  "message.stepProcess.readImage": "Lire des images",
  "message.stepProcess.write": "\xC9criture de fichiers",
  "message.stepProcess.search": "Recherche de code",
  "message.stepProcess.edit": "Modification de fichiers",
  "message.stepProcess.commands": "Ex\xE9cuter des commandes",
  "message.stepProcess.code": "Ex\xE9cution du code",
  "message.stepProcess.webSearch": "Recherche sur le Web",
  "message.stepProcess.webFetch": "Visiter des pages Web",
  "message.stepProcess.subagents": "Sous-agents de coordination",
  "message.stepProcess.plan": "Mise \xE0 jour du plan",
  "message.stepProcess.questions": "En attendant votre action",
  "message.stepProcess.tools": "Outils d'appel",
  "message.stepProcess.prepare.read": "Pr\xE9paration \xE0 la lecture de fichiers",
  "message.stepProcess.prepare.readImage": "Se pr\xE9parer \xE0 lire des images",
  "message.stepProcess.prepare.write": "Pr\xE9paration \xE0 l'\xE9criture de fichiers",
  "message.stepProcess.prepare.search": "Pr\xE9paration \xE0 la recherche de code",
  "message.stepProcess.prepare.edit": "Pr\xE9paration \xE0 la modification de fichiers",
  "message.stepProcess.prepare.commands": "Pr\xE9paration \xE0 l'ex\xE9cution de commandes",
  "message.stepProcess.prepare.code": "Pr\xE9paration \xE0 l'ex\xE9cution du code",
  "message.stepProcess.prepare.webSearch": "Se pr\xE9parer \xE0 effectuer une recherche sur le Web",
  "message.stepProcess.prepare.webFetch": "Se pr\xE9parer \xE0 visiter des pages Web",
  "message.stepProcess.prepare.subagents": "Se pr\xE9parer \xE0 coordonner les sous-agents",
  "message.stepProcess.prepare.plan": "Pr\xE9paration de la mise \xE0 jour du plan",
  "message.stepProcess.prepare.questions": "Pr\xE9paration des questions",
  "message.stepProcess.prepare.tools": "Pr\xE9paration des appels d'outils",
  "message.stepProcess.done.thinking": "Analyse termin\xE9e",
  "message.stepProcess.done.read": "Lire des fichiers",
  "message.stepProcess.done.readImage": "Lire des images",
  "message.stepProcess.done.write": "A \xE9crit des fichiers",
  "message.stepProcess.done.search": "Code recherch\xE9",
  "message.stepProcess.done.edit": "Fichiers modifi\xE9s",
  "message.stepProcess.done.commands": "Commandes ex\xE9cut\xE9es",
  "message.stepProcess.done.code": "Code ex\xE9cut\xE9",
  "message.stepProcess.done.webSearch": "J'ai cherch\xE9 sur le Web",
  "message.stepProcess.done.webFetch": "Pages Web visit\xE9es",
  "message.stepProcess.done.subagents": "Sous-agents coordonn\xE9s",
  "message.stepProcess.done.plan": "Plan mis \xE0 jour",
  "message.stepProcess.done.questions": "Questions pos\xE9es",
  "message.stepProcess.done.tools": "Outils appel\xE9s",
  "message.stepProcess.done.context": "Contexte inject\xE9",
  "message.stepProcess.joinTwo": "{first} et {second}",
  "message.stepProcess.comma": ", ",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title}, etc.",
  "message.trigger.request": "Ex\xE9cution demand\xE9e",
  "message.trigger.goal": "Objectif continu",
  "message.trigger.agent": "Message de t\xE2che re\xE7u",
  "message.trigger.team": "Message d'\xE9quipe re\xE7u",
  "message.trigger.subagent": "Statut de la sous-t\xE2che mis \xE0 jour",
  "message.trigger.subagent.completed": "Ex\xE9cution du sous-agent termin\xE9e",
  "message.trigger.subagent.aborted": "Ex\xE9cution du sous-agent arr\xEAt\xE9e",
  "message.trigger.subagent.error": "\xC9chec de l\u2019ex\xE9cution du sous-agent",
  "message.trigger.subagent.maxTokens": "Le sous-agent a atteint la limite de jetons",
  "message.trigger.subagent.refusal": "Le sous-agent a refus\xE9 la t\xE2che",
  "message.trigger.subagent.unknown": "L\u2019ex\xE9cution du sous-agent s\u2019est termin\xE9e de fa\xE7on inattendue",
  "message.trigger.github": "\xC9v\xE9nement GitHub re\xE7u",
  "message.trigger.webhook": "\xC9v\xE9nement externe re\xE7u",
  "message.trigger.schedule": "T\xE2che d'automatisation",
  "message.trigger.job": "T\xE2che en arri\xE8re-plan mise \xE0 jour",
  "message.trigger.plugin": "Statut du plugin mis \xE0 jour",
  "message.trigger.explanation": "Cette notification a d\xE9clench\xE9 cette r\xE9ponse.",
  "message.turnProcess.worked": "Termin\xE9",
  "message.turnProcess.took": "Termin\xE9 en ",
  "message.turnProcess.failed": "\xC9chec",
  "view.chat": "Discussion",
  "image.open": "Voir l'image compl\xE8te",
  "image.loading": "Chargement de l'image\u2026",
  "image.failed": "Aper\xE7u de l'image indisponible",
  "image.dialog": "Aper\xE7u de l'image",
  "image.close": "Fermer l'aper\xE7u de l'image",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}s",
  "duration.compactMinutes": "{minutes}m{seconds}s",
  "duration.milliseconds": "{milliseconds}ms",
  "stats.counts": "{turns} tours, {steps} \xE9tapes",
  "stats.cacheHit": "Taux de r\xE9ussite du cache : {percent} %",
  "stats.dialog.title": "Statistiques de session",
  "stats.dialog.usageTitle": "Utilisation des jetons",
  "stats.dialog.llmTime": "Temps LLM",
  "stats.dialog.toolTime": "Temps d'outil",
  "stats.dialog.ttft": "Temps moyen jusqu'au premier jeton (TTFT)",
  "stats.dialog.speed": "Jetons par seconde (TPS)",
  "chat.loadingHistory": "Chargement de l'historique\u2026",
  "chat.loadError": "\xC9chec du chargement de l'historique\xA0: {message} ({code})",
  "chat.loadOlder": "Charger plus t\xF4t",
  "chat.loadingOlder": "Chargement en cours",
  "chat.processingOlder": "Traitement en cours",
  "chat.retryOlder": "R\xE9essayer",
  "chat.historyStart": "D\xE9but de la conversation",
  "chat.toBottom": "Retour en bas",
  "chat.deepDiving": "R\xE9flexion approfondie",
  "chat.deepDivingFor": "R\xE9flexion approfondie depuis {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "Navigation entre les tours",
  "chat.turnNavigation.jump": "Aller au tour {turn}",
  "chat.turnNavigation.jumpLoad": "Charger et aller au tour {turn}",
  "chat.turnNavigation.turn": "Tour {turn}",
  "settings.performance.title": "Performances et utilisation",
  "settings.performance.description": "Choisissez la quantit\xE9 d'informations sur les performances et l'utilisation \xE0 afficher",
  "settings.performance.compact": "Compacte",
  "settings.performance.detailed": "D\xE9taill\xE9",
  "settings.links.title": "Ouvrir les liens de discussion dans",
  "settings.links.description": "Choisissez o\xF9 ouvrir les liens Web",
  "settings.links.sidebar": "Barre lat\xE9rale dans l'application",
  "settings.links.newTab": "Navigateur par d\xE9faut",
  "settings.transcript.title": "D\xE9tails du travail",
  "settings.transcript.description": "Choisissez le niveau de d\xE9tails \xE0 afficher pour les appels d'outils",
  "settings.collapse.title": "Quand r\xE9duire les d\xE9tails du travail",
  "settings.collapse.description": "Choisissez quand r\xE9duire automatiquement les d\xE9tails du travail",
  "settings.collapse.completion": "\xC0 la fin",
  "settings.collapse.nextInput": "Au prochain message",
  "settings.foldedReplies.title": "R\xE9ponses apr\xE8s le repli",
  "settings.foldedReplies.description": "Choisissez quelles r\xE9ponses de l'assistant restent visibles lorsque les d\xE9tails du travail sont r\xE9duits",
  "settings.foldedReplies.all": "Toutes les r\xE9ponses",
  "settings.foldedReplies.final": "R\xE9ponse finale seulement",
  "settings.transcript.compact": "Compacte",
  "settings.transcript.standard": "Norme",
  "settings.transcript.detailed": "D\xE9taill\xE9",
  "settings.transcript.verbose": "Verbeux",
  "fileOpen.title": "Impossible d'ouvrir le fichier",
  "fileOpen.unknown": "Impossible d'ouvrir ce fichier",
  "message.extraBlock": "Bloc de contenu suppl\xE9mentaire",
  "message.systemPrompt": "Invite syst\xE8me",
  "message.systemPromptUpdate": "Mise \xE0 jour de l'invite du syst\xE8me",
  "message.systemSection.added": "Ajout\xE9 {name}",
  "message.systemSection.updated": "Mis \xE0 jour {name}",
  "message.systemSection.cleared": "Vid\xE9 {name}",
  "message.systemSection.reordered": "R\xE9ordonn\xE9 {name}",
  "message.systemSection.removed": "Supprim\xE9 {name}",
  "message.systemSection.unchanged": "Inchang\xE9 {name}",
  "message.systemPromptReset": "Remplace toutes les instructions pr\xE9c\xE9dentes",
  "message.systemPromptSections": "{count} sections",
  "message.toolAdded": "Outil ajout\xE9\xA0: {name}",
  "message.toolRemoved": "Outil supprim\xE9\xA0: {name}",
  "message.toolsAdded": "Ajout\xE9\xA0: {names}",
  "message.toolsAddedCount": "{count} ajout\xE9",
  "message.toolsChanged": "{added} ajout\xE9, {removed} supprim\xE9",
  "message.toolsRemoved": "Supprim\xE9\xA0: {names}",
  "message.toolsRemovedCount": "{count} supprim\xE9",
  "message.toolsUpdated": "Outils mis \xE0 jour",
  "message.contextInjection": "Injection de contexte",
  "message.contextRecall": "Rappel de session",
  "message.referenceSummary": "S\xE9ance r\xE9f\xE9renc\xE9e \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "charg\xE9",
  "message.context.instructions.added": "ajout\xE9",
  "message.context.instructions.updated": "mis \xE0 jour",
  "message.context.instructions.removed": "supprim\xE9",
  "message.context.catalog.replaced": "Catalogue de remplacement",
  "message.context.catalog.more": "\u2026 {count} plus",
  "message.context.snapshot.supersedes": "Remplace les instantan\xE9s pr\xE9c\xE9dents",
  "message.context.relay.from": "De la s\xE9ance {session}",
  "message.context.recall.counts": "{retained} conserv\xE9 \xB7 {omitted} omis",
  "message.context.recall.truncated": "tronqu\xE9",
  "message.compaction": "Contexte compact\xE9",
  "message.inheritedHistory": "Historique h\xE9rit\xE9 ci-dessus",
  "message.compaction.running": "Contexte de compactage\u2026",
  "message.compaction.completed": "\xC9l\xE9ments d'historique {items} compact\xE9s (~jetons {tokens})",
  "message.compaction.open": "Afficher le r\xE9sum\xE9 de compactage dans le panneau lat\xE9ral",
  "message.compaction.notFound": "R\xE9sum\xE9 indisponible : le service est indisponible ou le r\xE9sum\xE9 est absent, vide ou invalide.",
  "message.compaction.readFailed": "Impossible de lire le r\xE9sum\xE9",
  "message.compaction.landed": "Historique ant\xE9rieur condens\xE9 en r\xE9sum\xE9",
  "message.compaction.commandTitle": "compacte",
  "message.think": "Pensez",
  "message.unknownSurface": "\xC9v\xE9nement de surface inconnu\xA0: {type}",
  "message.unknownBlock": "Bloc de contenu inconnu",
  "message.turnProcess.toolCalls.one": "Appel d'outil {count}",
  "message.turnProcess.toolCalls.other": "Appels d'outil {count}",
  "message.turnProcess.messages.one": "Message {count}",
  "message.turnProcess.messages.other": "Messages {count}",
  "message.turnProcess.subagents.one": "Sous-agent {count}",
  "message.turnProcess.subagents.other": "Sous-agents {count}",
  "message.turnProcess.thoughtForAWhile": "R\xE9flexion pendant un moment",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "Arr\xEAt\xE9",
  "message.branch": "Lancez-vous dans une nouvelle conversation",
  "message.branchUnavailable": "Disponible uniquement sur le dernier message d'un tour termin\xE9",
  "message.retry.active": "Nouvelle tentative de demande de mod\xE8le",
  "message.retry.cancelled": "Nouvelle tentative de demande de mod\xE8le annul\xE9e",
  "message.retry.started": "Demande de mod\xE8le r\xE9essay\xE9e",
  "message.continuation.requested": "Suite de la g\xE9n\xE9ration demand\xE9e",
  "message.retry.scheduled": "En attente de r\xE9essayer la demande de mod\xE8le",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds}",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds} s",
  "message.retry.delay": "D\xE9lai de nouvelle tentative\xA0: ",
  "message.retry.failure": "Raison de l'\xE9chec\xA0: ",
  "message.retry.inspect": "Inspecter",
  "message.failure.auth": "La cl\xE9 API n'est pas valide",
  "message.taskStopped": "T\xE2che arr\xEAt\xE9e",
  "message.failure.accountSignedOut": "Arr\xEAt\xE9 car vous vous \xEAtes d\xE9connect\xE9 de DeepSeek.",
  "message.failure.interrupted": "Le processus DSH s'est termin\xE9 avant la fin de ce tour (par exemple, il a \xE9t\xE9 arr\xEAt\xE9, s'est \xE9cras\xE9 ou a expir\xE9 lors de l'arr\xEAt), de sorte que le tour a \xE9t\xE9 ferm\xE9 lorsque DSH a red\xE9marr\xE9. Les appels d\u2019outils inachev\xE9s ont des r\xE9sultats inconnus.",
  "message.failure.accountSignInRequired": "Connectez-vous \xE0 DeepSeek et assurez-vous que la destination de la demande prend en charge l'authentification du compte.",
  "message.failure.quota": "Quota de demandes \xE9puis\xE9.",
  "message.turnError": "Ce tour a \xE9chou\xE9",
  "message.maxTokens": "Limite de jetons de sortie atteinte",
  "message.maxTokens.hint": "La r\xE9ponse fut coup\xE9e ; la sortie ant\xE9rieure est conserv\xE9e dans la conversation. Envoyez \xAB\xA0continuer\xA0\xBB pour laisser le mod\xE8le reprendre.",
  "message.tokensPerSecond": "{tps} jetons/s",
  "message.turnUsage.title": "Consommation du tour",
  "message.turnUsage.consumed": "Utilisation {total}",
  "message.turnUsage.model": "Fournisseur / mod\xE8le",
  "message.turnUsage.cacheHit": "Taux de r\xE9ussite du cache",
  "message.turnUsage.input": "Entr\xE9e non mise en cache",
  "message.turnUsage.cacheRead": "Entr\xE9e en cache",
  "message.turnUsage.cacheWrite": "\xC9criture en cache",
  "message.turnUsage.output": "Sortie",
  "message.turnUsage.reasoning": " (raisonnement {tokens})",
  "message.turnUsage.count": "Jeton {count}",
  "duration.secondUnit": "s",
  "duration.minuteUnit": "m ",
  "duration.hourUnit": "h ",
  "command.running": "Courir\u2026",
  "command.failed": "La commande a \xE9chou\xE9",
  "command.done": "Termin\xE9",
  "command.title": "Commande",
  "row.running": "Courir",
  "row.failed": "\xC9chec",
  "json.truncated": "\u2026 tronqu\xE9, nombre total de caract\xE8res {total}",
  "clock.md": "{m}/{d}",
  "clock.ymd": "{y}-{m}-{d}"
};
var de = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "Long-turn mode",
  "resident.switch.hint": "Per-session long-turn process view; default on",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol",
  "resident.settings.subagent.description": "On: child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]). Off: no prompt is injected and the tool reports disabled. Child sessions only; main sessions are unaffected.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "Running",
  "resident.status.label.waiting": "Waiting",
  "resident.status.label.completed": "Completed",
  "resident.status.label.failed": "Failed",
  "resident.status.label.stopped": "Stopped",
  "resident.header.status": "{status}, took {duration}",
  "resident.duration.hours": "{hours}h {minutes}m {seconds}s",
  "resident.duration.minutes": "{minutes}m {seconds}s",
  "resident.duration.seconds": "{seconds}s",
  "resident.stats.title": "Cumulative stats",
  "resident.stats.rounds": "Rounds\xD7{count}",
  "resident.stats.thinking": "Thinking\xD7{count}",
  "resident.stats.output": "Output\xD7{count}",
  "resident.stats.tool": "Tools\xD7{count}",
  "resident.stats.record": "Records\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "Analyse der Anfrage",
  "message.stepProcess.thinkingNext": "{title}, \xDCberlegung zum n\xE4chsten Schritt",
  "message.stepProcess.read": "Dateien lesen",
  "message.stepProcess.readImage": "Bilder lesen",
  "message.stepProcess.write": "Dateien schreiben",
  "message.stepProcess.search": "Code wird gesucht",
  "message.stepProcess.edit": "Bearbeiten von Dateien",
  "message.stepProcess.commands": "Befehle ausf\xFChren",
  "message.stepProcess.code": "Ausf\xFChren von Code",
  "message.stepProcess.webSearch": "Suche im Internet",
  "message.stepProcess.webFetch": "Besuch von Webseiten",
  "message.stepProcess.subagents": "Koordinierende Unteragenten",
  "message.stepProcess.plan": "Aktualisierung des Plans",
  "message.stepProcess.questions": "Ich warte auf Ihre Aktion",
  "message.stepProcess.tools": "Aufrufende Werkzeuge",
  "message.stepProcess.prepare.read": "Vorbereitung zum Lesen von Dateien",
  "message.stepProcess.prepare.readImage": "Vorbereitung zum Lesen von Bildern",
  "message.stepProcess.prepare.write": "Vorbereitung zum Schreiben von Dateien",
  "message.stepProcess.prepare.search": "Vorbereiten der Codesuche",
  "message.stepProcess.prepare.edit": "Vorbereitung zum Bearbeiten von Dateien",
  "message.stepProcess.prepare.commands": "Vorbereitung zum Ausf\xFChren von Befehlen",
  "message.stepProcess.prepare.code": "Vorbereiten, Code auszuf\xFChren",
  "message.stepProcess.prepare.webSearch": "Bereiten Sie sich auf die Suche im Internet vor",
  "message.stepProcess.prepare.webFetch": "Vorbereitung auf den Besuch von Webseiten",
  "message.stepProcess.prepare.subagents": "Vorbereitung zur Koordinierung von Subagenten",
  "message.stepProcess.prepare.plan": "Vorbereitung zur Aktualisierung des Plans",
  "message.stepProcess.prepare.questions": "Fragen vorbereiten",
  "message.stepProcess.prepare.tools": "Toolaufrufe vorbereiten",
  "message.stepProcess.done.thinking": "Analyse abgeschlossen",
  "message.stepProcess.done.read": "Dateien lesen",
  "message.stepProcess.done.readImage": "Bilder lesen",
  "message.stepProcess.done.write": "Dateien geschrieben",
  "message.stepProcess.done.search": "Gesuchter Code",
  "message.stepProcess.done.edit": "Bearbeitete Dateien",
  "message.stepProcess.done.commands": "Befehle ausgef\xFChrt",
  "message.stepProcess.done.code": "Code ausgef\xFChrt",
  "message.stepProcess.done.webSearch": "Habe das Internet durchsucht",
  "message.stepProcess.done.webFetch": "Besuchte Webseiten",
  "message.stepProcess.done.subagents": "Koordinierte Unteragenten",
  "message.stepProcess.done.plan": "Plan aktualisiert",
  "message.stepProcess.done.questions": "Gestellte Fragen",
  "message.stepProcess.done.tools": "Werkzeuge genannt",
  "message.stepProcess.done.context": "Kontext injiziert",
  "message.stepProcess.joinTwo": "{first} und {second}",
  "message.stepProcess.comma": ", ",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title} usw.",
  "message.trigger.request": "Ausf\xFChrung beantragt",
  "message.trigger.goal": "Weiterf\xFChrendes Ziel",
  "message.trigger.agent": "Aufgabennachricht erhalten",
  "message.trigger.team": "Teamnachricht erhalten",
  "message.trigger.subagent": "Unteraufgabenstatus aktualisiert",
  "message.trigger.subagent.completed": "Ausf\xFChrung des Subagenten abgeschlossen",
  "message.trigger.subagent.aborted": "Ausf\xFChrung des Subagenten gestoppt",
  "message.trigger.subagent.error": "Ausf\xFChrung des Subagenten fehlgeschlagen",
  "message.trigger.subagent.maxTokens": "Subagent hat das Token-Limit erreicht",
  "message.trigger.subagent.refusal": "Subagent hat die Aufgabe abgelehnt",
  "message.trigger.subagent.unknown": "Ausf\xFChrung des Subagenten unerwartet beendet",
  "message.trigger.github": "GitHub-Ereignis empfangen",
  "message.trigger.webhook": "Externes Ereignis empfangen",
  "message.trigger.schedule": "Automatisierungsaufgabe",
  "message.trigger.job": "Hintergrundaufgabe aktualisiert",
  "message.trigger.plugin": "Plugin-Status aktualisiert",
  "message.trigger.explanation": "Diese Benachrichtigung hat diese Reaktion ausgel\xF6st.",
  "message.turnProcess.worked": "Abgeschlossen",
  "message.turnProcess.took": "Fertiggestellt in ",
  "message.turnProcess.failed": "Fehlgeschlagen",
  "view.chat": "Chat",
  "image.open": "Vollst\xE4ndiges Bild anzeigen",
  "image.loading": "Bild wird geladen\u2026",
  "image.failed": "Bildvorschau nicht verf\xFCgbar",
  "image.dialog": "Bildvorschau",
  "image.close": "Bildvorschau schlie\xDFen",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}s",
  "duration.compactMinutes": "{minutes}m{seconds}s",
  "duration.milliseconds": "{milliseconds}ms",
  "stats.counts": "{turns} Runden, {steps} Schritte",
  "stats.cacheHit": "Cache-Treffer: {percent}%",
  "stats.dialog.title": "Sitzungsstatistiken",
  "stats.dialog.usageTitle": "Token-Nutzung",
  "stats.dialog.llmTime": "LLM-Zeit",
  "stats.dialog.toolTime": "Werkzeugzeit",
  "stats.dialog.ttft": "Durchschnittliche Zeit bis zum ersten Token (TTFT)",
  "stats.dialog.speed": "Token pro Sekunde (TPS)",
  "chat.loadingHistory": "Verlauf wird geladen\u2026",
  "chat.loadError": "Fehler beim Laden des Verlaufs: {message} ({code})",
  "chat.loadOlder": "Fr\xFCher laden",
  "chat.loadingOlder": "Wird geladen",
  "chat.processingOlder": "Wird verarbeitet",
  "chat.retryOlder": "Erneut laden",
  "chat.historyStart": "Anfang der Unterhaltung",
  "chat.toBottom": "Zur\xFCck nach unten",
  "chat.deepDiving": "Gr\xFCndliches Nachdenken",
  "chat.deepDivingFor": "Gr\xFCndliches Nachdenken seit {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "Rundennavigation",
  "chat.turnNavigation.jump": "Zu Runde {turn} springen",
  "chat.turnNavigation.jumpLoad": "Runde {turn} laden und \xF6ffnen",
  "chat.turnNavigation.turn": "Runde {turn}",
  "settings.performance.title": "Leistung und Nutzung",
  "settings.performance.description": "W\xE4hlen Sie aus, wie viele Leistungs- und Nutzungsinformationen angezeigt werden sollen",
  "settings.performance.compact": "Kompakt",
  "settings.performance.detailed": "Ausf\xFChrlich",
  "settings.links.title": "\xD6ffnen Sie Chat-Links in",
  "settings.links.description": "W\xE4hlen Sie aus, wo Weblinks ge\xF6ffnet werden sollen",
  "settings.links.sidebar": "In-App-Seitenleiste",
  "settings.links.newTab": "Standardbrowser",
  "settings.transcript.title": "Arbeitsdetails",
  "settings.transcript.description": "W\xE4hlen Sie aus, wie viele Details f\xFCr Werkzeugaufrufe angezeigt werden sollen",
  "settings.collapse.title": "Wann Arbeitsdetails minimiert werden sollten",
  "settings.collapse.description": "W\xE4hlen Sie aus, wann Arbeitsdetails automatisch ausgeblendet werden sollen",
  "settings.collapse.completion": "Nach Fertigstellung",
  "settings.collapse.nextInput": "Bei der n\xE4chsten Nachricht",
  "settings.foldedReplies.title": "Antworten nach dem Einklappen",
  "settings.foldedReplies.description": "W\xE4hlen Sie aus, welche Assistentenantworten sichtbar bleiben, wenn die Arbeitsdetails ausgeblendet werden",
  "settings.foldedReplies.all": "Alle Antworten",
  "settings.foldedReplies.final": "Nur die endg\xFCltige Antwort",
  "settings.transcript.compact": "Kompakt",
  "settings.transcript.standard": "Standard",
  "settings.transcript.detailed": "Ausf\xFChrlich",
  "settings.transcript.verbose": "Ausf\xFChrlich",
  "fileOpen.title": "Datei konnte nicht ge\xF6ffnet werden",
  "fileOpen.unknown": "Diese Datei konnte nicht ge\xF6ffnet werden",
  "message.extraBlock": "Zus\xE4tzlicher Inhaltsblock",
  "message.systemPrompt": "Systemaufforderung",
  "message.systemPromptUpdate": "Aktualisierung der Systemaufforderung",
  "message.systemSection.added": "Hinzugef\xFCgt {name}",
  "message.systemSection.updated": "Aktualisiert {name}",
  "message.systemSection.cleared": "Geleert {name}",
  "message.systemSection.reordered": "Neu angeordnet {name}",
  "message.systemSection.removed": "Entfernt {name}",
  "message.systemSection.unchanged": "Unver\xE4ndert {name}",
  "message.systemPromptReset": "Ersetzt alle fr\xFCheren Anweisungen",
  "message.systemPromptSections": "{count} Abschnitte",
  "message.toolAdded": "Tool hinzugef\xFCgt: {name}",
  "message.toolRemoved": "Entferntes Werkzeug: {name}",
  "message.toolsAdded": "Hinzugef\xFCgt: {names}",
  "message.toolsAddedCount": "{count} hinzugef\xFCgt",
  "message.toolsChanged": "{added} hinzugef\xFCgt, {removed} entfernt",
  "message.toolsRemoved": "Entfernt: {names}",
  "message.toolsRemovedCount": "{count} entfernt",
  "message.toolsUpdated": "Werkzeuge aktualisiert",
  "message.contextInjection": "Kontextinjektion",
  "message.contextRecall": "Sitzungsr\xFCckruf",
  "message.referenceSummary": "Referenzierte Sitzung \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "geladen",
  "message.context.instructions.added": "hinzugef\xFCgt",
  "message.context.instructions.updated": "aktualisiert",
  "message.context.instructions.removed": "entfernt",
  "message.context.catalog.replaced": "Ersatzkatalog",
  "message.context.catalog.more": "\u2026 {count} mehr",
  "message.context.snapshot.supersedes": "Ersetzt fr\xFChere Schnappsch\xFCsse",
  "message.context.relay.from": "Aus der Sitzung {session}",
  "message.context.recall.counts": "{retained} beibehalten \xB7 {omitted} weggelassen",
  "message.context.recall.truncated": "abgeschnitten",
  "message.compaction": "Kontext verdichtet",
  "message.inheritedHistory": "\xDCbernommener Verlauf oben",
  "message.compaction.running": "Kontext verdichten\u2026",
  "message.compaction.completed": "Komprimierte {items}-Verlaufselemente (~{tokens}-Tokens)",
  "message.compaction.open": "Zusammenfassung der Komprimierung in der Seitenleiste anzeigen",
  "message.compaction.notFound": "Zusammenfassung nicht verf\xFCgbar: Der Dienst ist nicht verf\xFCgbar oder der Eintrag fehlt, ist leer oder ung\xFCltig.",
  "message.compaction.readFailed": "Zusammenfassung konnte nicht gelesen werden",
  "message.compaction.landed": "Fr\xFCherer Verlauf zu einer Zusammenfassung verdichtet",
  "message.compaction.commandTitle": "kompakt",
  "message.think": "Denken Sie nach",
  "message.unknownSurface": "Unbekanntes Oberfl\xE4chenereignis: {type}",
  "message.unknownBlock": "Unbekannter Inhaltsblock",
  "message.turnProcess.toolCalls.one": "Werkzeugaufruf {count}",
  "message.turnProcess.toolCalls.other": "{count} Toolaufrufe",
  "message.turnProcess.messages.one": "{count}-Nachricht",
  "message.turnProcess.messages.other": "{count}-Nachrichten",
  "message.turnProcess.subagents.one": "{count}-Subagent",
  "message.turnProcess.subagents.other": "{count}-Subagenten",
  "message.turnProcess.thoughtForAWhile": "Eine Weile nachgedacht",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "Angehalten",
  "message.branch": "Verzweigen Sie in ein neues Gespr\xE4ch",
  "message.branchUnavailable": "Nur verf\xFCgbar bei der letzten Nachricht einer abgeschlossenen Runde",
  "message.retry.active": "Modellanforderung wird erneut versucht",
  "message.retry.cancelled": "Wiederholungsversuch der Modellanforderung abgebrochen",
  "message.retry.started": "Modellanfrage erneut versucht",
  "message.continuation.requested": "Fortsetzung der Generierung angefordert",
  "message.retry.scheduled": "Warten auf erneuten Versuch der Modellanforderung",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds}s",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds}s",
  "message.retry.delay": "Wiederholungsverz\xF6gerung: ",
  "message.retry.failure": "Fehlergrund: ",
  "message.retry.inspect": "Inspizieren",
  "message.failure.auth": "Der API-Schl\xFCssel ist ung\xFCltig",
  "message.taskStopped": "Aufgabe gestoppt",
  "message.failure.accountSignedOut": "Gestoppt, weil Sie sich von DeepSeek abgemeldet haben.",
  "message.failure.interrupted": "Der DSH-Prozess wurde beendet, bevor dieser Zug beendet war (z. B. wurde er beendet, st\xFCrzte ab oder es kam zu einer Zeit\xFCberschreitung beim Herunterfahren), sodass der Zug geschlossen wurde, als DSH neu gestartet wurde. Unvollendete Werkzeugaufrufe haben unbekannte Ergebnisse.",
  "message.failure.accountSignInRequired": "Melden Sie sich bei DeepSeek an und stellen Sie sicher, dass das Anforderungsziel die Kontoauthentifizierung unterst\xFCtzt.",
  "message.failure.quota": "Anforderungskontingent ausgesch\xF6pft.",
  "message.turnError": "Diese Runde ist fehlgeschlagen",
  "message.maxTokens": "Ausgabe-Token-Limit erreicht",
  "message.maxTokens.hint": "Die Antwort wurde abgeschnitten; Fr\xFChere Ausgaben bleiben in der Konversation erhalten. Senden Sie \u201EWeiter\u201C, um das Modell fortzusetzen.",
  "message.tokensPerSecond": "{tps} tok/s",
  "message.turnUsage.title": "Rundenverbrauch",
  "message.turnUsage.consumed": "Verwendung {total}",
  "message.turnUsage.model": "Anbieter / Modell",
  "message.turnUsage.cacheHit": "Cache-Treffer",
  "message.turnUsage.input": "Nicht zwischengespeicherte Eingabe",
  "message.turnUsage.cacheRead": "Zwischengespeicherte Eingabe",
  "message.turnUsage.cacheWrite": "Cache-Schreiben",
  "message.turnUsage.output": "Ausgabe",
  "message.turnUsage.reasoning": " ({tokens}-Argumentation)",
  "message.turnUsage.count": "{count}-Token",
  "duration.secondUnit": "s",
  "duration.minuteUnit": "m ",
  "duration.hourUnit": "h ",
  "command.running": "Laufen\u2026",
  "command.failed": "Der Befehl ist fehlgeschlagen",
  "command.done": "Abgeschlossen",
  "command.title": "Befehl",
  "row.running": "Laufen",
  "row.failed": "Fehlgeschlagen",
  "json.truncated": "\u2026 gek\xFCrzt, {total} Zeichen insgesamt",
  "clock.md": "{m}/{d}",
  "clock.ymd": "{y}-{m}-{d}"
};
var ru = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "Long-turn mode",
  "resident.switch.hint": "Per-session long-turn process view; default on",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol",
  "resident.settings.subagent.description": "On: child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]). Off: no prompt is injected and the tool reports disabled. Child sessions only; main sessions are unaffected.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "Running",
  "resident.status.label.waiting": "Waiting",
  "resident.status.label.completed": "Completed",
  "resident.status.label.failed": "Failed",
  "resident.status.label.stopped": "Stopped",
  "resident.header.status": "{status}, took {duration}",
  "resident.duration.hours": "{hours}h {minutes}m {seconds}s",
  "resident.duration.minutes": "{minutes}m {seconds}s",
  "resident.duration.seconds": "{seconds}s",
  "resident.stats.title": "Cumulative stats",
  "resident.stats.rounds": "Rounds\xD7{count}",
  "resident.stats.thinking": "Thinking\xD7{count}",
  "resident.stats.output": "Output\xD7{count}",
  "resident.stats.tool": "Tools\xD7{count}",
  "resident.stats.record": "Records\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "\u0410\u043D\u0430\u043B\u0438\u0437 \u0437\u0430\u043F\u0440\u043E\u0441\u0430",
  "message.stepProcess.thinkingNext": "{title}, \u043E\u0431\u0434\u0443\u043C\u044B\u0432\u0430\u0435\u0442 \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u0448\u0430\u0433",
  "message.stepProcess.read": "\u0427\u0442\u0435\u043D\u0438\u0435 \u0444\u0430\u0439\u043B\u043E\u0432",
  "message.stepProcess.readImage": "\u0427\u0442\u0435\u043D\u0438\u0435 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0439",
  "message.stepProcess.write": "\u0417\u0430\u043F\u0438\u0441\u044C \u0444\u0430\u0439\u043B\u043E\u0432",
  "message.stepProcess.search": "\u041F\u043E\u0438\u0441\u043A \u0432 \u043A\u043E\u0434\u0435",
  "message.stepProcess.edit": "\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0444\u0430\u0439\u043B\u043E\u0432",
  "message.stepProcess.commands": "\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435 \u043A\u043E\u043C\u0430\u043D\u0434",
  "message.stepProcess.code": "\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435 \u043A\u043E\u0434\u0430",
  "message.stepProcess.webSearch": "\u041F\u043E\u0438\u0441\u043A \u0432 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442\u0435",
  "message.stepProcess.webFetch": "\u041F\u043E\u0441\u0435\u0449\u0435\u043D\u0438\u0435 \u0432\u0435\u0431-\u0441\u0442\u0440\u0430\u043D\u0438\u0446",
  "message.stepProcess.subagents": "\u041A\u043E\u043E\u0440\u0434\u0438\u043D\u0430\u0446\u0438\u044F \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u043E\u0432",
  "message.stepProcess.plan": "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 \u043F\u043B\u0430\u043D\u0430",
  "message.stepProcess.questions": "\u041E\u0436\u0438\u0434\u0430\u043D\u0438\u0435 \u0432\u0430\u0448\u0438\u0445 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0439",
  "message.stepProcess.tools": "\u0412\u044B\u0437\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432",
  "message.stepProcess.prepare.read": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u0447\u0442\u0435\u043D\u0438\u044E \u0444\u0430\u0439\u043B\u043E\u0432",
  "message.stepProcess.prepare.readImage": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u0447\u0442\u0435\u043D\u0438\u044E \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0439",
  "message.stepProcess.prepare.write": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u0437\u0430\u043F\u0438\u0441\u0438 \u0444\u0430\u0439\u043B\u043E\u0432",
  "message.stepProcess.prepare.search": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043F\u043E\u0438\u0441\u043A\u0443 \u0432 \u043A\u043E\u0434\u0435",
  "message.stepProcess.prepare.edit": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044E \u0444\u0430\u0439\u043B\u043E\u0432",
  "message.stepProcess.prepare.commands": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044E \u043A\u043E\u043C\u0430\u043D\u0434",
  "message.stepProcess.prepare.code": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044E \u043A\u043E\u0434\u0430",
  "message.stepProcess.prepare.webSearch": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043F\u043E\u0438\u0441\u043A\u0443 \u0432 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442\u0435",
  "message.stepProcess.prepare.webFetch": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043F\u043E\u0441\u0435\u0449\u0435\u043D\u0438\u044E \u0432\u0435\u0431-\u0441\u0442\u0440\u0430\u043D\u0438\u0446",
  "message.stepProcess.prepare.subagents": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043A\u043E\u043E\u0440\u0434\u0438\u043D\u0430\u0446\u0438\u0438 \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u043E\u0432",
  "message.stepProcess.prepare.plan": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044E \u043F\u043B\u0430\u043D\u0430",
  "message.stepProcess.prepare.questions": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u0432\u043E\u043F\u0440\u043E\u0441\u043E\u0432",
  "message.stepProcess.prepare.tools": "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432",
  "message.stepProcess.done.thinking": "\u0410\u043D\u0430\u043B\u0438\u0437 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D",
  "message.stepProcess.done.read": "\u041F\u0440\u043E\u0447\u0438\u0442\u0430\u043B \u0444\u0430\u0439\u043B\u044B",
  "message.stepProcess.done.readImage": "\u041F\u0440\u043E\u0447\u0438\u0442\u0430\u043B \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F",
  "message.stepProcess.done.write": "\u0417\u0430\u043F\u0438\u0441\u0430\u043B \u0444\u0430\u0439\u043B\u044B",
  "message.stepProcess.done.search": "\u0418\u0441\u043A\u0430\u043B \u0432 \u043A\u043E\u0434\u0435",
  "message.stepProcess.done.edit": "\u041E\u0442\u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043B \u0444\u0430\u0439\u043B\u044B",
  "message.stepProcess.done.commands": "\u0412\u044B\u043F\u043E\u043B\u043D\u0438\u043B \u043A\u043E\u043C\u0430\u043D\u0434\u044B",
  "message.stepProcess.done.code": "\u0412\u044B\u043F\u043E\u043B\u043D\u0438\u043B \u043A\u043E\u0434",
  "message.stepProcess.done.webSearch": "\u0418\u0441\u043A\u0430\u043B \u0432 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442\u0435",
  "message.stepProcess.done.webFetch": "\u041F\u043E\u0441\u0435\u0442\u0438\u043B \u0432\u0435\u0431-\u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B",
  "message.stepProcess.done.subagents": "\u041A\u043E\u043E\u0440\u0434\u0438\u043D\u0438\u0440\u043E\u0432\u0430\u043B \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u043E\u0432",
  "message.stepProcess.done.plan": "\u041E\u0431\u043D\u043E\u0432\u0438\u043B \u043F\u043B\u0430\u043D",
  "message.stepProcess.done.questions": "\u0417\u0430\u0434\u0430\u043B \u0432\u043E\u043F\u0440\u043E\u0441\u044B",
  "message.stepProcess.done.tools": "\u0412\u044B\u0437\u0432\u0430\u043B \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u044B",
  "message.stepProcess.done.context": "\u041A\u043E\u043D\u0442\u0435\u043A\u0441\u0442 \u0432\u043D\u0435\u0434\u0440\u0451\u043D",
  "message.stepProcess.joinTwo": "{first} \u0438 {second}",
  "message.stepProcess.comma": ", ",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title} \u0438 \u0442. \u0434.",
  "message.trigger.request": "\u0417\u0430\u043F\u0440\u043E\u0448\u0435\u043D\u043E \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435",
  "message.trigger.goal": "\u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0435\u043D\u0438\u0435 \u0440\u0430\u0431\u043E\u0442\u044B \u043D\u0430\u0434 \u0446\u0435\u043B\u044C\u044E",
  "message.trigger.agent": "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043E \u0437\u0430\u0434\u0430\u0447\u0435 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E",
  "message.trigger.team": "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043E\u0442 \u043A\u043E\u043C\u0430\u043D\u0434\u044B \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E",
  "message.trigger.subagent": "\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u043E\u0434\u0437\u0430\u0434\u0430\u0447\u0438 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D",
  "message.trigger.subagent.completed": "\u0420\u0430\u0431\u043E\u0442\u0430 \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430",
  "message.trigger.subagent.aborted": "\u0420\u0430\u0431\u043E\u0442\u0430 \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u0430 \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0430",
  "message.trigger.subagent.error": "\u0420\u0430\u0431\u043E\u0442\u0430 \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044C \u0441 \u043E\u0448\u0438\u0431\u043A\u043E\u0439",
  "message.trigger.subagent.maxTokens": "\u0421\u0443\u0431\u0430\u0433\u0435\u043D\u0442 \u0434\u043E\u0441\u0442\u0438\u0433 \u043B\u0438\u043C\u0438\u0442\u0430 \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "message.trigger.subagent.refusal": "\u0421\u0443\u0431\u0430\u0433\u0435\u043D\u0442 \u043E\u0442\u043A\u0430\u0437\u0430\u043B\u0441\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u044F\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443",
  "message.trigger.subagent.unknown": "\u0420\u0430\u0431\u043E\u0442\u0430 \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u0430 \u043D\u0435\u043E\u0436\u0438\u0434\u0430\u043D\u043D\u043E \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044C",
  "message.trigger.github": "\u0421\u043E\u0431\u044B\u0442\u0438\u0435 GitHub \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E",
  "message.trigger.webhook": "\u041F\u043E\u043B\u0443\u0447\u0435\u043D\u043E \u0432\u043D\u0435\u0448\u043D\u0435\u0435 \u0441\u043E\u0431\u044B\u0442\u0438\u0435",
  "message.trigger.schedule": "\u0417\u0430\u0434\u0430\u0447\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0437\u0430\u0446\u0438\u0438",
  "message.trigger.job": "\u0424\u043E\u043D\u043E\u0432\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0430",
  "message.trigger.plugin": "\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u043B\u0430\u0433\u0438\u043D\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D",
  "message.trigger.explanation": "\u042D\u0442\u043E \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u0432\u044B\u0437\u0432\u0430\u043B\u043E \u044D\u0442\u043E\u0442 \u043E\u0442\u0432\u0435\u0442.",
  "message.turnProcess.worked": "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E",
  "message.turnProcess.took": "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E \u0437\u0430 ",
  "message.turnProcess.failed": "\u041E\u0448\u0438\u0431\u043A\u0430",
  "view.chat": "\u0427\u0430\u0442",
  "image.open": "\u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0435\u0442\u044C \u043F\u043E\u043B\u043D\u043E\u0435 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435",
  "image.loading": "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F\u2026",
  "image.failed": "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D",
  "image.dialog": "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F",
  "image.close": "\u0417\u0430\u043A\u0440\u044B\u0442\u044C \u043F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F",
  "number.groupSeparator": "\xA0",
  "duration.compactSeconds": "{seconds} \u0441",
  "duration.compactMinutes": "{minutes} \u043C\u0438\u043D {seconds} \u0441",
  "duration.milliseconds": "{milliseconds} \u043C\u0441",
  "stats.counts": "\u0425\u043E\u0434\u043E\u0432: {turns}, \u0448\u0430\u0433\u043E\u0432: {steps}",
  "stats.cacheHit": "\u041F\u043E\u043F\u0430\u0434\u0430\u043D\u0438\u0435 \u0432 \u043A\u044D\u0448: {percent}%",
  "stats.dialog.title": "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u0441\u0435\u0441\u0441\u0438\u0438",
  "stats.dialog.usageTitle": "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "stats.dialog.llmTime": "\u0412\u0440\u0435\u043C\u044F \u0440\u0430\u0431\u043E\u0442\u044B \u043C\u043E\u0434\u0435\u043B\u0438",
  "stats.dialog.toolTime": "\u0412\u0440\u0435\u043C\u044F \u0440\u0430\u0431\u043E\u0442\u044B \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432",
  "stats.dialog.ttft": "\u0421\u0440\u0435\u0434\u043D\u0435\u0435 \u0432\u0440\u0435\u043C\u044F \u0434\u043E \u043F\u0435\u0440\u0432\u043E\u0433\u043E \u0442\u043E\u043A\u0435\u043D\u0430 (TTFT)",
  "stats.dialog.speed": "\u0422\u043E\u043A\u0435\u043D\u043E\u0432 \u0432 \u0441\u0435\u043A\u0443\u043D\u0434\u0443 (TPS)",
  "chat.loadingHistory": "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0438\u2026",
  "chat.loadError": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0438\u0441\u0442\u043E\u0440\u0438\u044E: {message} ({code})",
  "chat.loadOlder": "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0431\u043E\u043B\u0435\u0435 \u0440\u0430\u043D\u043D\u0438\u0435",
  "chat.loadingOlder": "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0438",
  "chat.processingOlder": "\u041E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0430",
  "chat.retryOlder": "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0443",
  "chat.historyStart": "\u041D\u0430\u0447\u0430\u043B\u043E \u0434\u0438\u0430\u043B\u043E\u0433\u0430",
  "chat.toBottom": "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F \u0432\u043D\u0438\u0437",
  "chat.deepDiving": "\u0413\u043B\u0443\u0431\u043E\u043A\u043E\u0435 \u043F\u043E\u0433\u0440\u0443\u0436\u0435\u043D\u0438\u0435",
  "chat.deepDivingFor": "\u0413\u043B\u0443\u0431\u043E\u043A\u043E\u0435 \u043F\u043E\u0433\u0440\u0443\u0436\u0435\u043D\u0438\u0435 \u0432 \u0442\u0435\u0447\u0435\u043D\u0438\u0435 {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "\u041D\u0430\u0432\u0438\u0433\u0430\u0446\u0438\u044F \u043F\u043E \u0445\u043E\u0434\u0430\u043C",
  "chat.turnNavigation.jump": "\u041F\u0435\u0440\u0435\u0439\u0442\u0438 \u043A \u0445\u043E\u0434\u0443 {turn}",
  "chat.turnNavigation.jumpLoad": "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0445\u043E\u0434 {turn} \u0438 \u043F\u0435\u0440\u0435\u0439\u0442\u0438 \u043A \u043D\u0435\u043C\u0443",
  "chat.turnNavigation.turn": "\u0425\u043E\u0434 {turn}",
  "settings.performance.title": "\u041F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0438 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435",
  "settings.performance.description": "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435, \u043A\u0430\u043A\u043E\u0439 \u043E\u0431\u044A\u0435\u043C \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u0438 \u043E \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u0438 \u0438 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0438 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C",
  "settings.performance.compact": "\u041A\u043E\u043C\u043F\u0430\u043A\u0442\u043D\u044B\u0439",
  "settings.performance.detailed": "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u044B\u0439",
  "settings.links.title": "\u041E\u0442\u043A\u0440\u044B\u0442\u0438\u0435 \u0441\u0441\u044B\u043B\u043E\u043A \u0438\u0437 \u0447\u0430\u0442\u0430",
  "settings.links.description": "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435, \u0433\u0434\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C \u0432\u0435\u0431-\u0441\u0441\u044B\u043B\u043A\u0438",
  "settings.links.sidebar": "\u0411\u043E\u043A\u043E\u0432\u0430\u044F \u043F\u0430\u043D\u0435\u043B\u044C \u0432 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0438",
  "settings.links.newTab": "\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E",
  "settings.transcript.title": "\u0414\u0435\u0442\u0430\u043B\u0438 \u0440\u0430\u0431\u043E\u0442\u044B",
  "settings.transcript.description": "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435, \u043D\u0430\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u043F\u043E\u0434\u0440\u043E\u0431\u043D\u043E \u0441\u043B\u0435\u0434\u0443\u0435\u0442 \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u0442\u044C \u0432\u044B\u0437\u043E\u0432\u044B \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432",
  "settings.collapse.title": "\u041A\u043E\u0433\u0434\u0430 \u0441\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u0442\u044C \u0434\u0435\u0442\u0430\u043B\u0438 \u0440\u0430\u0431\u043E\u0442\u044B",
  "settings.collapse.description": "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435, \u043A\u043E\u0433\u0434\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u0441\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u0442\u044C \u0434\u0435\u0442\u0430\u043B\u0438 \u0440\u0430\u0431\u043E\u0442\u044B",
  "settings.collapse.completion": "\u041F\u043E \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0438\u0438",
  "settings.collapse.nextInput": "\u041F\u0440\u0438 \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u043C \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0438",
  "settings.foldedReplies.title": "\u041E\u0442\u0432\u0435\u0442\u044B \u043F\u043E\u0441\u043B\u0435 \u0441\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u043D\u0438\u044F",
  "settings.foldedReplies.description": "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435, \u043A\u0430\u043A\u0438\u0435 \u043E\u0442\u0432\u0435\u0442\u044B \u0430\u0441\u0441\u0438\u0441\u0442\u0435\u043D\u0442\u0430 \u043E\u0441\u0442\u0430\u043D\u0443\u0442\u0441\u044F \u0432\u0438\u0434\u0438\u043C\u044B\u043C\u0438 \u043F\u043E\u0441\u043B\u0435 \u0441\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u043D\u0438\u044F \u0434\u0435\u0442\u0430\u043B\u0435\u0439 \u0440\u0430\u0431\u043E\u0442\u044B",
  "settings.foldedReplies.all": "\u0412\u0441\u0435 \u043E\u0442\u0432\u0435\u0442\u044B",
  "settings.foldedReplies.final": "\u0422\u043E\u043B\u044C\u043A\u043E \u043E\u043A\u043E\u043D\u0447\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u043E\u0442\u0432\u0435\u0442",
  "settings.transcript.compact": "\u041A\u043E\u043C\u043F\u0430\u043A\u0442\u043D\u044B\u0439",
  "settings.transcript.standard": "\u0421\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u043D\u044B\u0439",
  "settings.transcript.detailed": "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u044B\u0439",
  "settings.transcript.verbose": "\u041F\u043E\u043B\u043D\u044B\u0439",
  "fileOpen.title": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0444\u0430\u0439\u043B",
  "fileOpen.unknown": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u044D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B",
  "message.extraBlock": "\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0431\u043B\u043E\u043A \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u043C\u043E\u0433\u043E",
  "message.systemPrompt": "\u0421\u0438\u0441\u0442\u0435\u043C\u043D\u044B\u0439 \u043F\u0440\u043E\u043C\u043F\u0442",
  "message.systemPromptUpdate": "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u043C\u043F\u0442\u0430",
  "message.systemSection.added": "\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u043E: {name}",
  "message.systemSection.updated": "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E: {name}",
  "message.systemSection.cleared": "\u041E\u0447\u0438\u0449\u0435\u043D\u043E: {name}",
  "message.systemSection.reordered": "\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0438\u0437\u043C\u0435\u043D\u0451\u043D: {name}",
  "message.systemSection.removed": "\u0423\u0434\u0430\u043B\u0435\u043D\u043E: {name}",
  "message.systemSection.unchanged": "\u0411\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439: {name}",
  "message.systemPromptReset": "\u0417\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u0432\u0441\u0435 \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0435 \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438",
  "message.systemPromptSections": "\u0420\u0430\u0437\u0434\u0435\u043B\u043E\u0432: {count}",
  "message.toolAdded": "\u0418\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D: {name}",
  "message.toolRemoved": "\u0418\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442 \u0443\u0434\u0430\u043B\u0435\u043D: {name}",
  "message.toolsAdded": "\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u043E: {names}",
  "message.toolsAddedCount": "\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u043E: {count}",
  "message.toolsChanged": "\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u043E: {added}, \u0443\u0434\u0430\u043B\u0435\u043D\u043E: {removed}",
  "message.toolsRemoved": "\u0423\u0434\u0430\u043B\u0435\u043D\u043E: {names}",
  "message.toolsRemovedCount": "\u0423\u0434\u0430\u043B\u0435\u043D\u043E: {count}",
  "message.toolsUpdated": "\u0418\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u044B \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u044B",
  "message.contextInjection": "\u0412\u043D\u0435\u0434\u0440\u0435\u043D\u0438\u0435 \u043A\u043E\u043D\u0442\u0435\u043A\u0441\u0442\u0430",
  "message.contextRecall": "\u041A\u043E\u043D\u0442\u0435\u043A\u0441\u0442 \u0438\u0437 \u0434\u0440\u0443\u0433\u0438\u0445 \u0441\u0435\u0441\u0441\u0438\u0439",
  "message.referenceSummary": "\u0421\u0441\u044B\u043B\u043A\u0430 \u043D\u0430 \u0441\u0435\u0441\u0441\u0438\u044E \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "\u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043D",
  "message.context.instructions.added": "\u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D",
  "message.context.instructions.updated": "\u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D",
  "message.context.instructions.removed": "\u0443\u0434\u0430\u043B\u0435\u043D",
  "message.context.catalog.replaced": "\u0417\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433",
  "message.context.catalog.more": "\u2026 \u0435\u0449\u0451 {count}",
  "message.context.snapshot.supersedes": "\u0417\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u043F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0435 \u0441\u043D\u0438\u043C\u043A\u0438",
  "message.context.relay.from": "\u0418\u0437 \u0441\u0435\u0441\u0441\u0438\u0438 {session}",
  "message.context.recall.counts": "\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E: {retained} \xB7 \u043E\u043F\u0443\u0449\u0435\u043D\u043E: {omitted}",
  "message.context.recall.truncated": "\u0443\u0441\u0435\u0447\u0435\u043D\u043E",
  "message.compaction": "\u041A\u043E\u043D\u0442\u0435\u043A\u0441\u0442 \u0441\u0436\u0430\u0442",
  "message.inheritedHistory": "\u0412\u044B\u0448\u0435 \u2014 \u0443\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u043D\u043D\u0430\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F",
  "message.compaction.running": "\u0421\u0436\u0430\u0442\u0438\u0435 \u043A\u043E\u043D\u0442\u0435\u043A\u0441\u0442\u0430\u2026",
  "message.compaction.completed": "\u0421\u0436\u0430\u0442\u043E \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432 \u0438\u0441\u0442\u043E\u0440\u0438\u0438: {items} (\u0442\u043E\u043A\u0435\u043D\u043E\u0432: ~{tokens})",
  "message.compaction.open": "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0441\u0432\u043E\u0434\u043A\u0443 \u0441\u0436\u0430\u0442\u0438\u044F \u043D\u0430 \u0431\u043E\u043A\u043E\u0432\u043E\u0439 \u043F\u0430\u043D\u0435\u043B\u0438",
  "message.compaction.notFound": "\u0421\u0432\u043E\u0434\u043A\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430: \u0441\u0435\u0440\u0432\u0438\u0441 \u043F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u043B\u0438\u0431\u043E \u0437\u0430\u043F\u0438\u0441\u044C \u0441\u0432\u043E\u0434\u043A\u0438 \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442, \u043F\u0443\u0441\u0442\u0430 \u0438\u043B\u0438 \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u0430.",
  "message.compaction.readFailed": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0441\u0432\u043E\u0434\u043A\u0443",
  "message.compaction.landed": "\u0420\u0430\u043D\u043D\u044F\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F \u0441\u0436\u0430\u0442\u0430 \u0432 \u0441\u0432\u043E\u0434\u043A\u0443",
  "message.compaction.commandTitle": "compact",
  "message.think": "\u0420\u0430\u0437\u043C\u044B\u0448\u043B\u0435\u043D\u0438\u0435",
  "message.unknownSurface": "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E\u0435 \u0441\u043E\u0431\u044B\u0442\u0438\u0435 \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0430: {type}",
  "message.unknownBlock": "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0431\u043B\u043E\u043A \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u043C\u043E\u0433\u043E",
  "message.turnProcess.toolCalls.one": "{count} \u0432\u044B\u0437\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0430",
  "message.turnProcess.toolCalls.other": "\u0412\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432: {count}",
  "message.turnProcess.messages.one": "{count} \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435",
  "message.turnProcess.messages.other": "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0439: {count}",
  "message.turnProcess.subagents.one": "{count} \u0441\u0443\u0431\u0430\u0433\u0435\u043D\u0442",
  "message.turnProcess.subagents.other": "\u0421\u0443\u0431\u0430\u0433\u0435\u043D\u0442\u043E\u0432: {count}",
  "message.turnProcess.thoughtForAWhile": "\u0420\u0430\u0437\u043C\u044B\u0448\u043B\u044F\u043B \u043D\u0435\u043A\u043E\u0442\u043E\u0440\u043E\u0435 \u0432\u0440\u0435\u043C\u044F",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E",
  "message.branch": "\u041E\u0442\u0432\u0435\u0442\u0432\u0438\u0442\u044C \u0432 \u043D\u043E\u0432\u044B\u0439 \u0434\u0438\u0430\u043B\u043E\u0433",
  "message.branchUnavailable": "\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u043E \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0435\u0433\u043E \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u043E\u0433\u043E \u0445\u043E\u0434\u0430",
  "message.retry.active": "\u041F\u043E\u0432\u0442\u043E\u0440 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u043A \u043C\u043E\u0434\u0435\u043B\u0438",
  "message.retry.cancelled": "\u041F\u043E\u0432\u0442\u043E\u0440 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u043A \u043C\u043E\u0434\u0435\u043B\u0438 \u043E\u0442\u043C\u0435\u043D\u0435\u043D",
  "message.retry.started": "\u0417\u0430\u043F\u0440\u043E\u0441 \u043A \u043C\u043E\u0434\u0435\u043B\u0438 \u043F\u043E\u0432\u0442\u043E\u0440\u0435\u043D",
  "message.continuation.requested": "\u0417\u0430\u043F\u0440\u043E\u0448\u0435\u043D\u043E \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0435\u043D\u0438\u0435 \u0433\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u0438",
  "message.retry.scheduled": "\u041E\u0436\u0438\u0434\u0430\u043D\u0438\u0435 \u043F\u043E\u0432\u0442\u043E\u0440\u0430 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u043A \u043C\u043E\u0434\u0435\u043B\u0438",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds} \u0441",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds} \u0441",
  "message.retry.delay": "\u0417\u0430\u0434\u0435\u0440\u0436\u043A\u0430 \u043F\u043E\u0432\u0442\u043E\u0440\u0430: ",
  "message.retry.failure": "\u041F\u0440\u0438\u0447\u0438\u043D\u0430 \u043E\u0448\u0438\u0431\u043A\u0438: ",
  "message.retry.inspect": "\u041F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0435\u0442\u044C",
  "message.failure.auth": "\u041A\u043B\u044E\u0447 API \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u0435\u043D",
  "message.taskStopped": "\u0417\u0430\u0434\u0430\u0447\u0430 \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0430",
  "message.failure.accountSignedOut": "\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E, \u043F\u043E\u0441\u043A\u043E\u043B\u044C\u043A\u0443 \u0432\u044B \u0432\u044B\u0448\u043B\u0438 \u0438\u0437 DeepSeek.",
  "message.failure.interrupted": "\u041F\u0440\u043E\u0446\u0435\u0441\u0441 DSH \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0441\u044F \u0434\u043E \u043E\u043A\u043E\u043D\u0447\u0430\u043D\u0438\u044F \u044D\u0442\u043E\u0433\u043E \u0445\u043E\u0434\u0430 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, \u0431\u044B\u043B \u043F\u0440\u0438\u043D\u0443\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D, \u043F\u0440\u043E\u0438\u0437\u043E\u0448\u0435\u043B \u0441\u0431\u043E\u0439 \u0438\u043B\u0438 \u0438\u0441\u0442\u0435\u043A\u043B\u043E \u0432\u0440\u0435\u043C\u044F \u043E\u0436\u0438\u0434\u0430\u043D\u0438\u044F \u043F\u0440\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0438\u0438 \u0440\u0430\u0431\u043E\u0442\u044B), \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u043F\u0440\u0438 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u043A\u0435 DSH \u0445\u043E\u0434 \u0431\u044B\u043B \u0437\u0430\u043A\u0440\u044B\u0442. \u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u044B \u043D\u0435\u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044B\u0445 \u0432\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432 \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B.",
  "message.failure.accountSignInRequired": "\u0412\u043E\u0439\u0434\u0438\u0442\u0435 \u0432 DeepSeek \u0438 \u0443\u0431\u0435\u0434\u0438\u0442\u0435\u0441\u044C, \u0447\u0442\u043E \u0430\u0434\u0440\u0435\u0441 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u044E \u0447\u0435\u0440\u0435\u0437 \u0430\u043A\u043A\u0430\u0443\u043D\u0442.",
  "message.failure.quota": "\u041A\u0432\u043E\u0442\u0430 \u0437\u0430\u043F\u0440\u043E\u0441\u043E\u0432 \u0438\u0441\u0447\u0435\u0440\u043F\u0430\u043D\u0430.",
  "message.turnError": "\u042D\u0442\u043E\u0442 \u0445\u043E\u0434 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0441\u044F \u043E\u0448\u0438\u0431\u043A\u043E\u0439",
  "message.maxTokens": "\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0432\u044B\u0445\u043E\u0434\u043D\u044B\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "message.maxTokens.hint": "\u041E\u0442\u0432\u0435\u0442 \u0431\u044B\u043B \u043F\u0440\u0435\u0440\u0432\u0430\u043D; \u0431\u043E\u043B\u0435\u0435 \u0440\u0430\u043D\u043D\u0438\u0439 \u0432\u044B\u0432\u043E\u0434 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F \u0432 \u0434\u0438\u0430\u043B\u043E\u0433\u0435. \u041E\u0442\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \xAB\u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0439\xBB, \u0447\u0442\u043E\u0431\u044B \u043C\u043E\u0434\u0435\u043B\u044C \u0432\u043E\u0437\u043E\u0431\u043D\u043E\u0432\u0438\u043B\u0430 \u0440\u0430\u0431\u043E\u0442\u0443.",
  "message.tokensPerSecond": "{tps} \u0442\u043E\u043A/\u0441",
  "message.turnUsage.title": "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435 \u0440\u0435\u0441\u0443\u0440\u0441\u043E\u0432 \u0437\u0430 \u0445\u043E\u0434",
  "message.turnUsage.consumed": "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u043E {total}",
  "message.turnUsage.model": "\u041F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440 / \u043C\u043E\u0434\u0435\u043B\u044C",
  "message.turnUsage.cacheHit": "\u041F\u043E\u043F\u0430\u0434\u0430\u043D\u0438\u0435 \u0432 \u043A\u044D\u0448",
  "message.turnUsage.input": "\u041D\u0435\u043A\u044D\u0448\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0432\u0432\u043E\u0434",
  "message.turnUsage.cacheRead": "\u041A\u044D\u0448\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0432\u0432\u043E\u0434",
  "message.turnUsage.cacheWrite": "\u0417\u0430\u043F\u0438\u0441\u044C \u0432 \u043A\u044D\u0448",
  "message.turnUsage.output": "\u0412\u044B\u0432\u043E\u0434",
  "message.turnUsage.reasoning": " ({tokens} \u043D\u0430 \u0440\u0430\u0441\u0441\u0443\u0436\u0434\u0435\u043D\u0438\u044F)",
  "message.turnUsage.count": "{count} \u0442\u043E\u043A",
  "duration.secondUnit": " \u0441",
  "duration.minuteUnit": " \u043C\u0438\u043D ",
  "duration.hourUnit": " \u0447 ",
  "command.running": "\u0412\u044B\u043F\u043E\u043B\u043D\u044F\u0435\u0442\u0441\u044F\u2026",
  "command.failed": "\u041A\u043E\u043C\u0430\u043D\u0434\u0430 \u043D\u0435 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430",
  "command.done": "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E",
  "command.title": "\u041A\u043E\u043C\u0430\u043D\u0434\u0430",
  "row.running": "\u0412\u044B\u043F\u043E\u043B\u043D\u044F\u0435\u0442\u0441\u044F",
  "row.failed": "\u041E\u0448\u0438\u0431\u043A\u0430",
  "json.truncated": "\u2026 \u0443\u0441\u0435\u0447\u0435\u043D\u043E, \u0432\u0441\u0435\u0433\u043E \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432: {total}",
  "clock.md": "{d}.{m}",
  "clock.ymd": "{y}-{m}-{d}"
};
var pt = {
  "resident.source.user": "User",
  "resident.source.system": "System",
  "resident.source.subagent": "Subagent",
  "resident.source.agent": "Agent message",
  "resident.source.job": "Background job",
  "resident.source.watcher": "Watcher",
  "resident.source.sentinel": "Sentinel",
  "resident.source.schedule": "Schedule",
  "resident.source.finalReport": "Final report",
  "resident.source.revision": "Report revision",
  "resident.source.degraded": "Degraded resume",
  "resident.source.other": "Source",
  "resident.status.running": "Running",
  "resident.status.settled": "Done",
  "resident.status.interrupted": "Interrupted",
  "resident.process.expanded": "Process",
  "resident.process.collapsed": "Process collapsed",
  "resident.process.count": "{count} entries",
  "resident.process.rounds": "\xB7 {count} rounds",
  "resident.switch.label": "Long-turn mode",
  "resident.switch.hint": "Per-session long-turn process view; default on",
  "resident.draining.notice": "Generating a wrap-up summary (click again to force stop)",
  "resident.settings.title": "Long-turn mode",
  "resident.settings.description": "Controls the main-session long-turn lifecycle and process fold, and the subagent decision protocol.",
  "resident.settings.global.label": "Global long-turn",
  "resident.settings.global.description": "On: every main session enables long-turn automatically; each session can still opt out from its composer switch. Off: the plugin is disabled globally and every session returns to native DSH behavior immediately; the composer switch and /long-turn are unavailable.",
  "resident.settings.subagent.label": "Subagent decision protocol",
  "resident.settings.subagent.description": "On: child/subagent sessions receive the Lead/Executor decision protocol and can batch-escalate real gates with turn_resident_lead_decision ([NEED_LEAD_DECISION]). Off: no prompt is injected and the tool reports disabled. Child sessions only; main sessions are unaffected.",
  "resident.settings.autoFinish.label": "Auto-end when the model is undecided",
  "resident.settings.autoFinish.description": "Off (default): when the model has not decided, the long turn keeps waiting. On: the turn ends automatically.",
  "resident.settings.group.core": "Core runtime",
  "resident.settings.group.coreDesc": "Resident kernel, Host core and the cost-guard Timeline; always on with the plugin.",
  "resident.settings.group.decision": "Decisions & events",
  "resident.settings.group.decisionDesc": "Stop-point decisions, subagent protocol and the event-waiting layer; enable the sub-items you need.",
  "resident.settings.group.ui": "Interface",
  "resident.settings.group.uiDesc": "Rebuilt Web chat layer: two-level process folding, internal rounds and theme alignment.",
  "resident.settings.alwaysOnBadge": "Always on",
  "resident.settings.always.agentLoop.label": "Resident agent loop",
  "resident.settings.always.agentLoop.desc": "Agent-loop build with an explicit event-driven parked phase; always on with the plugin.",
  "resident.settings.always.host.label": "Resident turn host",
  "resident.settings.always.host.desc": "Parked lifecycle, event ingress, output ledger, turn_resident_* tools and final-report protocol; always on with the plugin.",
  "resident.settings.always.timeline.label": "Cost-guard Timeline (built-in guard)",
  "resident.settings.always.timeline.desc": "Vendored official Timeline 0.4.0-rc.1 with parked pause, bounded retries and diagnostics that prevent idle-turn cost leaks; always on, no separate switch.",
  "resident.settings.always.watcher.label": "Turn watcher & sentinel compatibility",
  "resident.settings.always.watcher.desc": "Persistent Host watchers and sentinel 0.16/0.17 compatibility delivery; always on with the plugin.",
  "resident.settings.always.uiChat.label": "Long-turn interface (process folding & internal rounds)",
  "resident.settings.always.uiChat.desc": "Rebuilt Web chat layer for long-turn two-level folding, internal rounds and dsh-claude-style alignment; always on, no separate switch.",
  "resident.settings.loading": "Loading configuration\u2026",
  "resident.settings.unavailable": "Configuration unavailable (not served by the plugin or Host).",
  "resident.settings.readonly": "Configuration is read-only; changes cannot be saved.",
  "resident.settings.saved": "Saved. Applies immediately.",
  "resident.settings.saveError": "Save failed or the configuration changed elsewhere; reloaded \u2014 please retry.",
  "resident.settings.globalOffHint": "Global long-turn is off; enable it in Plugins \u2192 dsh-longer-turn",
  "resident.settings.roamingNote": "Global long-turn applies automatically to all main sessions; the per-session switch only affects this session.",
  "resident.status.label.running": "Running",
  "resident.status.label.waiting": "Waiting",
  "resident.status.label.completed": "Completed",
  "resident.status.label.failed": "Failed",
  "resident.status.label.stopped": "Stopped",
  "resident.header.status": "{status}, took {duration}",
  "resident.duration.hours": "{hours}h {minutes}m {seconds}s",
  "resident.duration.minutes": "{minutes}m {seconds}s",
  "resident.duration.seconds": "{seconds}s",
  "resident.stats.title": "Cumulative stats",
  "resident.stats.rounds": "Rounds\xD7{count}",
  "resident.stats.thinking": "Thinking\xD7{count}",
  "resident.stats.output": "Output\xD7{count}",
  "resident.stats.tool": "Tools\xD7{count}",
  "resident.stats.record": "Records\xD7{count}",
  "resident.round.title": "Internal round {index}",
  "resident.round.source.unknown": "Process",
  "resident.round.thoughts": "{count} thoughts",
  "resident.round.thoughtOne": "1 thought",
  "resident.round.commands": "{count} commands",
  "resident.round.commandOne": "1 command",
  "resident.round.noWork": "Process",
  "resident.round.status.running": "Running",
  "resident.round.status.waiting": "Waiting",
  "resident.round.status.completed": "Done",
  "resident.round.status.interrupted": "Interrupted",
  "resident.round.footer": "Round {index} stats",
  "resident.round.waitingNote": "Waiting for the next event; this turn stays open",
  "resident.round.doneNote": "Round finished",
  "resident.round.interruptedNote": "Round interrupted",
  "settings.residentProcess.title": "Resident turn entry folding",
  "settings.residentProcess.description": "Fold turn process into an outer disclosure: resident turns keep per-response entries, eligible ordinary turns keep native step groups, and only the final reply stays outside after completion.",
  "settings.residentProcess.resident": "Resident turns only",
  "settings.residentProcess.extended": "Also eligible ordinary turns (default)",
  "message.stepProcess.thinking": "Analisando a solicita\xE7\xE3o",
  "message.stepProcess.thinkingNext": "{title}, pensando no pr\xF3ximo passo",
  "message.stepProcess.read": "Lendo arquivos",
  "message.stepProcess.readImage": "Lendo imagens",
  "message.stepProcess.write": "Gravando arquivos",
  "message.stepProcess.search": "Pesquisando c\xF3digo",
  "message.stepProcess.edit": "Editando arquivos",
  "message.stepProcess.commands": "Executando comandos",
  "message.stepProcess.code": "Executando c\xF3digo",
  "message.stepProcess.webSearch": "Pesquisando na web",
  "message.stepProcess.webFetch": "Visitando p\xE1ginas da web",
  "message.stepProcess.subagents": "Coordenando subagentes",
  "message.stepProcess.plan": "Atualizando o plano",
  "message.stepProcess.questions": "Esperando por sua a\xE7\xE3o",
  "message.stepProcess.tools": "Ferramentas de chamada",
  "message.stepProcess.prepare.read": "Preparando-se para ler arquivos",
  "message.stepProcess.prepare.readImage": "Preparando-se para ler imagens",
  "message.stepProcess.prepare.write": "Preparando-se para gravar arquivos",
  "message.stepProcess.prepare.search": "Preparando-se para pesquisar o c\xF3digo",
  "message.stepProcess.prepare.edit": "Preparando-se para editar arquivos",
  "message.stepProcess.prepare.commands": "Preparando para executar comandos",
  "message.stepProcess.prepare.code": "Preparando-se para executar o c\xF3digo",
  "message.stepProcess.prepare.webSearch": "Preparando-se para pesquisar na web",
  "message.stepProcess.prepare.webFetch": "Preparando-se para visitar p\xE1ginas da web",
  "message.stepProcess.prepare.subagents": "Preparando-se para coordenar subagentes",
  "message.stepProcess.prepare.plan": "Preparando-se para atualizar o plano",
  "message.stepProcess.prepare.questions": "Preparando perguntas",
  "message.stepProcess.prepare.tools": "Preparando chamadas de ferramenta",
  "message.stepProcess.done.thinking": "An\xE1lise conclu\xEDda",
  "message.stepProcess.done.read": "Ler arquivos",
  "message.stepProcess.done.readImage": "Ler imagens",
  "message.stepProcess.done.write": "Escreveu arquivos",
  "message.stepProcess.done.search": "C\xF3digo pesquisado",
  "message.stepProcess.done.edit": "Arquivos editados",
  "message.stepProcess.done.commands": "Comandos executados",
  "message.stepProcess.done.code": "C\xF3digo executado",
  "message.stepProcess.done.webSearch": "Pesquisei na web",
  "message.stepProcess.done.webFetch": "P\xE1ginas da web visitadas",
  "message.stepProcess.done.subagents": "Subagentes coordenados",
  "message.stepProcess.done.plan": "Atualizado o plano",
  "message.stepProcess.done.questions": "Perguntas feitas",
  "message.stepProcess.done.tools": "Ferramentas chamadas",
  "message.stepProcess.done.context": "Contexto injetado",
  "message.stepProcess.joinTwo": "{first} e {second}",
  "message.stepProcess.comma": ", ",
  "message.stepProcess.sharedPrefix": "",
  "message.stepProcess.more": "{title}, etc.",
  "message.trigger.request": "Execu\xE7\xE3o solicitada",
  "message.trigger.goal": "Objetivo cont\xEDnuo",
  "message.trigger.agent": "Mensagem de tarefa recebida",
  "message.trigger.team": "Mensagem da equipe recebida",
  "message.trigger.subagent": "Status da subtarefa atualizado",
  "message.trigger.subagent.completed": "Execu\xE7\xE3o do subagente conclu\xEDda",
  "message.trigger.subagent.aborted": "Execu\xE7\xE3o do subagente interrompida",
  "message.trigger.subagent.error": "Falha na execu\xE7\xE3o do subagente",
  "message.trigger.subagent.maxTokens": "O subagente atingiu o limite de tokens",
  "message.trigger.subagent.refusal": "O subagente recusou a tarefa",
  "message.trigger.subagent.unknown": "A execu\xE7\xE3o do subagente terminou inesperadamente",
  "message.trigger.github": "GitHub evento recebido",
  "message.trigger.webhook": "Evento externo recebido",
  "message.trigger.schedule": "Tarefa de automa\xE7\xE3o",
  "message.trigger.job": "Tarefa em segundo plano atualizada",
  "message.trigger.plugin": "Status do plug-in atualizado",
  "message.trigger.explanation": "Esta notifica\xE7\xE3o desencadeou esta resposta.",
  "message.turnProcess.worked": "Conclu\xEDdo",
  "message.turnProcess.took": "Conclu\xEDdo em ",
  "message.turnProcess.failed": "Falha",
  "view.chat": "Chat",
  "image.open": "Ver imagem completa",
  "image.loading": "Carregando imagem\u2026",
  "image.failed": "Visualiza\xE7\xE3o da imagem indispon\xEDvel",
  "image.dialog": "Visualiza\xE7\xE3o da imagem",
  "image.close": "Fechar visualiza\xE7\xE3o da imagem",
  "number.groupSeparator": ",",
  "duration.compactSeconds": "{seconds}s",
  "duration.compactMinutes": "{minutes}m{seconds}s",
  "duration.milliseconds": "{milliseconds}ms",
  "stats.counts": "{turns} turnos, {steps} etapas",
  "stats.cacheHit": "Acertos no cache: {percent}%",
  "stats.dialog.title": "Estat\xEDsticas da sess\xE3o",
  "stats.dialog.usageTitle": "Uso de token",
  "stats.dialog.llmTime": "Hor\xE1rio do LLM",
  "stats.dialog.toolTime": "Tempo da ferramenta",
  "stats.dialog.ttft": "Tempo m\xE9dio para o primeiro token (TTFT)",
  "stats.dialog.speed": "Tokens por segundo (TPS)",
  "chat.loadingHistory": "Carregando hist\xF3rico\u2026",
  "chat.loadError": "Falha ao carregar o hist\xF3rico: {message} ({code})",
  "chat.loadOlder": "Carregar mais cedo",
  "chat.loadingOlder": "Carregando anteriores",
  "chat.processingOlder": "Processando",
  "chat.retryOlder": "Tentar novamente",
  "chat.historyStart": "In\xEDcio da conversa",
  "chat.toBottom": "De volta ao fundo",
  "chat.deepDiving": "Racioc\xEDnio profundo",
  "chat.deepDivingFor": "Racioc\xEDnio profundo h\xE1 {duration} \xB7\xB7\xB7",
  "chat.turnNavigation.label": "Navega\xE7\xE3o entre turnos",
  "chat.turnNavigation.jump": "Ir para o turno {turn}",
  "chat.turnNavigation.jumpLoad": "Carregar e ir para o turno {turn}",
  "chat.turnNavigation.turn": "Turno {turn}",
  "settings.performance.title": "Desempenho e uso",
  "settings.performance.description": "Escolha quantas informa\xE7\xF5es de desempenho e uso ser\xE3o exibidas",
  "settings.performance.compact": "Compacto",
  "settings.performance.detailed": "Detalhado",
  "settings.links.title": "Abra links de bate-papo em",
  "settings.links.description": "Escolha onde abrir links da web",
  "settings.links.sidebar": "Barra lateral no aplicativo",
  "settings.links.newTab": "Navegador padr\xE3o",
  "settings.transcript.title": "Detalhes do trabalho",
  "settings.transcript.description": "Escolha quantos detalhes ser\xE3o exibidos nas chamadas de ferramenta",
  "settings.collapse.title": "Quando recolher detalhes do trabalho",
  "settings.collapse.description": "Escolha quando recolher automaticamente os detalhes do trabalho",
  "settings.collapse.completion": "Na conclus\xE3o",
  "settings.collapse.nextInput": "Na pr\xF3xima mensagem",
  "settings.foldedReplies.title": "Respostas ap\xF3s o recolhimento",
  "settings.foldedReplies.description": "Escolha quais respostas do assistente permanecer\xE3o vis\xEDveis quando os detalhes do trabalho forem recolhidos",
  "settings.foldedReplies.all": "Todas as respostas",
  "settings.foldedReplies.final": "Apenas resposta final",
  "settings.transcript.compact": "Compacto",
  "settings.transcript.standard": "Padr\xE3o",
  "settings.transcript.detailed": "Detalhado",
  "settings.transcript.verbose": "Verboso",
  "fileOpen.title": "N\xE3o foi poss\xEDvel abrir o arquivo",
  "fileOpen.unknown": "N\xE3o foi poss\xEDvel abrir este arquivo",
  "message.extraBlock": "Bloco de conte\xFAdo extra",
  "message.systemPrompt": "Alerta do sistema",
  "message.systemPromptUpdate": "Atualiza\xE7\xE3o imediata do sistema",
  "message.systemSection.added": "Adicionado {name}",
  "message.systemSection.updated": "Atualizado {name}",
  "message.systemSection.cleared": "Limpo {name}",
  "message.systemSection.reordered": "Reordenado {name}",
  "message.systemSection.removed": "Removido {name}",
  "message.systemSection.unchanged": "Inalterado {name}",
  "message.systemPromptReset": "Substitui todas as instru\xE7\xF5es anteriores",
  "message.systemPromptSections": "{count} se\xE7\xF5es",
  "message.toolAdded": "Ferramenta adicionada: {name}",
  "message.toolRemoved": "Ferramenta removida: {name}",
  "message.toolsAdded": "Adicionado: {names}",
  "message.toolsAddedCount": "{count} adicionado",
  "message.toolsChanged": "{added} adicionado, {removed} removido",
  "message.toolsRemoved": "Removido: {names}",
  "message.toolsRemovedCount": "{count} removido",
  "message.toolsUpdated": "Ferramentas atualizadas",
  "message.contextInjection": "Inje\xE7\xE3o de contexto",
  "message.contextRecall": "Recupera\xE7\xE3o de sess\xE3o",
  "message.referenceSummary": "Sess\xE3o referenciada \xB7 {labels}",
  "message.referenceSeparator": ", ",
  "message.context.instructions.loaded": "carregado",
  "message.context.instructions.added": "adicionado",
  "message.context.instructions.updated": "atualizado",
  "message.context.instructions.removed": "removido",
  "message.context.catalog.replaced": "Cat\xE1logo de substitui\xE7\xE3o",
  "message.context.catalog.more": "\u2026 {count} mais",
  "message.context.snapshot.supersedes": "Substitui instant\xE2neos anteriores",
  "message.context.relay.from": "Da sess\xE3o {session}",
  "message.context.recall.counts": "{retained} mantido \xB7 {omitted} omitido",
  "message.context.recall.truncated": "truncado",
  "message.compaction": "Contexto compactado",
  "message.inheritedHistory": "Hist\xF3rico herdado acima",
  "message.compaction.running": "Contexto compactado\u2026",
  "message.compaction.completed": "{items} itens de hist\xF3rico compactados (~{tokens} tokens)",
  "message.compaction.open": "Ver o resumo da compacta\xE7\xE3o na barra lateral",
  "message.compaction.notFound": "Resumo indispon\xEDvel: o servi\xE7o est\xE1 indispon\xEDvel ou o registro est\xE1 ausente, vazio ou inv\xE1lido.",
  "message.compaction.readFailed": "N\xE3o foi poss\xEDvel ler o resumo",
  "message.compaction.landed": "Hist\xF3rico anterior condensado em um resumo",
  "message.compaction.commandTitle": "compacto",
  "message.think": "Pense",
  "message.unknownSurface": "Evento de superf\xEDcie desconhecido: {type}",
  "message.unknownBlock": "Bloco de conte\xFAdo desconhecido",
  "message.turnProcess.toolCalls.one": "{count} chamada de ferramenta",
  "message.turnProcess.toolCalls.other": "{count} chamadas de ferramenta",
  "message.turnProcess.messages.one": "{count} mensagem",
  "message.turnProcess.messages.other": "{count} mensagens",
  "message.turnProcess.subagents.one": "{count} subagente",
  "message.turnProcess.subagents.other": "{count} subagentes",
  "message.turnProcess.thoughtForAWhile": "Pensou por um tempo",
  "message.turnProcess.separator": " \xB7 ",
  "message.stopped": "Parado",
  "message.branch": "Ramifique para uma nova conversa",
  "message.branchUnavailable": "Dispon\xEDvel apenas na \xFAltima mensagem de um turno conclu\xEDdo",
  "message.retry.active": "Tentando novamente a solicita\xE7\xE3o de modelo",
  "message.retry.cancelled": "Nova tentativa de solicita\xE7\xE3o de modelo cancelada",
  "message.retry.started": "Solicita\xE7\xE3o de modelo repetida",
  "message.continuation.requested": "Continua\xE7\xE3o da gera\xE7\xE3o solicitada",
  "message.retry.scheduled": "Aguardando para tentar novamente a solicita\xE7\xE3o de modelo",
  "message.retry.status": "{label} ({retry}/{maximum}) \xB7 {seconds}s",
  "message.retry.title": "{label} ({retry}/{maximum})",
  "message.retry.countdown": "{seconds}s",
  "message.retry.delay": "Atraso na nova tentativa: ",
  "message.retry.failure": "Motivo da falha: ",
  "message.retry.inspect": "Inspecionar",
  "message.failure.auth": "A chave API \xE9 inv\xE1lida",
  "message.taskStopped": "Tarefa interrompida",
  "message.failure.accountSignedOut": "Interrompido porque voc\xEA saiu de DeepSeek.",
  "message.failure.interrupted": "O processo DSH foi encerrado antes do t\xE9rmino deste turno (por exemplo, ele foi eliminado, travou ou expirou durante o desligamento), portanto, o turno foi encerrado quando DSH foi reiniciado. Chamadas de ferramentas inacabadas t\xEAm resultados desconhecidos.",
  "message.failure.accountSignInRequired": "Fa\xE7a login em DeepSeek e verifique se o destino da solicita\xE7\xE3o suporta autentica\xE7\xE3o de conta.",
  "message.failure.quota": "Cota de solicita\xE7\xE3o esgotada.",
  "message.turnError": "Este turno falhou",
  "message.maxTokens": "Limite de token de sa\xEDda atingido",
  "message.maxTokens.hint": 'A resposta foi cortada; a sa\xEDda anterior \xE9 preservada na conversa. Envie "continuar" para permitir que o modelo seja retomado.',
  "message.tokensPerSecond": "{tps} tok/s",
  "message.turnUsage.title": "Uso do turno",
  "message.turnUsage.consumed": "Uso {total}",
  "message.turnUsage.model": "Provedor/modelo",
  "message.turnUsage.cacheHit": "Acertos no cache",
  "message.turnUsage.input": "Entrada sem cache",
  "message.turnUsage.cacheRead": "Entrada em cache",
  "message.turnUsage.cacheWrite": "Grava\xE7\xE3o em cache",
  "message.turnUsage.output": "Sa\xEDda",
  "message.turnUsage.reasoning": " ({tokens} racioc\xEDnio)",
  "message.turnUsage.count": "{count} tok",
  "duration.secondUnit": "s",
  "duration.minuteUnit": "m ",
  "duration.hourUnit": "h ",
  "command.running": "Correndo\u2026",
  "command.failed": "Falha no comando",
  "command.done": "Conclu\xEDdo",
  "command.title": "Comando",
  "row.running": "Correndo",
  "row.failed": "Falha",
  "json.truncated": "\u2026 truncado, {total} caracteres no total",
  "clock.md": "{m}/{d}",
  "clock.ymd": "{y}-{m}-{d}"
};

// source/ui-chat/client/chat/compaction-preview.ts
function compactionRows(ctx) {
  const compactionPreview = (0, import_dsh_client_store4.createSnapshotStore)(false);
  const t = ctx.locale.bind(NS);
  let lifetime;
  ctx.inject(["documentPreviews"], (scope) => scope.effect(() => {
    const controller = new AbortController();
    lifetime = controller;
    compactionPreview.set(true);
    return () => {
      controller.abort();
      lifetime = void 0;
      compactionPreview.set(false);
    };
  }));
  return (sessionId) => ({
    hooks: { compactionPreview },
    async openCompaction(summarySeq, signal) {
      if (lifetime === void 0) return null;
      const child = ctx.sessions.subagentAddress(sessionId);
      const address = child === void 0 ? { kind: "session", sessionId } : { kind: "subagent", ...child };
      const active = AbortSignal.any([signal, lifetime.signal]);
      const cancelled = () => active.aborted;
      if (cancelled()) return null;
      let result;
      try {
        result = await ctx.remote.session.events({ address, throughSeq: summarySeq, maxMessages: 1 }, active);
      } catch (_error) {
        return cancelled() ? null : t("message.compaction.readFailed");
      }
      if (cancelled()) return null;
      if (!result.ok) return t("message.compaction.readFailed");
      const event = result.value.records.find((entry) => entry.event.seq === summarySeq)?.event;
      const text = event && summaryText(event);
      if (text === void 0) return t("message.compaction.notFound");
      const identity = address.kind === "session" ? [address.sessionId] : [address.parentSessionId, address.childSessionId, address.mode];
      ctx.sidebarRight.openContent("compaction-summary", { summaryMarkdown: text }, {
        key: JSON.stringify([...identity, summarySeq])
      });
      return null;
    }
  });
}
function summaryText(event) {
  if (event.type !== "compaction/summary") return void 0;
  const data = event.data;
  if (typeof data !== "object" || data === null || !("summary" in data) || !Array.isArray(data.summary)) return void 0;
  const text = [];
  const blocks = data.summary;
  for (const block of blocks) {
    if (typeof block !== "object" || block === null || !("type" in block)) return void 0;
    if (block.type !== "text") continue;
    if (!("text" in block) || typeof block.text !== "string") return void 0;
    text.push(block.text);
  }
  const markdown = text.join("");
  return markdown.trim() === "" ? void 0 : markdown;
}

// source/ui-chat/client/chat/AssistantNodeView.tsx
var import_react32 = require("react");

// source/ui-chat/client/chat/AssistantMarkdown.tsx
var import_react31 = require("react");
var import_client14 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/ReasoningRow.tsx
var import_react30 = require("react");
var import_client13 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/reasoning-text.ts
function reasoningText(text) {
  if (text[0] !== "<") return text;
  const opening = "<signature>";
  if (opening.startsWith(text)) return "";
  if (!text.startsWith(opening)) return text;
  const closing = "</signature>";
  const end = text.indexOf(closing, opening.length);
  if (end === -1) return "";
  let start = end + closing.length;
  while (start < text.length) {
    if (text[start] === "\n") start++;
    else if (text[start] === "\r" && text[start + 1] === "\n") start += 2;
    else break;
  }
  return text.slice(start);
}

var ReasoningRow_default = { "root": "uic_68a9ac30_root", "row": "uic_68a9ac30_row", "leading": "uic_68a9ac30_leading", "title": "uic_68a9ac30_title", "separator": "uic_68a9ac30_separator", "summary": "uic_68a9ac30_summary", "summaryText": "uic_68a9ac30_summaryText", "thinkBody": "uic_68a9ac30_thinkBody" };

// source/ui-chat/client/chat/ReasoningRow.tsx
var import_jsx_runtime17 = require("react/jsx-runtime");
var THINK_ICON = /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(import_client13.IconThinkOutlineRegular, { size: 14 });
function firstLine3(text) {
  const newline = text.indexOf("\n");
  return newline === -1 ? text : text.slice(0, newline);
}
function latestCompletedParagraphFirstLine(text) {
  let summary = "";
  let paragraphStart = 0;
  const separator = /\r?\n(?:[\t ]*\r?\n)+/g;
  while (true) {
    const nextParagraph = separator.exec(text);
    const paragraphEnd = nextParagraph === null ? text.length : nextParagraph.index + nextParagraph[0].indexOf("\n");
    const newline = text.indexOf("\n", paragraphStart);
    if (newline !== -1 && newline <= paragraphEnd) {
      const candidate = text.slice(paragraphStart, newline).trim();
      if (candidate !== "") summary = candidate;
    }
    if (nextParagraph === null) return summary;
    paragraphStart = nextParagraph.index + nextParagraph[0].length;
  }
}
var ReasoningRow = (0, import_react30.memo)(function ReasoningRow2({
  text: rawText,
  running,
  textInteractionSource = false,
  usePresentation,
  useDisclosure: useDisclosure2,
  renderSlot,
  t
}) {
  const { expanded, toggle } = useDisclosure2();
  const { text, hidden } = (0, import_react30.useMemo)(() => {
    const text2 = reasoningText(rawText);
    return { text: text2, hidden: text2 !== rawText && text2.trim() === "" };
  }, [rawText]);
  const summaryText2 = running ? latestCompletedParagraphFirstLine(text) : firstLine3(text);
  const summary = (0, import_react30.useMemo)(() => summaryText2.replaceAll("**", ""), [summaryText2]);
  const preview2 = usePresentation((policy) => !expanded && summary !== "" && (running || policy.settledReasoningPreview));
  const collapsedContent = (0, import_react30.useMemo)(() => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: ReasoningRow_default.separator, "data-shimmer-decoration": true, "aria-hidden": true }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: ReasoningRow_default.summary, "data-streaming": running || void 0, children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: ReasoningRow_default.summaryText, children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(import_client13.TextShimmer, { children: summary }) }) })
  ] }), [running, summary]);
  const content = (0, import_react30.useMemo)(() => expanded ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: ReasoningRow_default.thinkBody, "data-text-interaction-source": textInteractionSource && !running ? "" : void 0, children: renderSlot("conversation.chat.reasoning.body", { rawText, text, running }) }) : void 0, [expanded, renderSlot, running, rawText, text, textInteractionSource]);
  if (hidden) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    "div",
    {
      className: ReasoningRow_default.root,
      "data-variant": "think",
      "data-state": running ? "running" : "ok",
      "data-expanded": expanded || void 0,
      "data-preview": preview2 || void 0,
      children: [
        running && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: accessibility_default.visuallyHidden, children: t("row.running") }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
          import_client13.DisclosureRow,
          {
            rowClassName: ReasoningRow_default.row,
            leadingClassName: ReasoningRow_default.leading,
            titleClassName: ReasoningRow_default.title,
            icon: THINK_ICON,
            title: t("message.think"),
            running,
            open: expanded,
            expandable: true,
            expandOnRowClick: true,
            onToggle: toggle,
            collapsedContent,
            children: content
          }
        )
      ]
    }
  );
});

var AssistantMarkdown_default = { "root": "uic_c37a53db_root", "body": "uic_c37a53db_body", "reasoning": "uic_c37a53db_reasoning", "md-table-wide": "uic_c37a53db_md-table-wide", "stopped": "uic_c37a53db_stopped", "actions": "uic_c37a53db_actions" };

// source/ui-chat/client/chat/AssistantMarkdown.tsx
var import_jsx_runtime18 = require("react/jsx-runtime");
function localPathMediaUrl(base, value) {
  let path;
  try {
    path = decodeURIComponent(value.split(/[?#]/u)[0] ?? "");
  } catch {
    return void 0;
  }
  return fileMediaUrl(base, path);
}
var AssistantMarkdown = (0, import_react31.memo)(function AssistantMarkdown2({
  blocks,
  streaming,
  textInteractionSource = false,
  interrupted,
  loadImage,
  groupPart,
  useDisclosure: useDisclosure2,
  reasoningHidden = false,
  usePresentation,
  revealProcess,
  mentions,
  renderSlot,
  useGroupAction,
  t
}) {
  const labels = (0, import_react31.useMemo)(() => markdownLabels(t), [t]);
  const pathImages = (0, import_react31.useMemo)(() => {
    return { resolve: (value) => localPathMediaUrl(document.baseURI, value) };
  }, []);
  const truncatedLabel = (0, import_react31.useCallback)((total) => t("json.truncated", { total }), [t]);
  const last = blocks.length - 1;
  const hasVisible = streaming || interrupted === true || blocks.some((block) => block.kind !== "tool-call");
  if (!hasVisible) return null;
  const rendered = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block === void 0) continue;
    if (groupPart === "reasoning" && block.kind !== "reasoning") continue;
    if (groupPart === "response" && block.kind === "reasoning") continue;
    switch (block.kind) {
      case "text":
        rendered.push(
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            import_client14.MarkdownText,
            {
              text: block.text,
              streaming,
              labels,
              fileMentions: mentions,
              pathImages,
              textInteractionSource
            },
            i
          )
        );
        break;
      case "reasoning":
        if (block.text.trim() === "") break;
        rendered.push(
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            ProcessReasoning,
            {
              hidden: reasoningHidden,
              reveal: revealProcess,
              useGroupAction,
              children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
                ReasoningRow,
                {
                  text: block.text,
                  running: streaming && i === last,
                  usePresentation,
                  useDisclosure: useDisclosure2,
                  renderSlot,
                  textInteractionSource,
                  t
                }
              )
            },
            i
          )
        );
        break;
      case "image": {
        const start = i;
        const group = [block];
        while (i + 1 < blocks.length) {
          const next = blocks[i + 1];
          if (next === void 0 || next.kind !== "image") break;
          group.push(next);
          i += 1;
        }
        rendered.push(
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(import_react31.Fragment, { children: renderSlot("conversation.chat.message.images", {
            images: group.map(({ attachment }) => ({ attachment })),
            loadImage,
            align: "start"
          }) }, start)
        );
        break;
      }
      // Grouped into tool rows by ChatView; hasVisible above skips an empty shell.
      case "tool-call":
        break;
      default:
        rendered.push(
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
            import_client14.JsonBlock,
            {
              label: t("message.unknownBlock"),
              payload: block.block,
              truncatedLabel
            },
            i
          )
        );
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: AssistantMarkdown_default.root, "data-streaming": streaming || void 0, children: /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: AssistantMarkdown_default.body, children: [
    rendered,
    interrupted && (groupPart === void 0 || groupPart === "response" || !blocks.some((block) => block.kind !== "reasoning" && block.kind !== "tool-call")) && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: AssistantMarkdown_default.stopped, children: t("message.stopped") })
  ] }) });
});
function ProcessReasoning({ hidden, reveal, useGroupAction, children }) {
  const ref = useGroupAction(hidden, reveal ?? NOOP);
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { ref, className: AssistantMarkdown_default.reasoning, "data-turn-process-inline": hidden || void 0, children });
}
var NOOP = () => {
};

// source/ui-chat/client/chat/AssistantNodeView.tsx
var import_jsx_runtime19 = require("react/jsx-runtime");
var AssistantNodeView = (0, import_react32.memo)(function AssistantNodeView2({
  node,
  groupPart,
  useDisclosure: useDisclosure2,
  useGroupAction,
  useTurnData,
  turnProcess,
  openFile,
  loadImage,
  fileMentions,
  usePresentation,
  renderSlot,
  t,
  sessionId,
  useContextMenu,
  resolveFilePath,
  resolveFileHost
}) {
  const { getTriggerProps } = useContextMenu();
  const getFileTriggerProps = (0, import_react32.useCallback)((path) => getTriggerProps(() => {
    const hostId = resolveFileHost?.();
    return {
      kind: "file",
      value: { sessionId, path: resolveFilePath(path), ...hostId === void 0 ? {} : { hostId } }
    };
  }), [getTriggerProps, sessionId, resolveFilePath, resolveFileHost]);
  const data = node.data;
  const turn = node.location.kind === "turn" || node.location.kind === "step" ? node.location.turn : void 0;
  const tail = useTurnData("turn-tail");
  const owner = (0, import_react32.useMemo)(() => {
    if (turn?.status !== "closed" || data.finalNode === void 0) return void 0;
    if (tail?.closing?.finalNode.seq !== data.finalNode.seq) return void 0;
    return { turn, seq: data.finalNode.seq, openFile };
  }, [data.finalNode, openFile, tail, turn]);
  const mentions = (0, import_react32.useMemo)(
    () => owner === void 0 ? void 0 : fileMentions(owner, getFileTriggerProps),
    [fileMentions, owner, getFileTriggerProps]
  );
  const keepReplies = usePresentation((policy) => policy.foldedReplies === "all");
  const reasoningHidden = turnProcess !== void 0 && turnProcess.foldable && (keepReplies ? groupPart !== "reasoning" : turnProcess.spec.answerStep === data.step && turnProcess.spec.inlineReasoning) && !turnProcess.open;
  const revealProcess = (0, import_react32.useCallback)(() => {
    turnProcess?.setOpen(true);
  }, [turnProcess]);
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
    AssistantMarkdown,
    {
      blocks: data.blocks,
      groupPart,
      useDisclosure: useDisclosure2,
      streaming: data.status === "running",
      textInteractionSource: data.status === "settled" && data.finalNode?.messageId !== void 0,
      interrupted: data.status === "interrupted",
      loadImage,
      reasoningHidden,
      useGroupAction,
      usePresentation,
      renderSlot,
      revealProcess,
      mentions,
      t
    }
  );
});

// source/ui-chat/client/chat/CommandNodeView.tsx
var import_react34 = require("react");

// source/ui-chat/client/chat/GenericCommandCard.tsx
var import_react33 = require("react");
var import_jsx_runtime20 = require("react/jsx-runtime");
var GenericCommandCard = (0, import_react33.memo)(function GenericCommandCard2({ node, t, runningSummary }) {
  const text = node.outcome?.text;
  const summary = node.outcome === null ? runningSummary ?? t("command.running") : text ?? (node.outcome.kind === "error" ? t("command.failed") : t("command.done"));
  const title = node.name ?? t("command.title");
  const state = node.outcome === null ? "running" : node.outcome.kind === "error" ? "error" : "ok";
  const body = text !== void 0 && text.includes("\n") ? text : null;
  return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(CommandStatusRow, { title, state, summary, body, t });
});

// source/ui-chat/client/chat/CompactionCommandCard.tsx
var import_jsx_runtime21 = require("react/jsx-runtime");
function CompactionCommandCard({ node, compaction, openCompaction, t }) {
  if (compaction !== void 0) {
    return /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
      CompactionItem,
      {
        node: compaction,
        openCompaction,
        title: t("message.compaction.commandTitle"),
        fallbackSummary: node.outcome?.text ?? null,
        t
      }
    );
  }
  if (node.outcome !== null) return /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(GenericCommandCard, { node, t });
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(GenericCommandCard, { node, t, runningSummary: t("message.compaction.running") });
}

// source/ui-chat/client/chat/CommandNodeView.tsx
var import_jsx_runtime22 = require("react/jsx-runtime");
var CommandNodeView = (0, import_react34.memo)(function CommandNodeView2({ node, renderSlot, t }) {
  const command = node.data;
  const owner = (0, import_react34.useMemo)(() => ({ node: command }), [command]);
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("div", { className: ChatView_default.callRow, children: renderSlot("conversation.chat.commandview", owner, {
    entryKey: command.name ?? "",
    fallback: /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(GenericCommandCard, { ...owner, t })
  }) });
});
var ManualCompactionNodeView = (0, import_react34.memo)(function ManualCompactionNodeView2({
  node,
  openCompaction,
  useCompactionPreview,
  t
}) {
  const available2 = useCompactionPreview((value) => value);
  const data = node.data;
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("div", { className: ChatView_default.callRow, children: /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
    CompactionCommandCard,
    {
      node: data.command,
      ...data.compaction === null ? {} : { compaction: data.compaction },
      openCompaction: available2 ? openCompaction : void 0,
      t
    }
  ) });
});

// source/ui-chat/client/chat/ReasoningContent.tsx
var import_react35 = require("react");
var import_client15 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_jsx_runtime23 = require("react/jsx-runtime");
var ReasoningContent = (0, import_react35.memo)(function ReasoningContent2({ text, running, labels, t }) {
  const resolvedLabels = (0, import_react35.useMemo)(() => labels ?? markdownLabels(t), [labels, t]);
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_client15.MarkdownText, { text, streaming: running, labels: resolvedLabels, variant: "compact" });
});
function DefaultReasoningBody({ text, running, renderFactorySlot }) {
  return renderFactorySlot("conversation.chat.reasoning.content", { text, running });
}

// source/ui-chat/client/chat/SystemPromptRow.tsx
var import_react36 = require("react");
var import_client16 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_jsx_runtime24 = require("react/jsx-runtime");
function SystemPromptRow({ text, update = false, message, t }) {
  const [open, setOpen] = (0, import_react36.useState)(false);
  const toggleOpen = (0, import_react36.useCallback)(() => {
    setOpen((value) => !value);
  }, []);
  const names = message?.changes.map((change) => change.name) ?? [];
  const summary = names.length > 2 ? t("message.systemPromptSections", { count: names.length }) : names.join(", ");
  return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(
    import_client16.DisclosureRow,
    {
      className: ContextInjectionRow_default.root,
      icon: /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(import_client16.IconBrowseOutlineRegular, { size: 14 }),
      chevronClassName: ContextInjectionRow_default.chevron,
      title: t(update ? "message.systemPromptUpdate" : "message.systemPrompt"),
      collapsedContent: summary === "" ? void 0 : /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(import_jsx_runtime24.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: ContextInjectionRow_default.sep, "aria-hidden": true }),
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: ContextInjectionRow_default.summary, "data-system-sources": true, children: summary })
      ] }),
      keepContentWhenOpen: true,
      open,
      expandable: true,
      expandOnRowClick: true,
      onToggle: toggleOpen,
      children: /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("div", { className: ContextInjectionRow_default.body, "data-system-prompt-body": true, children: message === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(OpaqueBody, { content: [{ type: "text", text }], source: null, t }) : /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(SystemSectionsBody, { message, t }) })
    }
  );
}
var SystemPromptNodeView = (0, import_react36.memo)(function SystemPromptNodeView2({
  node,
  t
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(SystemPromptRow, { text: node.data.text, update: node.data.update === true, message: node.data.message, t });
});

// source/ui-chat/client/chat/TurnProcessNodeView.tsx
var import_react37 = require("react");
var import_client17 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var TurnProcessNodeView_default = { "root": "uic_2dda1d43_root", "chevron": "uic_2dda1d43_chevron", "label": "uic_2dda1d43_label", "durationNumber": "uic_2dda1d43_durationNumber" };

// source/ui-chat/client/chat/TurnProcessNodeView.tsx
var import_jsx_runtime25 = require("react/jsx-runtime");
var TurnProcessNodeView = (0, import_react37.memo)(function TurnProcessNodeView2({
  node,
  turnProcess,
  t
}) {
  if (turnProcess === void 0) throw new Error("turn-process node requires Turn process owner state");
  const open = !turnProcess.foldable || turnProcess.open;
  const turn = node.location.kind === "turn" || node.location.kind === "step" ? node.location.turn : void 0;
  if (turn?.status !== "closed") return null;
  const canCollapse = turnProcess.foldable && turnProcess.hasContent && !turnProcessAlwaysOpen(node);
  const reason = turn.end?.data.reason.kind;
  const stopped = reason === "aborted" || reason === "interrupted";
  const elapsedMs = turn.start === void 0 || turn.end === void 0 ? void 0 : Math.max(1e3, turn.end.time - turn.start.time);
  const duration = elapsedMs === void 0 || stopped || reason === "error" ? void 0 : formatRunDuration(elapsedMs, t);
  const label = stopped ? t("message.stopped") : reason === "error" ? t("message.turnProcess.failed") : duration === void 0 ? t("message.turnProcess.worked") : t("message.turnProcess.took");
  const announcement = stopped ? t("message.stopped") : reason === "error" ? t("message.turnProcess.failed") : t("message.turnProcess.worked");
  return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: accessibility_default.visuallyHidden, role: "status", "aria-live": "polite", "aria-atomic": "true", children: announcement }),
    /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(
      "button",
      {
        type: "button",
        className: TurnProcessNodeView_default.root,
        "data-open": open || void 0,
        "data-turn-process": node.data.turn,
        "data-turn-process-messages": node.data.messageCount,
        "data-turn-process-tool-calls": node.data.toolCallCount,
        "data-turn-process-subagents": node.data.subagentCount,
        disabled: !canCollapse,
        "aria-expanded": turnProcess.hasContent ? open : void 0,
        onClick: (event) => {
          event.currentTarget.focus();
          turnProcess.setOpen(!open);
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("span", { className: TurnProcessNodeView_default.label, children: [
            label,
            duration?.map((part, index) => /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: part.numeric ? TurnProcessNodeView_default.durationNumber : void 0, children: part.text }, index))
          ] }),
          canCollapse && /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_client17.IconChevronDownOutlineRegular, { className: TurnProcessNodeView_default.chevron })
        ]
      }
    )
  ] });
});

// source/ui-chat/client/chat/TurnTailNodeView.tsx
var import_react39 = require("react");

// source/ui-chat/client/chat/TurnUsagePanel.tsx
var import_react_dom = require("react-dom");
var import_client19 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/token-format.ts
function formatTokens(value, t) {
  const scaled = (candidate) => candidate >= 100 ? String(Math.round(candidate)) : String(Math.round(candidate * 10) / 10);
  if (value < 1e3) return String(value);
  if (value < 1e6) return t("number.thousand", { value: scaled(value / 1e3) });
  return t("number.million", { value: scaled(value / 1e6) });
}
function formatExactTokens(value, t) {
  const digits = String(value);
  const groups = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.join(t("number.groupSeparator"));
}
function roundedPercentUnits(cacheReadTokens, denominator, decimalPlaces) {
  const unitsPerPercent = decimalPlaces === 0 ? 1 : 10;
  const scale = unitsPerPercent * 100;
  const doubledScale = scale * 2;
  const denominatorQuotient = Math.floor(denominator / doubledScale);
  const denominatorRemainder = denominator % doubledScale;
  let lower = 0;
  let upper = scale;
  while (lower < upper) {
    const candidate = Math.floor((lower + upper + 1) / 2);
    const factor = candidate * 2 - 1;
    const threshold = factor * denominatorQuotient + Math.ceil(factor * denominatorRemainder / doubledScale);
    if (cacheReadTokens >= threshold) lower = candidate;
    else upper = candidate - 1;
  }
  return lower;
}
function displayPercentUnits(units, decimalPlaces) {
  if (decimalPlaces === 0) return String(units);
  const whole = Math.floor(units / 10);
  const tenths = units % 10;
  return tenths === 0 ? String(whole) : `${whole}.${tenths}`;
}
function formatCacheHitPercent(cacheReadTokens, promptTokens, decimalPlaces = 0) {
  if (promptTokens === 0) return null;
  const missedInputTokens = promptTokens - cacheReadTokens;
  if (missedInputTokens === 0) return "100";
  const roundedUnits = roundedPercentUnits(cacheReadTokens, promptTokens, decimalPlaces);
  const fullHitUnits = decimalPlaces === 0 ? 100 : 1e3;
  if (roundedUnits < fullHitUnits) return displayPercentUnits(roundedUnits, decimalPlaces);
  let distinguishingPlaces = 1;
  let scaledDoubleGap = missedInputTokens * 200;
  const denominatorTens = Math.floor(promptTokens / 10);
  while (scaledDoubleGap <= denominatorTens) {
    scaledDoubleGap *= 10;
    distinguishingPlaces += 1;
  }
  const denominatorOnes = promptTokens % 10;
  let roundedLoss = 5;
  for (let loss = 1; loss < 5; loss += 1) {
    const factor = loss * 2 + 1;
    const threshold = factor * denominatorTens + Math.floor(factor * denominatorOnes / 10);
    if (scaledDoubleGap <= threshold) {
      roundedLoss = loss;
      break;
    }
  }
  return `99.${"9".repeat(distinguishingPlaces - 1)}${10 - roundedLoss}`;
}

// source/ui-chat/client/chat/stat-dialog.ts
var import_react38 = require("react");
var import_client18 = require("@deepseek-ai/dsh-client-ui-primitives/client");
function useStatDialog() {
  const [open, setOpen] = (0, import_react38.useState)(false);
  const rootRef = (0, import_react38.useRef)(null);
  const panelRef = (0, import_react38.useRef)(null);
  const anchorName = `--dsh-stat-${(0, import_react38.useId)().replace(/[^\w-]/g, "")}`;
  (0, import_client18.useDismissOnOutsidePointer)(rootRef, open, setOpen, panelRef);
  (0, import_react38.useEffect)(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClick = (e) => {
      if (e.target instanceof Node && rootRef.current?.contains(e.target) !== true && panelRef.current?.contains(e.target) !== true) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClick, true);
    };
  }, [open, setOpen]);
  return { open, setOpen, rootRef, panelRef, anchorName };
}

var TurnUsagePanel_default = { "root": "uic_8ff8731b_root", "trigger": "uic_8ff8731b_trigger", "label": "uic_8ff8731b_label", "action": "uic_8ff8731b_action" };

var stat_dialog_default = { "panel": "uic_ab51daef_panel", "title": "uic_ab51daef_title", "titleRule": "uic_ab51daef_titleRule", "titleValue": "uic_ab51daef_titleValue", "titleLabel": "uic_ab51daef_titleLabel", "details": "uic_ab51daef_details", "route": "uic_ab51daef_route", "reasoning": "uic_ab51daef_reasoning" };

// source/ui-chat/client/chat/TurnUsagePanel.tsx
var import_jsx_runtime26 = require("react/jsx-runtime");
function formatCompactCount(value, t) {
  return t("message.turnUsage.count", { count: formatTokens(value, t) });
}
function formatExactCount(value, t) {
  return t("message.turnUsage.count", { count: formatExactTokens(value, t) });
}
function TurnUsagePanel({ usage, t }) {
  const { open, setOpen, rootRef, panelRef, anchorName } = useStatDialog();
  const cacheHit = usage.cacheReadTokens === void 0 ? null : formatCacheHitPercent(usage.cacheReadTokens, usage.totalTokens - usage.outputTokens, 1);
  const total = formatCompactCount(usage.totalTokens, t);
  const routes = usage.routes?.map((route) => `${route.provider}/${route.model}`).join(", ") ?? "";
  return /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("span", { ref: rootRef, style: { anchorName }, className: TurnUsagePanel_default.root, children: [
    /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(
      "button",
      {
        type: "button",
        className: TurnUsagePanel_default.trigger,
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        onClick: () => {
          setOpen(!open);
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(import_client19.IconDatabaseOutlineRegular, {}),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: TurnUsagePanel_default.label, children: t("message.turnUsage.consumed", { total }) })
        ]
      }
    ),
    open && (0, import_react_dom.createPortal)(
      /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(
        "div",
        {
          ref: panelRef,
          className: stat_dialog_default.panel,
          role: "dialog",
          "aria-label": t("message.turnUsage.title"),
          style: { positionAnchor: anchorName },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: stat_dialog_default.title, children: [
              /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("span", { className: stat_dialog_default.titleLabel, children: [
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(import_client19.IconDatabaseOutlineRegular, {}),
                t("message.turnUsage.title")
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: stat_dialog_default.titleValue, children: formatExactCount(usage.totalTokens, t) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("div", { className: stat_dialog_default.titleRule, "aria-hidden": true }),
            /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("dl", { className: stat_dialog_default.details, "data-turn-usage-details": true, children: [
              routes !== "" && /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(import_jsx_runtime26.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dt", { children: t("message.turnUsage.model") }),
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dd", { className: stat_dialog_default.route, children: routes })
              ] }),
              cacheHit !== null && /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(import_jsx_runtime26.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dt", { children: t("message.turnUsage.cacheHit") }),
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dd", { children: `${cacheHit}%` })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dt", { children: t("message.turnUsage.input") }),
              /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dd", { children: formatExactCount(usage.uncachedInputTokens, t) }),
              usage.cacheReadTokens !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(import_jsx_runtime26.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dt", { children: t("message.turnUsage.cacheRead") }),
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dd", { children: formatExactCount(usage.cacheReadTokens, t) })
              ] }),
              usage.cacheWriteTokens !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(import_jsx_runtime26.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dt", { children: t("message.turnUsage.cacheWrite") }),
                /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dd", { children: formatExactCount(usage.cacheWriteTokens, t) })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("dt", { children: t("message.turnUsage.output") }),
              /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("dd", { children: [
                formatExactCount(usage.outputTokens, t),
                usage.reasoningTokens !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: stat_dialog_default.reasoning, children: t("message.turnUsage.reasoning", { tokens: formatExactCount(usage.reasoningTokens, t) }) })
              ] })
            ] })
          ]
        }
      ),
      document.body
    )
  ] });
}

// source/ui-chat/client/chat/turn-assistant.ts
function assistantText(blocks) {
  return blocks.flatMap((block) => block.kind === "text" ? [block.text] : []).join("");
}

var TurnTailNodeView_default = { "root": "uic_76ab278d_root", "actions": "uic_76ab278d_actions" };

// source/ui-chat/client/chat/TurnTailNodeView.tsx
var import_jsx_runtime27 = require("react/jsx-runtime");
function lastContent(snapshot2, turn, skipWarning) {
  const keys = snapshot2.locations.getTurn(turn);
  for (let index = keys.length - 1; index >= 0; index--) {
    const node = snapshot2.nodes.get(keys[index]);
    if (node === void 0 || node.kind === "turn-tail" || node.kind === "turn-process" || skipWarning && node.kind === "turn-max-tokens") continue;
    return node;
  }
  return void 0;
}
var TurnTailNodeView = (0, import_react39.memo)(function TurnTailNodeView2({
  node,
  openFile,
  forkAt,
  renderSlot,
  t,
  useAccess,
  useChat,
  usePerformanceUsage
}) {
  const detailed = usePerformanceUsage((mode) => mode) === "detailed";
  const forkAllowed = useAccess("session/fork");
  const data = node.data;
  const hasLaterChatNode = useChat((snapshot2) => (lastContent(snapshot2, data.turn, true)?.anchorSeq ?? -1) > (data.closing?.finalNode.seq ?? data.seq));
  const endsWithResponse = useChat((snapshot2) => {
    if (snapshot2.timeline.turnOrder.at(-1) !== data.turn) return false;
    const last = lastContent(snapshot2, data.turn, false);
    const block = last?.kind === "assistant-step" ? last.data.blocks.findLast((candidate) => candidate.kind !== "text" && candidate.kind !== "reasoning" || candidate.text.trim() !== "") : void 0;
    return block !== void 0 && hasAssistantReplyContent([block]);
  });
  const branchAction = (0, import_react39.useCallback)(() => {
    forkAt(data.seq);
  }, [data.seq, forkAt]);
  const turn = node.location.kind === "turn" || node.location.kind === "step" ? node.location.turn : void 0;
  if (turn === void 0) return null;
  const closing = data.closing;
  const owner = { turn, seq: closing?.finalNode.seq ?? data.seq, openFile };
  const tail = renderSlot("conversation.chat.turnTail", owner);
  if (closing === null) return tail === null ? null : /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: TurnTailNodeView_default.root, "data-turn-tail": data.turn, children: tail });
  const messageId = closing.finalNode.messageId;
  const assistantActions = messageId === void 0 ? null : renderSlot("conversation.chat.assistant-actions", { messageId });
  return /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)(
    "div",
    {
      className: TurnTailNodeView_default.root,
      "data-turn-tail": data.turn,
      "data-actions-reveal": endsWithResponse ? "always" : "hover",
      children: [
        tail,
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
          MessageIconActions,
          {
            text: assistantText(closing.blocks),
            time: closing.time,
            clock: "end",
            onBranch: forkAllowed ? branchAction : void 0,
            branchUnavailable: data.branchUnavailable || hasLaterChatNode,
            className: TurnTailNodeView_default.actions,
            extraActions: assistantActions,
            usageAction: detailed && data.tokenUsage !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(TurnUsagePanel, { usage: data.tokenUsage, t }) : null,
            t
          }
        )
      ]
    }
  );
});

// source/ui-chat/client/chat/TurnTriggerNodeView.tsx
var import_react40 = require("react");
var import_client20 = require("@deepseek-ai/dsh-client-ui-primitives/client");

// source/ui-chat/client/chat/turn-trigger.ts
function record2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}
function field(source, key) {
  return typeof source[key] === "string" ? source[key] : "";
}
function subagentTitle(reason) {
  if (typeof reason !== "string" || reason === "") return "message.trigger.subagent";
  switch (reason) {
    case "completed":
      return "message.trigger.subagent.completed";
    case "aborted":
      return "message.trigger.subagent.aborted";
    case "error":
      return "message.trigger.subagent.error";
    case "max-tokens":
      return "message.trigger.subagent.maxTokens";
    case "refusal":
      return "message.trigger.subagent.refusal";
    // Backends may extend the recorded reason vocabulary.
    default:
      return "message.trigger.subagent.unknown";
  }
}
function turnTriggerDetails(node) {
  const source = record2(node.source);
  const kind = field(source, "kind");
  let title = "message.trigger.request";
  let icon = "request";
  switch (kind) {
    case "retry":
      if (node.content.length === 0) return { title: "message.continuation.requested", icon: "continue", compact: true };
      break;
    case "goal": {
      title = "message.trigger.goal";
      icon = "goal";
      break;
    }
    case "agent-message":
      title = "message.trigger.agent";
      icon = "agent";
      break;
    case "team-message":
      title = "message.trigger.team";
      icon = "team";
      break;
    case "subagent-settled":
      title = subagentTitle(source.stopReason);
      icon = "subagent";
      break;
    case "webhook": {
      const github = field(source, "provider") === "github";
      title = github ? "message.trigger.github" : "message.trigger.webhook";
      icon = github ? "github" : "webhook";
      break;
    }
    case "schedule":
      title = "message.trigger.schedule";
      icon = "schedule";
      break;
    case "tool-jobs":
      title = "message.trigger.job";
      icon = "job";
      break;
    case "cordis-host-runner":
      title = "message.trigger.plugin";
      icon = "plugin";
      break;
    default:
      break;
  }
  return { title, icon };
}

var TurnTriggerNodeView_default = { "root": "uic_78bd8b90_root", "header": "uic_78bd8b90_header", "icon": "uic_78bd8b90_icon", "continuation": "uic_78bd8b90_continuation", "title": "uic_78bd8b90_title", "time": "uic_78bd8b90_time", "chevron": "uic_78bd8b90_chevron", "openChevron": "uic_78bd8b90_openChevron", "body": "uic_78bd8b90_body", "explanation": "uic_78bd8b90_explanation", "content": "uic_78bd8b90_content" };

// source/ui-chat/client/chat/TurnTriggerNodeView.tsx
var import_jsx_runtime28 = require("react/jsx-runtime");
var TRIGGER_ICONS = {
  continue: import_client20.IconPlayOutlineRegular,
  request: import_client20.IconContextInjectionOutlineRegular,
  goal: import_client20.IconGoalOutlineRegular,
  agent: import_client20.IconPaperPlaneOutlineRegular,
  team: import_client20.IconAgentsOutlineRegular,
  subagent: import_client20.IconAgentsOutlineRegular,
  github: import_client20.IconBranchOutlineRegular,
  webhook: import_client20.IconGlobeOutlineRegular,
  schedule: import_client20.IconClockOutlineRegular,
  job: import_client20.IconTerminalOutlineRegular,
  plugin: import_client20.IconCordisPluginOutlineRegular
};
function TurnTriggerNodeView({ node, t }) {
  const [open, setOpen] = (0, import_react40.useState)(false);
  const bodyId = (0, import_react40.useId)();
  if (isResidentDegradedSource(node.data.source)) {
    return /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(ResidentDegradedNotice, { node, t });
  }
  const details = turnTriggerDetails(node.data);
  const TriggerIcon = TRIGGER_ICONS[details.icon];
  if (details.compact) return /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: TurnTriggerNodeView_default.continuation, "data-generation-continuation": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: TurnTriggerNodeView_default.icon, "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(TriggerIcon, { size: 14 }) }),
    /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { children: t(details.title) })
  ] });
  const date2 = new Date(node.data.time);
  const time = formatMessageClock(node.data.time, t);
  return /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("section", { className: TurnTriggerNodeView_default.root, "data-turn-trigger": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("button", { className: TurnTriggerNodeView_default.header, type: "button", "aria-expanded": open, "aria-controls": bodyId, onClick: () => {
      setOpen(!open);
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: TurnTriggerNodeView_default.icon, "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(TriggerIcon, { size: 14 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: TurnTriggerNodeView_default.title, children: t(details.title) }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("time", { className: TurnTriggerNodeView_default.time, dateTime: date2.toISOString(), children: time }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(import_client20.IconChevronDownOutlineRegular, { size: 12, className: open ? TurnTriggerNodeView_default.openChevron : TurnTriggerNodeView_default.chevron })
    ] }),
    open && /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { id: bodyId, className: TurnTriggerNodeView_default.body, children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: TurnTriggerNodeView_default.explanation, children: t("message.trigger.explanation") }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("div", { className: TurnTriggerNodeView_default.content, children: /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(NoticeBody, { content: node.data.content, source: node.data.source, t }) })
    ] })
  ] });
}

// source/ui-chat/client/chat/register-node-renderers.ts
function registerChatNodeRenderers(ctx, performanceUsage) {
  const injectCompaction = compactionRows(ctx);
  ctx.effect(() => ctx.slots.registerFactory({
    name: "conversation.chat.reasoning.content",
    scope: "root",
    locale: NS
  }, ReasoningContent));
  ctx.slots.inject("conversation.chat.reasoning.body", () => ctx.slots.register({
    name: "conversation.chat.reasoning.body",
    priority: 100
  }, DefaultReasoningBody));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
    name: "conversation.chat.node",
    key: "user",
    locale: NS,
    children: {
      "conversation.chat.user.before": { kind: "chain", scope: "session" },
      "conversation.chat.user-actions": { kind: "list", scope: "session" }
    }
  }, UserMessageNodeView));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
    name: "conversation.chat.node",
    key: "steering",
    locale: NS,
    inject: () => ({ renderSlotChain: () => null, renderSlot: () => null })
  }, UserMessageNodeView));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "context", locale: NS },
    ContextMessageNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "turn-trigger", locale: NS },
    TurnTriggerNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "system-prompt", locale: NS },
    SystemPromptNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
    name: "conversation.chat.node",
    key: "assistant-step",
    locale: NS,
    children: {
      "conversation.chat.reasoning.body": { kind: "single", scope: "session" },
      "conversation.chat.message.images": { kind: "single", scope: "session" }
    },
    inject: (sessionId) => ({
      resolveFilePath: sessionFilePath(ctx, sessionId),
      resolveFileHost: () => sessionExecutionHost(ctx, sessionId)?.id,
      fileMentions: (owner, getFileTriggerProps) => ctx.get("chatFileMentions")?.forClosing(owner, sessionId, getFileTriggerProps)
    })
  }, AssistantNodeView));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
    name: "conversation.chat.node",
    key: "command",
    locale: NS,
    children: { "conversation.chat.commandview": { kind: "keyed", scope: "session" } }
  }, CommandNodeView));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "manual-compaction", locale: NS, inject: injectCompaction },
    ManualCompactionNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "compaction", locale: NS, inject: injectCompaction },
    CompactionNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "inherited-history", locale: NS },
    InheritedHistoryNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "model-retry", locale: NS },
    RetryNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "turn-error", locale: NS },
    TurnErrorNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "turn-max-tokens", locale: NS },
    TurnMaxTokensNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "turn-process", locale: NS },
    TurnProcessNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
    name: "conversation.chat.node",
    key: "turn-tail",
    locale: NS,
    inject: () => ({ hooks: { performanceUsage } }),
    children: {
      "conversation.chat.turnTail": { kind: "list", scope: "session" },
      "conversation.chat.assistant-actions": { kind: "list", scope: "session" }
    }
  }, TurnTailNodeView));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "resident-process", locale: NS },
    ResidentProcessNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "resident-entry", locale: NS },
    ResidentEntryNodeView
  ));
  ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key: "unknown", locale: NS },
    UnknownNodeView
  ));
}

// source/ui-chat/client/chat/UserContent.tsx
var import_react41 = require("react");
var import_client21 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_jsx_runtime29 = require("react/jsx-runtime");
var EMPTY_LABELS = [];
function UserContent({ content, loadImage, facts, interactive = false, ellipsis = false, renderSlot, renderFactorySlot, t }) {
  const { text, attachments, extraBlocks, referenceLabels = EMPTY_LABELS } = content;
  const compactImages = attachments.length > 1;
  const truncated = (0, import_react41.useCallback)((total) => t("json.truncated", { total }), [t]);
  const showBubble = text !== "" || extraBlocks.length > 0;
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: MessageItem_default.userStack, children: [
    attachments.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("div", { className: MessageItem_default.attachmentRow, "data-message-attachments": true, children: attachments.map((attachment, index) => attachment.type === "image" ? /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(import_react41.Fragment, { children: renderSlot("conversation.chat.user.images", {
      images: [attachment.image],
      loadImage,
      align: "end",
      compact: compactImages
    }) }, `image:${index}`) : /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("span", { className: MessageItem_default.fileCard, title: attachment.file.name, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(import_client21.FileTypeIcon, { path: attachment.file.name, className: MessageItem_default.fileIcon }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("span", { className: MessageItem_default.fileContent, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: MessageItem_default.fileName, children: attachment.file.name }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: MessageItem_default.fileMeta, children: [(0, import_client21.fileExtension)(attachment.file.name).toUpperCase().slice(0, 8), (0, import_client21.fileSizeText)(attachment.file.bytes)].filter(Boolean).join(" ") })
      ] })
    ] }, `file:${index}`)) }),
    showBubble && /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(import_client21.UserMessageBubble, { "data-message-bubble": "", "data-text-interaction-source": "", children: [
      renderFactorySlot("conversation.user.text", { text, facts, interactive, ellipsis }),
      extraBlocks.map((block, index) => /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(import_client21.JsonBlock, { label: t("message.extraBlock"), payload: block, truncatedLabel: truncated }, index))
    ] }),
    referenceLabels.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("div", { className: MessageItem_default.referenceSummary, children: t("message.referenceSummary", { labels: referenceLabels.join(t("message.referenceSeparator")) }) })
  ] });
}

// source/ui-chat/client/chat/StatsPills.tsx
var import_react42 = require("react");
var import_react_dom2 = require("react-dom");
var import_client22 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var StatsPills_default = { "anchor": "uic_420d59bc_anchor", "pill": "uic_420d59bc_pill", "label": "uic_420d59bc_label", "sep": "uic_420d59bc_sep" };

// source/ui-chat/client/chat/StatsPills.tsx
var import_jsx_runtime30 = require("react/jsx-runtime");
function formatDuration2(ms, t) {
  const s = ms / 1e3;
  if (s < 60) return t("duration.compactSeconds", { seconds: Math.round(s * 10) / 10 });
  const whole = Math.round(s);
  return t("duration.compactMinutes", {
    minutes: Math.floor(whole / 60),
    seconds: whole % 60
  });
}
function cacheHitPercent(usage) {
  const denominator = billedInputTokens(usage);
  return formatCacheHitPercent(usage.cacheReadTokens, denominator);
}
function billedInputTokens(usage) {
  return usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
}
function exactCount(value, t) {
  return t("message.turnUsage.count", { count: formatExactTokens(value, t) });
}
function reading(first, second) {
  if (second === null) return { label: first, text: first };
  return {
    label: /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
      first,
      /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("span", { className: StatsPills_default.sep, "aria-hidden": true, children: "\xB7" }),
      second
    ] }),
    text: `${first} \xB7 ${second}`
  };
}
function decodeSpeed(stats, t) {
  return t("message.tokensPerSecond", {
    tps: formatTokensPerSecond(stats.decodeTokens / (stats.decodeMs / 1e3))
  });
}
var FULL_READING_TOOLTIP = { side: "top", portal: true, delayMs: 200, onlyWhenClipped: true };
function PlainPill({ stat, icon, label, text }) {
  return /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("span", { className: StatsPills_default.anchor, "data-composer-stat": stat, children: /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(import_client22.Tooltip, { label: text, ...FULL_READING_TOOLTIP, openOnClick: true, children: /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("span", { className: StatsPills_default.pill, children: [
    icon,
    /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("span", { className: StatsPills_default.label, children: label })
  ] }) }) });
}
function DialogPill({ stat, icon, label, text, title, titleValue, children }) {
  const { open, setOpen, rootRef, panelRef, anchorName } = useStatDialog();
  return /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("span", { ref: rootRef, style: { anchorName }, className: StatsPills_default.anchor, "data-composer-stat": stat, children: [
    /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(import_client22.Tooltip, { label: text, ...FULL_READING_TOOLTIP, disabled: open, children: /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(
      "button",
      {
        type: "button",
        className: StatsPills_default.pill,
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        "aria-label": text,
        onClick: () => {
          setOpen(!open);
        },
        children: [
          icon,
          /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("span", { className: StatsPills_default.label, children: label })
        ]
      }
    ) }),
    open && (0, import_react_dom2.createPortal)(
      /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(
        "div",
        {
          ref: panelRef,
          className: stat_dialog_default.panel,
          role: "dialog",
          "aria-label": title,
          style: { positionAnchor: anchorName },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("div", { className: stat_dialog_default.title, children: [
              /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("span", { className: stat_dialog_default.titleLabel, children: [
                icon,
                title
              ] }),
              titleValue !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("span", { className: stat_dialog_default.titleValue, children: titleValue })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("div", { className: stat_dialog_default.titleRule, "aria-hidden": true }),
            children
          ]
        }
      ),
      document.body
    )
  ] });
}
var ActivityPill = (0, import_react42.memo)(function ActivityPill2({ useProjection, usePerformanceUsage, t }) {
  const mode = usePerformanceUsage((value) => value);
  const stats = useProjection("sessionStats");
  if (stats === void 0 || stats.steps === 0) return null;
  const speed = stats.decodeMs > 0 ? decodeSpeed(stats, t) : null;
  const icon = /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(import_client22.IconGaugeOutlineRegular, {});
  if (mode === "compact") {
    if (speed === null) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(PlainPill, { stat: "activity", icon, ...reading(speed, null) });
  }
  const counts = t("stats.counts", { turns: stats.turns, steps: stats.steps });
  const content = { stat: "activity", icon, ...reading(counts, speed) };
  if (stats.llmMs <= 0 && stats.toolMs <= 0 && stats.ttftSteps <= 0 && speed === null) return /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(PlainPill, { ...content });
  return (
    // The counts head the dialog, so a cut-off reading stays complete once the dialog opens.
    /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(DialogPill, { ...content, title: t("stats.dialog.title"), titleValue: counts, children: /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("dl", { className: stat_dialog_default.details, "data-session-stats-details": true, children: [
      stats.llmMs > 0 && /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("stats.dialog.llmTime") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: formatDuration2(stats.llmMs, t) })
      ] }),
      stats.toolMs > 0 && /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("stats.dialog.toolTime") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: formatDuration2(stats.toolMs, t) })
      ] }),
      stats.ttftSteps > 0 && /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("stats.dialog.ttft") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: formatDuration2(stats.ttftMs / stats.ttftSteps, t) })
      ] }),
      speed !== null && /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("stats.dialog.speed") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: speed })
      ] })
    ] }) })
  );
});
var UsagePill = (0, import_react42.memo)(function UsagePill2({ useProjection, usePerformanceUsage, t }) {
  const mode = usePerformanceUsage((value) => value);
  const usage = useProjection("tokenUsage");
  if (usage === void 0 || billedInputTokens(usage) === 0 && usage.outputTokens === 0) return null;
  const cacheHit = cacheHitPercent(usage);
  const cacheHitText = cacheHit !== null ? t("stats.cacheHit", { percent: cacheHit }) : null;
  const icon = /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(import_client22.IconDatabaseOutlineRegular, {});
  if (mode === "compact") {
    return cacheHitText === null ? null : /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(PlainPill, { stat: "usage", icon, ...reading(cacheHitText, null) });
  }
  const total = billedInputTokens(usage) + usage.outputTokens;
  const totalText = t("message.turnUsage.count", { count: formatTokens(total, t) });
  return /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(
    DialogPill,
    {
      stat: "usage",
      icon,
      ...reading(totalText, cacheHitText),
      title: t("stats.dialog.usageTitle"),
      titleValue: exactCount(total, t),
      children: /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("dl", { className: stat_dialog_default.details, "data-session-stats-usage": true, children: [
        cacheHit !== null && /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("message.turnUsage.cacheHit") }),
          /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: `${cacheHit}%` })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("message.turnUsage.input") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: exactCount(usage.uncachedInputTokens, t) }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("message.turnUsage.cacheRead") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: exactCount(usage.cacheReadTokens, t) }),
        usage.cacheWriteTokens !== 0 && /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)(import_jsx_runtime30.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("message.turnUsage.cacheWrite") }),
          /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: exactCount(usage.cacheWriteTokens, t) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dt", { children: t("message.turnUsage.output") }),
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("dd", { children: exactCount(usage.outputTokens, t) })
      ] })
    }
  );
});

// source/ui-chat/client/conversation-nodes/common.ts
var CHAT_SYNTHETIC_SEQ_OFFSETS = {
  interruptedAssistant: -0.9,
  interruptedFollowup: -0.8,
  processControl: -0.1,
  maxTokensNotice: 0.05,
  finalizedFollowup: 0.1
};
function contextLocation(context) {
  return context.start?.location ?? context.matches[0]?.location ?? { kind: "unresolved" };
}
function locationCoordinates(location) {
  if (location.kind === "step") return { turn: location.turn.turn, step: location.step.step };
  if (location.kind === "turn") return { turn: location.turn.turn };
  return {};
}
function chatNode(context, kind, anchorSeq, data, options = {}) {
  return {
    key: context.key,
    kind,
    id: context.id,
    target: "chat",
    anchorSeq,
    location: options.location ?? contextLocation(context),
    visibility: options.visibility ?? "visible",
    groupTree: options.groupTree,
    data
  };
}

// source/ui-chat/client/conversation-nodes/event-projection.ts
function asRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
function readString(record3, key) {
  const value = record3[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}
function collect(source, member, field2) {
  const list = source[member];
  if (!Array.isArray(list)) return [];
  const seen = [];
  for (const entry of list) {
    const record3 = asRecord2(entry);
    const value = record3 === null ? null : readString(record3, field2);
    if (value !== null && !seen.includes(value)) seen.push(value);
  }
  return seen;
}
function joined(names) {
  return names.length > 0 ? names.join(", ") : null;
}
var KNOWN_FORMS = [
  "instructions",
  "catalog",
  "snapshot",
  "notice",
  "relay",
  "recall"
];
function contextForm(source) {
  const record3 = asRecord2(source);
  const form = record3 === null ? null : readString(record3, "form");
  return form !== null && KNOWN_FORMS.includes(form) ? form : null;
}
function contextProducer(source) {
  const record3 = asRecord2(source);
  const kind = record3 === null ? null : readString(record3, "kind");
  if (record3 === null || kind === null) return { role: "inject", label: null };
  switch (kind) {
    case "session-reference":
      return { role: "recall", label: joined(collect(record3, "references", "label")) ?? kind };
    case "agent-instructions":
      return { role: "inject", label: joined(collect(record3, "changes", "path")) ?? kind };
    case "skill-invocation":
      return { role: "inject", label: readString(record3, "name") ?? kind };
    default:
      return { role: "inject", label: kind };
  }
}
function sessionRecallLabels(source) {
  const record3 = asRecord2(source);
  if (record3 === null || readString(record3, "kind") !== "session-reference") return [];
  return collect(record3, "references", "label");
}
function skillInvocationName(source) {
  const record3 = asRecord2(source);
  if (record3 === null || readString(record3, "kind") !== "skill-invocation") return null;
  return readString(record3, "name");
}
function toAssistantBlocks(content) {
  return content.map(toAssistantBlock);
}
function toAssistantBlock(block) {
  switch (block.type) {
    case "text":
      return { kind: "text", text: block.text };
    case "reasoning":
      return { kind: "reasoning", text: block.text };
    case "image":
      return { kind: "image", attachment: block.attachment };
    case "tool-call":
      return { kind: "tool-call", callId: String(block.id), name: block.name, argsRaw: block.arguments };
    default:
      return { kind: "other", block };
  }
}
function emptyAssistantBlock(blockType) {
  switch (blockType) {
    case "text":
      return { kind: "text", text: "" };
    case "reasoning":
      return { kind: "reasoning", text: "" };
    case "tool-call":
      return { kind: "tool-call", callId: "", name: "", argsRaw: "" };
    default:
      return { kind: "other", block: null };
  }
}
function displayFailure(failure) {
  if (failure === null || typeof failure !== "object") return { message: String(failure) };
  const record3 = failure;
  const code = typeof record3.code === "string" ? record3.code : void 0;
  if (code === "AUTH") return { code, message: "" };
  return {
    ...code === void 0 ? {} : { code },
    message: typeof record3.message === "string" ? record3.message : JSON.stringify(failure)
  };
}

// source/ui-chat/client/conversation-nodes/assistant.ts
function initialState2(turn, step) {
  return {
    turn,
    step,
    blocks: [],
    visibleByIndex: [],
    visibleBlocks: 0,
    firstVisibleSeq: void 0,
    firstVisibleTime: void 0,
    final: void 0,
    usage: void 0
  };
}
function compactBlocks(blocks) {
  return blocks.filter((block) => block !== void 0);
}
function blockIsVisible(block) {
  if (block === void 0 || block.kind === "tool-call") return false;
  if (block.kind === "text" || block.kind === "reasoning") return block.text.trim() !== "";
  return true;
}
function hasVisibleContent(blocks) {
  return blocks.some(blockIsVisible);
}
function hasInterruptionEvidence(blocks) {
  return blocks.some((block) => {
    if (block.kind === "text" || block.kind === "reasoning") return block.text.trim() !== "";
    return true;
  });
}
function updateChunk(state, chunk, seq, time) {
  if (chunk.type === "tool-call-delta") {
    const previous = state.blocks[chunk.index];
    if (previous?.kind === "tool-call" && previous.callId !== "" && (chunk.name === void 0 || chunk.name === previous.name)) return state;
  }
  const blocks = [...state.blocks];
  let changedIndex = -1;
  let previousVisible = false;
  let nextVisible = false;
  switch (chunk.type) {
    case "block-start":
      changedIndex = chunk.index;
      previousVisible = state.visibleByIndex[chunk.index] === true;
      blocks[chunk.index] = emptyAssistantBlock(chunk.blockType);
      nextVisible = blockIsVisible(blocks[chunk.index]);
      break;
    case "text-delta": {
      const previous = blocks[chunk.index];
      changedIndex = chunk.index;
      previousVisible = state.visibleByIndex[chunk.index] === true;
      blocks[chunk.index] = { kind: "text", text: (previous?.kind === "text" ? previous.text : "") + chunk.text };
      nextVisible = previous?.kind === "text" && previousVisible || chunk.text.trim() !== "";
      break;
    }
    case "reasoning-delta": {
      const previous = blocks[chunk.index];
      changedIndex = chunk.index;
      previousVisible = state.visibleByIndex[chunk.index] === true;
      blocks[chunk.index] = { kind: "reasoning", text: (previous?.kind === "reasoning" ? previous.text : "") + chunk.text };
      nextVisible = previous?.kind === "reasoning" && previousVisible || chunk.text.trim() !== "";
      break;
    }
    case "tool-call-delta": {
      const previous = blocks[chunk.index];
      changedIndex = chunk.index;
      previousVisible = state.visibleByIndex[chunk.index] === true;
      blocks[chunk.index] = {
        kind: "tool-call",
        callId: (previous?.kind === "tool-call" ? previous.callId : "") || String(chunk.id),
        name: chunk.name ?? (previous?.kind === "tool-call" ? previous.name : ""),
        argsRaw: previous?.kind === "tool-call" ? previous.argsRaw : ""
      };
      break;
    }
    case "block-end":
      changedIndex = chunk.index;
      previousVisible = state.visibleByIndex[chunk.index] === true;
      blocks[chunk.index] = toAssistantBlock(chunk.block);
      nextVisible = blockIsVisible(blocks[chunk.index]);
      break;
    case "usage":
      return { ...state, usage: chunk.usage };
    default:
      return state;
  }
  const visibleBlocks = state.visibleBlocks - Number(previousVisible) + Number(nextVisible);
  let visibleByIndex = state.visibleByIndex;
  if (previousVisible !== nextVisible) {
    const next = [...visibleByIndex];
    next[changedIndex] = nextVisible;
    visibleByIndex = next;
  }
  return {
    ...state,
    blocks,
    visibleByIndex,
    visibleBlocks,
    ...visibleBlocks > 0 && state.firstVisibleSeq === void 0 ? { firstVisibleSeq: seq, firstVisibleTime: time } : {}
  };
}
function settleMessage(state, match, event) {
  const blocks = toAssistantBlocks(event.data.message.content);
  const visibleByIndex = blocks.map(blockIsVisible);
  return {
    ...state,
    blocks,
    visibleByIndex,
    visibleBlocks: visibleByIndex.reduce((count, visible) => count + Number(visible), 0),
    final: match,
    usage: event.data.usage
  };
}
function closedBoundary(location) {
  if (location.kind === "step" && location.step.status === "closed" && location.step.end !== void 0) {
    return location.step.end;
  }
  if ((location.kind === "step" || location.kind === "turn") && location.turn.status === "closed" && location.turn.end !== void 0) {
    return location.turn.end;
  }
  return void 0;
}
function finalNode(state, context) {
  const final = state.final;
  if (final?.event.type === "assistant/message") {
    const event = final.event;
    return {
      kind: "assistant",
      seq: event.seq,
      messageId: event.data.message.id,
      time: event.time,
      turn: state.turn,
      step: state.step,
      blocks: toAssistantBlocks(event.data.message.content),
      usage: event.data.usage,
      ...event.data.interrupted === true ? { interrupted: true } : {}
    };
  }
  const location = context.start?.location ?? context.matches.at(-1)?.location;
  const boundary = location === void 0 ? void 0 : closedBoundary(location);
  if (boundary === void 0) return void 0;
  const blocks = compactBlocks(state.blocks);
  if (!hasInterruptionEvidence(blocks)) return void 0;
  return {
    kind: "assistant",
    seq: boundary.seq + CHAT_SYNTHETIC_SEQ_OFFSETS.interruptedAssistant,
    time: boundary.time,
    turn: state.turn,
    step: state.step,
    blocks,
    interrupted: true
  };
}
function fallbackState2(context) {
  let state;
  for (const match of context.matches) {
    if (match.event.type === "assistant/live-chunk") {
      state ??= initialState2(match.event.data.turn, match.event.data.step);
      state = updateChunk(state, match.event.data.chunk, match.event.seq, match.event.time);
      continue;
    }
    if (match.event.type === "assistant/message") {
      state ??= initialState2(match.event.data.turn, match.event.data.step);
      state = settleMessage(state, match, match.event);
      continue;
    }
    if (match.event.type === "llm/retry" && state !== void 0) {
      state = initialState2(state.turn, state.step);
    }
  }
  return state;
}
function projectAssistant(context) {
  const state = context.state ?? fallbackState2(context);
  if (state === void 0) return void 0;
  const settled = finalNode(state, context);
  let status = "running";
  if (settled !== void 0) status = settled.interrupted === true ? "interrupted" : "settled";
  return {
    status,
    turn: state.turn,
    step: state.step,
    blocks: settled?.blocks ?? compactBlocks(state.blocks),
    time: settled?.time ?? state.firstVisibleTime ?? context.matches[0]?.event.time ?? 0,
    ...state.usage === void 0 ? {} : { usage: state.usage },
    ...settled === void 0 ? {} : { finalNode: settled }
  };
}
function publishedAssistantData(context) {
  const location = context.start?.location ?? context.matches.at(-1)?.location;
  return location?.kind === "step" ? location.step.data.get("assistant-step") : void 0;
}
var assistantDefinition = {
  kind: "assistant-step",
  target: "chat",
  match: (event) => {
    if (event.type === "step/start") return { id: `${event.data.turn}:${event.data.step}`, role: "start" };
    if (event.type === "assistant/live-chunk" || event.type === "assistant/message" && event.surfaceOp === "append") {
      return { id: `${event.data.turn}:${event.data.step}`, role: "update" };
    }
    if (event.type === "llm/retry") {
      return { id: `${event.data.turn}:${event.data.step}`, role: "update" };
    }
    return null;
  },
  start: (_context, match) => {
    if (match.event.type !== "step/start") throw new Error("assistant-step start requires step/start");
    return initialState2(match.event.data.turn, match.event.data.step);
  },
  update: (context, match) => {
    if (match.event.type === "assistant/live-chunk") {
      return updateChunk(context.state, match.event.data.chunk, match.event.seq, match.event.time);
    }
    if (match.event.type === "assistant/message") return settleMessage(context.state, match, match.event);
    if (match.event.type === "llm/retry") {
      return initialState2(context.state.turn, context.state.step);
    }
    return context.state;
  },
  publication: (match) => {
    if (match.event.type === "step/start") return "none";
    if (match.event.type !== "assistant/live-chunk") return "immediate";
    const type = match.event.data.chunk.type;
    return type === "usage" || type === "finish" ? "none" : "animation-frame";
  },
  buildLocationData: (context, scope) => {
    if (scope !== "step") return null;
    const projected = projectAssistant(context);
    if (projected === void 0) return null;
    return {
      kind: "step",
      turn: projected.turn,
      step: projected.step,
      key: "assistant-step",
      value: projected
    };
  },
  buildViewNode: (context) => {
    const current = context.current.get("chat");
    const state = context.state ?? fallbackState2(context);
    const data = publishedAssistantData(context);
    if (state === void 0 || data === void 0) {
      return current == null ? null : { ...current, visibility: "hidden" };
    }
    const settled = data.finalNode;
    const visible = settled === void 0 ? state.visibleBlocks > 0 : hasVisibleContent(data.blocks);
    if (settled === void 0 && !visible && current == null) return null;
    const anchorSeq = (settled?.interrupted === true ? settled.seq : state.firstVisibleSeq ?? settled?.seq) ?? context.matches[0]?.event.seq ?? 0;
    return chatNode(context, "assistant-step", anchorSeq, data, {
      visibility: settled?.interrupted === true || visible ? "visible" : "hidden"
    });
  }
};
function registerAssistantConversationNode(ctx) {
  const match = assistantDefinition.match.bind(assistantDefinition);
  ctx.uiConversation.events.register({
    ...assistantDefinition,
    match: {
      "step/start": match,
      "assistant/live-chunk": match,
      "assistant/message": match,
      "llm/retry": match
    }
  });
}

// source/ui-chat/client/conversation-nodes/chat-snapshot-builder.ts
var import_dsh_client_store5 = require("@deepseek-ai/dsh-client-store");

// source/ui-chat/client/contract/chat-visibility.ts
function isVisibleChatNode(node) {
  if (node.kind === "command") {
    if (node.data.name === "permission") return false;
    if (node.data.name === "team" && node.data.outcome?.kind !== "error") {
      const selection = node.data.args?.trim();
      if (selection === "on" || selection === "off") return false;
    }
  }
  return node.visibility === "visible" && (node.kind !== "system-prompt" || node.data.message !== void 0);
}

// source/ui-chat/client/conversation-nodes/group-tree-segments.ts
var NO_TURNS = [];
var GroupTreeSegments = class {
  /** @param position - group-tree position whose Nodes open a segment. */
  constructor(position) {
    this.position = position;
  }
  /** Opening Node count by owning Turn. */
  openings = /* @__PURE__ */ new Map();
  latestOpening;
  latestStart;
  /**
   * Account one Node change.
   * @param previous - replaced Node; absent for an addition.
   * @param next - replacing Node; absent for a removal.
   */
  track(previous, next) {
    const before = this.openingTurn(previous);
    const after = this.openingTurn(next);
    if (before === after) return;
    if (before !== void 0 && this.adjust(before, -1) === 0 && before === this.latestOpening) {
      this.latestOpening = this.lastOpeningTurn();
    }
    if (after !== void 0) {
      this.adjust(after, 1);
      if (this.latestOpening === void 0 || after > this.latestOpening) this.latestOpening = after;
    }
  }
  /**
   * Test latest-segment membership as of the last `settle`.
   * @param turn - owning Turn, when resolved.
   * @returns whether the Turn belongs to the latest segment.
   */
  inLatest(turn) {
    return turn !== void 0 && this.latestStart !== void 0 && turn >= this.latestStart;
  }
  /**
   * Move the latest segment start for the currently loaded Turns.
   * @param turnOrder - loaded Turns in ascending timeline order.
   * @returns loaded Turns that entered or left the latest segment, in ascending order.
   */
  settle(turnOrder) {
    const previous = this.latestStart;
    const start = this.latestOpening ?? turnOrder[0];
    if (start === previous) return NO_TURNS;
    this.latestStart = start;
    const bounded = previous !== void 0 && start !== void 0;
    const low = bounded ? Math.min(previous, start) : Number.NEGATIVE_INFINITY;
    const high = bounded ? Math.max(previous, start) : Number.POSITIVE_INFINITY;
    const changed = [];
    for (const turn of turnOrder.slice(turnOrder.findLastIndex((turn2) => turn2 < low) + 1)) {
      if (turn >= high) break;
      changed.push(turn);
    }
    return changed;
  }
  openingTurn(node) {
    return node !== void 0 && isAtOrOutside(node, this.position) ? locationCoordinates(node.location).turn : void 0;
  }
  lastOpeningTurn() {
    let last;
    for (const turn of this.openings.keys()) {
      if (last === void 0 || turn > last) last = turn;
    }
    return last;
  }
  /** @returns the Turn's opening count after the change; zero removes the Turn. */
  adjust(turn, delta) {
    const next = (this.openings.get(turn) ?? 0) + delta;
    if (next > 0) this.openings.set(turn, next);
    else this.openings.delete(turn);
    return next;
  }
};

// source/ui-chat/client/conversation-nodes/turn-navigation.ts
var PROMPT_PREVIEW_LIMIT = 50;
var RESPONSE_PREVIEW_LIMIT = 120;
function preview(parts, limit) {
  let text = "";
  let unread = false;
  for (const part of parts) {
    if (text.length >= limit * 2) {
      unread = true;
      break;
    }
    const clipped = part.length > limit * 2;
    const chunk = clipped ? part.slice(0, limit * 2) : part;
    text += text === "" ? chunk : ` ${chunk}`;
    if (clipped) {
      unread = true;
      break;
    }
  }
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length > limit - 1) return `${normalized.slice(0, limit - 1).trimEnd()}\u2026`;
  return unread ? `${normalized}\u2026` : normalized;
}
function promptText(node) {
  if (node.kind !== "user") return "";
  return preview(node.data.content.flatMap((block) => block.type === "text" ? [block.text] : []), PROMPT_PREVIEW_LIMIT);
}
function responseText(node) {
  if (node.kind !== "assistant-step") return "";
  return preview(
    node.data.blocks.flatMap((block) => block.kind === "text" ? [block.text] : []),
    RESPONSE_PREVIEW_LIMIT
  );
}
function sameTurnNavigationItem(left, right) {
  if (left === void 0 || right === void 0) return left === right;
  return left.turn === right.turn && left.anchorKey === right.anchorKey && left.prompt === right.prompt && left.response === right.response;
}
function turnNavigationItem(turn, locations, nodes) {
  const loaded = locations.getTurn(turn).map((key) => nodes.get(key)).filter((node) => node !== void 0 && isVisibleChatNode(node));
  const user = loaded.find((node) => node.kind === "user");
  const anchor = user ?? loaded[0];
  if (anchor === void 0) return void 0;
  const response = loaded.findLast((node) => responseText(node) !== "");
  return {
    turn,
    anchorKey: anchor.key,
    prompt: user === void 0 ? "" : promptText(user),
    response: response === void 0 ? "" : responseText(response)
  };
}

// source/ui-chat/client/conversation-nodes/turn-process-presentation.ts
function nodeTurn(node) {
  const location = node?.location;
  return location?.kind === "turn" || location?.kind === "step" ? location.turn.turn : void 0;
}
function samePresentation(left, right) {
  return left === right || left !== void 0 && right !== void 0 && left.spec === right.spec && left.turn === right.turn && left.turnStarted === right.turnStarted && left.turnClosed === right.turnClosed && left.hasExternalProcess === right.hasExternalProcess && left.hasNonReplyProcess === right.hasNonReplyProcess && left.hasInterleavedInput === right.hasInterleavedInput && left.resident === right.resident;
}
function derivePresentation(turn, locations, nodes) {
  const keys = locations.getTurn(turn);
  const control = keys.map((key) => nodes.get(key)).find((node) => node?.kind === "turn-process");
  if (control === void 0) return void 0;
  const spec = control.data;
  const location = control.location;
  if (location.kind !== "turn" && location.kind !== "step") return void 0;
  let openingHumanAnchor;
  for (const key of keys) {
    const node = nodes.get(key);
    if (node !== void 0 && isAtOrOutside(node, "input") && (spec.controlAnchorSeq === location.turn.start?.seq || node.anchorSeq < spec.controlAnchorSeq)) {
      openingHumanAnchor = Math.max(openingHumanAnchor ?? node.anchorSeq, node.anchorSeq);
    }
  }
  let hasExternalProcess = false;
  let hasNonReplyProcess = false;
  let hasInterleavedInput = false;
  for (const key of keys) {
    const node = nodes.get(key);
    if (node === void 0 || !isVisibleChatNode(node) || node.kind === "turn-process") continue;
    if (isAtOrOutside(node, "input") && (openingHumanAnchor === void 0 || node.anchorSeq > openingHumanAnchor)) {
      hasInterleavedInput = true;
    }
    if (isAtOrOutside(node, "turn") || node.anchorSeq < spec.processStartSeq || spec.answerAnchorSeq !== null && node.anchorSeq >= spec.answerAnchorSeq) continue;
    if (node.kind !== "assistant-step" || spec.answerStep === null || node.data.step !== spec.answerStep) {
      hasExternalProcess = true;
      if (node.kind !== "assistant-step" || node.data.blocks.some((block) => block.kind === "reasoning" && block.text.trim() !== "")) {
        hasNonReplyProcess = true;
      }
    }
  }
  const resident = location.turn.data.get("resident-turn");
  return {
    turn,
    spec,
    ...resident !== void 0 ? { resident } : {},
    turnStarted: location.turn.start !== void 0,
    turnClosed: location.turn.status === "closed",
    hasExternalProcess,
    hasNonReplyProcess,
    hasInterleavedInput
  };
}
var ChatTurnProcessProjector = class {
  presentations = /* @__PURE__ */ new Map();
  /**
   * Read the retained process presentation for a Node's Turn.
   * @param node - Current Chat Node.
   * @returns The Turn's process presentation, when present.
   */
  get(node) {
    const turn = nodeTurn(node);
    return turn === void 0 ? void 0 : this.presentations.get(turn);
  }
  /**
   * Replace every projected Turn.
   * @param order - visible Chat Node order.
   * @param locations - current Chat Location index.
   * @param nodes - current Chat Node store.
   * @returns Turns whose process presentation changed.
   */
  replace(order, locations, nodes) {
    const turns = /* @__PURE__ */ new Set();
    for (const key of order) {
      const turn = nodeTurn(nodes.get(key));
      if (turn !== void 0) turns.add(turn);
    }
    const changed = /* @__PURE__ */ new Set();
    for (const turn of /* @__PURE__ */ new Set([...this.presentations.keys(), ...turns])) {
      if (this.set(turn, turns.has(turn) ? derivePresentation(turn, locations, nodes) : void 0)) {
        changed.add(turn);
      }
    }
    return changed;
  }
  /**
   * Recompute selected Turns after incremental Node changes.
   * @param turns - affected Turn numbers.
   * @param locations - current Chat Location index.
   * @param nodes - current Chat Node store.
   * @returns Turns whose process presentation changed.
   */
  update(turns, locations, nodes) {
    const changed = /* @__PURE__ */ new Set();
    for (const turn of turns) {
      if (this.set(turn, derivePresentation(turn, locations, nodes))) changed.add(turn);
    }
    return changed;
  }
  set(turn, next) {
    const current = this.presentations.get(turn);
    if (samePresentation(current, next)) return false;
    if (next === void 0) this.presentations.delete(turn);
    else this.presentations.set(turn, next);
    return true;
  }
};

// source/ui-chat/client/conversation-nodes/chat-snapshot-builder.ts
var EMPTY_KEYS = [];
var EMPTY_TURNS = [];
var EMPTY_ITEMS2 = [];
var EMPTY_LIST2 = [];
function sameReferences(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
function cachedSource(sources, key, create) {
  let source = sources.get(key);
  if (source === void 0) {
    source = create();
    sources.set(key, source);
  }
  return source;
}
var MutableChatSource = class {
  constructor(read, label) {
    this.read = read;
    this.label = label;
    this.published = read();
  }
  listeners = /* @__PURE__ */ new Set();
  published;
  getSnapshot = () => this.read();
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  publish() {
    const next = this.getSnapshot();
    if (this.published === next) return;
    this.published = next;
    (0, import_dsh_client_store5.notifySubscribers)(this.listeners, this.label);
  }
};
var TurnKindNodes = class {
  nodes = /* @__PURE__ */ new Map();
  current = EMPTY_LIST2;
  dirty = false;
  observable;
  source() {
    return this.observable ??= new MutableChatSource(() => this.read(), "[ui-chat] turn kind nodes");
  }
  set(node) {
    const previous = this.nodes.get(node.key);
    this.nodes.set(node.key, node);
    if (previous !== void 0 && previous.data === node.data && previous.anchorSeq === node.anchorSeq) return;
    this.dirty = true;
  }
  delete(key) {
    this.nodes.delete(key);
    this.dirty = true;
  }
  publish() {
    this.observable?.publish();
  }
  read() {
    if (this.dirty) {
      this.current = [...this.nodes.values()].sort((a, b) => a.anchorSeq - b.anchorSeq).map((node) => node.data);
      this.dirty = false;
    }
    return this.current;
  }
};
var MutableChatNodeStore = class {
  byKey = /* @__PURE__ */ new Map();
  turnProcesses = new ChatTurnProcessProjector();
  sources = /* @__PURE__ */ new Map();
  processSources = /* @__PURE__ */ new Map();
  bottomSources = /* @__PURE__ */ new Map();
  /** Bottom membership: the latest loaded exchange. */
  exchanges = new GroupTreeSegments("exchange");
  dirtyKeys = /* @__PURE__ */ new Set();
  dirtyBottomKeys = /* @__PURE__ */ new Set();
  dirtyProcessKeys = /* @__PURE__ */ new Set();
  turnKinds = /* @__PURE__ */ new Map();
  dirtyTurnKinds = /* @__PURE__ */ new Set();
  valuesCache = EMPTY_LIST2;
  valuesDirty = false;
  get(key) {
    return this.byKey.get(key);
  }
  source(key) {
    return cachedSource(this.sources, key, () => new MutableChatSource(
      () => this.get(key),
      `[ui-chat] node source ${key}`
    ));
  }
  bottomSource(key) {
    return cachedSource(this.bottomSources, key, () => new MutableChatSource(() => {
      const node = this.get(key);
      return node !== void 0 && isVisibleChatNode(node) && this.exchanges.inLatest(locationCoordinates(node.location).turn);
    }, `[ui-chat] node bottom source ${key}`));
  }
  /**
   * Settle the latest exchange for the loaded Turns and mark the Nodes of
   * Turns that entered or left it.
   * @param turnOrder - loaded Turns in ascending timeline order.
   * @param locations - current Chat Location index.
   */
  settleBottom(turnOrder, locations) {
    for (const turn of this.exchanges.settle(turnOrder)) {
      for (const key of locations.getTurn(turn)) this.dirtyBottomKeys.add(key);
    }
  }
  turnDataSource(turn, kind) {
    return this.turnKind(turn, kind).source();
  }
  turnKind(turn, kind) {
    const kinds = cachedSource(this.turnKinds, turn, () => /* @__PURE__ */ new Map());
    return cachedSource(kinds, kind, () => new TurnKindNodes());
  }
  updateTurnKind(previous, next) {
    const before = previous === void 0 ? void 0 : locationCoordinates(previous.location).turn;
    const after = next === void 0 ? void 0 : locationCoordinates(next.location).turn;
    if (previous !== void 0 && before !== void 0 && (before !== after || previous.kind !== next?.kind)) {
      const collection = this.turnKind(before, previous.kind);
      collection.delete(previous.key);
      this.dirtyTurnKinds.add(collection);
    }
    if (next !== void 0 && after !== void 0) {
      const collection = this.turnKind(after, next.kind);
      collection.set(next);
      this.dirtyTurnKinds.add(collection);
    }
  }
  processSource(key) {
    return cachedSource(this.processSources, key, () => new MutableChatSource(
      () => this.process(key),
      `[ui-chat] node process source ${key}`
    ));
  }
  process(key) {
    return this.turnProcesses.get(this.get(key));
  }
  values() {
    if (this.valuesDirty) {
      this.valuesCache = [...this.byKey.values()];
      this.valuesDirty = false;
    }
    return this.valuesCache;
  }
  replace(nodes) {
    const previous = new Map(this.byKey);
    this.byKey.clear();
    for (const node of nodes) {
      this.byKey.set(node.key, node);
      if (previous.get(node.key) !== node) {
        this.updateTurnKind(previous.get(node.key), node);
        this.exchanges.track(previous.get(node.key), node);
        this.dirtyKeys.add(node.key);
        this.dirtyProcessKeys.add(node.key);
      }
      previous.delete(node.key);
    }
    for (const key of previous.keys()) {
      this.updateTurnKind(previous.get(key), void 0);
      this.exchanges.track(previous.get(key), void 0);
      this.dirtyKeys.add(key);
      this.dirtyProcessKeys.add(key);
    }
    this.valuesCache = [...this.byKey.values()];
    this.valuesDirty = false;
  }
  upsert(nodes) {
    let changed = false;
    for (const node of nodes) {
      if (this.byKey.get(node.key) === node) continue;
      this.updateTurnKind(this.byKey.get(node.key), node);
      this.exchanges.track(this.byKey.get(node.key), node);
      this.byKey.set(node.key, node);
      this.dirtyKeys.add(node.key);
      this.dirtyProcessKeys.add(node.key);
      changed = true;
    }
    if (changed) this.valuesDirty = true;
  }
  touchProcesses(turns, locations) {
    for (const turn of turns) {
      for (const key of locations.getTurn(turn)) this.dirtyProcessKeys.add(key);
    }
  }
  replaceProcesses(order, locations) {
    this.touchProcesses(this.turnProcesses.replace(order, locations, this), locations);
  }
  updateProcesses(turns, locations) {
    this.touchProcesses(this.turnProcesses.update(turns, locations, this), locations);
  }
  publish() {
    const dirty = [...this.dirtyKeys];
    const dirtyBottom = /* @__PURE__ */ new Set([...this.dirtyBottomKeys, ...dirty]);
    const dirtyProcesses = [...this.dirtyProcessKeys];
    const dirtyTurnKinds = [...this.dirtyTurnKinds];
    this.dirtyKeys.clear();
    this.dirtyBottomKeys.clear();
    this.dirtyProcessKeys.clear();
    this.dirtyTurnKinds.clear();
    for (const key of dirty) this.sources.get(key)?.publish();
    for (const key of dirtyBottom) this.bottomSources.get(key)?.publish();
    for (const key of dirtyProcesses) this.processSources.get(key)?.publish();
    for (const collection of dirtyTurnKinds) collection.publish();
  }
};
var MutableChatLocationIndex = class {
  turns = /* @__PURE__ */ new Map();
  steps = /* @__PURE__ */ new Map();
  positions = /* @__PURE__ */ new Map();
  getTurn(turn) {
    return this.turns.get(turn) ?? EMPTY_KEYS;
  }
  getStep(turn, step) {
    return this.steps.get(stepKey(turn, step)) ?? EMPTY_KEYS;
  }
  getPosition(key) {
    return this.positions.get(key);
  }
  rebuild(order, store) {
    const turns = /* @__PURE__ */ new Map();
    const steps = /* @__PURE__ */ new Map();
    const positions = /* @__PURE__ */ new Map();
    const changedTurns = /* @__PURE__ */ new Set();
    for (const [index, key] of order.entries()) {
      const location = store.get(key)?.location;
      if (location === void 0) continue;
      const coordinates = locationCoordinates(location);
      const previous = this.positions.get(key);
      const position = {
        turn: coordinates.turn,
        previous: order[index - 1],
        next: order[index + 1]
      };
      const unchanged = previous !== void 0 && previous.turn === position.turn && previous.previous === position.previous && previous.next === position.next;
      positions.set(key, unchanged ? previous : position);
      if (!unchanged) {
        if (previous?.turn !== void 0) changedTurns.add(previous.turn);
        if (position.turn !== void 0) changedTurns.add(position.turn);
      }
      if (coordinates.turn === void 0) continue;
      const turnKeys = turns.get(coordinates.turn) ?? [];
      turnKeys.push(key);
      turns.set(coordinates.turn, turnKeys);
      if (coordinates.step === void 0) continue;
      const step = stepKey(coordinates.turn, coordinates.step);
      const stepKeys = steps.get(step) ?? [];
      stepKeys.push(key);
      steps.set(step, stepKeys);
    }
    for (const [key, position] of this.positions) {
      if (!positions.has(key) && position.turn !== void 0) changedTurns.add(position.turn);
    }
    this.positions = positions;
    this.turns = updateIndex(this.turns, turns);
    this.steps = updateIndex(this.steps, steps);
    return [...changedTurns];
  }
  /** Invalidate aggregate readers when member data changes without moving. */
  touch(nodes) {
    const turns = /* @__PURE__ */ new Set();
    const steps = /* @__PURE__ */ new Set();
    for (const node of nodes) {
      const coordinates = locationCoordinates(node.location);
      if (coordinates.turn === void 0 || !this.turns.get(coordinates.turn)?.includes(node.key)) continue;
      turns.add(coordinates.turn);
      if (coordinates.step !== void 0) steps.add(stepKey(coordinates.turn, coordinates.step));
    }
    for (const turn of turns) {
      const keys = this.turns.get(turn);
      if (keys === void 0) continue;
      this.turns.set(turn, [...keys]);
    }
    for (const step of steps) {
      const keys = this.steps.get(step);
      if (keys === void 0) continue;
      this.steps.set(step, [...keys]);
    }
  }
};
function updateIndex(previous, nextMutable) {
  const next = /* @__PURE__ */ new Map();
  const keys = /* @__PURE__ */ new Set([...previous.keys(), ...nextMutable.keys()]);
  for (const key of keys) {
    const before = previous.get(key) ?? EMPTY_KEYS;
    const candidate = nextMutable.get(key) ?? EMPTY_KEYS;
    const value = sameReferences(before, candidate) ? before : candidate;
    if (candidate.length > 0) next.set(key, value);
  }
  return next;
}
var MutableTurnNavigationIndex = class {
  current = EMPTY_ITEMS2;
  byTurn = /* @__PURE__ */ new Map();
  items() {
    return this.current;
  }
  /** Re-derive the whole Turn set; runs only when the loaded structure moves. */
  rebuild(timeline, locations, nodes) {
    const next = [];
    const byTurn = /* @__PURE__ */ new Map();
    for (const turn of timeline.turnOrder) {
      const derived = turnNavigationItem(turn, locations, nodes);
      if (derived === void 0) continue;
      const previous = this.byTurn.get(turn);
      const item = previous !== void 0 && sameTurnNavigationItem(previous, derived) ? previous : derived;
      next.push(item);
      byTurn.set(turn, item);
    }
    this.byTurn = byTurn;
    const unchanged = next.length === this.current.length && next.every((item, index) => item === this.current[index]);
    if (!unchanged) this.current = next;
  }
  /** Re-derive only the Turns a content-only upsert touched. */
  touch(turns, locations, nodes) {
    if (turns.size === 0) return;
    const next = this.current.map((item) => {
      if (!turns.has(item.turn)) return item;
      const derived = turnNavigationItem(item.turn, locations, nodes);
      if (derived === void 0 || sameTurnNavigationItem(item, derived)) return item;
      this.byTurn.set(item.turn, derived);
      return derived;
    });
    if (next.some((item, index) => item !== this.current[index])) this.current = next;
  }
};
function stepKey(turn, step) {
  return `${turn}:${step}`;
}
function locationTurnStatus(location) {
  return location.kind === "turn" || location.kind === "step" ? location.turn.status : void 0;
}
function processPresentationInputChanged(previous, next, structural) {
  if (structural || previous === void 0) return true;
  if (locationTurnStatus(previous.location) !== locationTurnStatus(next.location)) return true;
  if (previous.kind === "turn-process" && next.kind === "turn-process") {
    return previous.data !== next.data;
  }
  return previous.kind === "assistant-step" && next.kind === "assistant-step" && previous.data.step !== next.data.step;
}
function turnProcessPresentations(nodes) {
  const presentations = /* @__PURE__ */ new Map();
  for (const raw of nodes) {
    const node = raw;
    if (node.kind === "turn-process") {
      presentations.set(node.data.turn, { ...presentations.get(node.data.turn), control: node });
    }
  }
  for (const raw of nodes) {
    const node = raw;
    const location = node.location;
    if (location.kind !== "turn" && location.kind !== "step") continue;
    const current = presentations.get(location.turn.turn) ?? {};
    const controlAnchor = current.control?.data.controlAnchorSeq;
    if (isAtOrOutside(node, "input") && controlAnchor !== void 0 && (controlAnchor === location.turn.start?.seq || node.anchorSeq < controlAnchor)) {
      presentations.set(location.turn.turn, {
        ...current,
        openingInputAnchor: Math.max(current.openingInputAnchor ?? node.anchorSeq, node.anchorSeq)
      });
      continue;
    }
    if (isAtOrOutside(node, "turn")) continue;
    presentations.set(location.turn.turn, {
      ...current,
      earliestProcessAnchor: Math.min(current.earliestProcessAnchor ?? node.anchorSeq, node.anchorSeq)
    });
  }
  return presentations;
}
function presentationPosition(raw, presentations) {
  const node = raw;
  const location = node.location;
  if (location.kind !== "turn" && location.kind !== "step") {
    return { anchor: node.anchorSeq, rank: 0, originalAnchor: node.anchorSeq };
  }
  const presentation = presentations.get(location.turn.turn);
  if (presentation === void 0) {
    return { anchor: node.anchorSeq, rank: 0, originalAnchor: node.anchorSeq };
  }
  const openingInputAnchor = presentation.openingInputAnchor;
  if (openingInputAnchor !== void 0 && node.anchorSeq < openingInputAnchor && !isAtOrOutside(node, "turn")) {
    return { anchor: openingInputAnchor, rank: 2, originalAnchor: node.anchorSeq };
  }
  if (presentation.control !== void 0 && node.key === presentation.control.key) {
    return openingInputAnchor === void 0 ? {
      anchor: presentation.earliestProcessAnchor ?? node.anchorSeq,
      rank: -1,
      originalAnchor: node.anchorSeq
    } : { anchor: openingInputAnchor, rank: 1, originalAnchor: node.anchorSeq };
  }
  return { anchor: node.anchorSeq, rank: 0, originalAnchor: node.anchorSeq };
}
function orderedVisibleChatNodes(nodes) {
  const visible = nodes.filter((node) => isVisibleChatNode(node));
  const presentations = turnProcessPresentations(visible);
  return visible.sort((left, right) => {
    const leftPosition = presentationPosition(left, presentations);
    const rightPosition = presentationPosition(right, presentations);
    return leftPosition.anchor - rightPosition.anchor || leftPosition.rank - rightPosition.rank || leftPosition.originalAnchor - rightPosition.originalAnchor || left.key.localeCompare(right.key);
  });
}
function referenceMessageSeq(node) {
  const candidate = node;
  return candidate.kind === "user" || candidate.kind === "steering" ? candidate.data.seq : void 0;
}
function followingRecall(node) {
  const candidate = node;
  if (candidate.kind !== "context") return void 0;
  return {
    messageSeq: candidate.data.seq - 1,
    labels: sessionRecallLabels(candidate.data.source)
  };
}
function withReferenceLabels(node, labels) {
  const candidate = node;
  if (candidate.kind !== "user" && candidate.kind !== "steering") return node;
  const current = candidate.data.referenceLabels ?? EMPTY_KEYS;
  const hasLabels = Object.hasOwn(candidate.data, "referenceLabels");
  if (sameReferences(current, labels) && hasLabels === labels.length > 0) return node;
  const data = { ...candidate.data };
  if (labels.length === 0) delete data.referenceLabels;
  else data.referenceLabels = labels;
  return { ...candidate, data };
}
var ReferenceLabelProjector = class {
  messagesBySeq = /* @__PURE__ */ new Map();
  labelsByMessageSeq = /* @__PURE__ */ new Map();
  replace(nodes) {
    this.messagesBySeq.clear();
    this.labelsByMessageSeq.clear();
    for (const node of nodes) {
      const messageSeq = referenceMessageSeq(node);
      if (messageSeq !== void 0) this.messagesBySeq.set(messageSeq, node.key);
      const recall = followingRecall(node);
      if (recall !== void 0 && recall.labels.length > 0) {
        this.labelsByMessageSeq.set(recall.messageSeq, recall.labels);
      }
    }
    return nodes.map((node) => {
      const messageSeq = referenceMessageSeq(node);
      return messageSeq === void 0 ? node : withReferenceLabels(node, this.labelsByMessageSeq.get(messageSeq) ?? EMPTY_KEYS);
    });
  }
  apply(upserts, store) {
    const byKey = new Map(upserts.map((node) => [node.key, node]));
    const affected = /* @__PURE__ */ new Set();
    for (const node of upserts) {
      const messageSeq = referenceMessageSeq(node);
      if (messageSeq !== void 0) {
        this.messagesBySeq.set(messageSeq, node.key);
        affected.add(messageSeq);
      }
      const recall = followingRecall(node);
      if (recall === void 0) continue;
      const current = this.labelsByMessageSeq.get(recall.messageSeq);
      if (recall.labels.length === 0) this.labelsByMessageSeq.delete(recall.messageSeq);
      else {
        this.labelsByMessageSeq.set(
          recall.messageSeq,
          current !== void 0 && sameReferences(current, recall.labels) ? current : recall.labels
        );
      }
      affected.add(recall.messageSeq);
    }
    for (const messageSeq of affected) {
      const key = this.messagesBySeq.get(messageSeq);
      if (key === void 0) continue;
      const node = byKey.get(key) ?? store.get(key);
      if (node === void 0) continue;
      byKey.set(key, withReferenceLabels(node, this.labelsByMessageSeq.get(messageSeq) ?? EMPTY_KEYS));
    }
    return [...byKey.values()];
  }
};
function withSkillNames(node, names) {
  const candidate = node;
  if (candidate.kind !== "user" && candidate.kind !== "steering") return node;
  const current = candidate.data.skillNames ?? EMPTY_KEYS;
  const hasNames = Object.hasOwn(candidate.data, "skillNames");
  if (sameReferences(current, names) && hasNames === names.length > 0) return node;
  const data = { ...candidate.data };
  if (names.length === 0) delete data.skillNames;
  else data.skillNames = names;
  return { ...candidate, data };
}
function slashEntryOf(node) {
  const candidate = node;
  if (candidate.kind === "user" || candidate.kind === "steering") {
    return { key: node.key, seq: node.anchorSeq, kind: "message", name: null };
  }
  if (candidate.kind === "context") {
    const name = skillInvocationName(candidate.data.source);
    return name === null ? null : { key: node.key, seq: node.anchorSeq, kind: "skill", name };
  }
  return { key: node.key, seq: node.anchorSeq, kind: "boundary", name: null };
}
function sameSlashEntry(left, right) {
  return left.seq === right.seq && left.kind === right.kind && left.name === right.name;
}
var SkillNameProjector = class {
  entries = /* @__PURE__ */ new Map();
  /** Every indexed entry in `anchorSeq` order. */
  sorted = [];
  /**
   * Rebuild the index from a whole Node set and attach names to its messages.
   * @param nodes - every materialized Chat Node, in any order.
   * @returns the same Nodes, direct messages carrying their batch's names.
   */
  replace(nodes) {
    this.entries.clear();
    this.sorted = [];
    for (const node of nodes) {
      const entry = slashEntryOf(node);
      if (entry === null) continue;
      this.entries.set(entry.key, entry);
      this.sorted.push(entry);
    }
    this.sorted.sort((left, right) => left.seq - right.seq);
    const names = /* @__PURE__ */ new Map();
    for (let index = 0; index < this.sorted.length; index++) {
      if (this.sorted[index]?.kind === "boundary") continue;
      const end = this.runEnd(index);
      this.assignRun(index, end, names);
      index = end;
    }
    return nodes.map((node) => withSkillNames(node, names.get(node.key) ?? EMPTY_KEYS));
  }
  /**
   * Fold one incremental upsert set: re-read only the batches around the
   * Nodes whose classification changed.
   * @param upserts - the changed Nodes.
   * @param store - the resident Nodes, read by key for the messages of an affected batch.
   * @returns the upserts plus any resident message whose names changed.
   */
  apply(upserts, store) {
    const dirty = [];
    for (const node of upserts) {
      const next = slashEntryOf(node);
      const previous = this.entries.get(node.key);
      if (previous !== void 0) {
        if (next !== null && sameSlashEntry(previous, next)) {
          if (next.kind === "message") dirty.push(next.seq);
          continue;
        }
        this.remove(previous);
        dirty.push(previous.seq);
      }
      if (next === null) continue;
      this.insert(next);
      dirty.push(next.seq);
    }
    if (dirty.length === 0) return upserts;
    const names = /* @__PURE__ */ new Map();
    for (const seq of dirty) this.collectAround(seq, names);
    const byKey = new Map(upserts.map((node) => [node.key, node]));
    for (const [key, list] of names) {
      const node = byKey.get(key) ?? store.get(key);
      if (node === void 0) continue;
      const next = withSkillNames(node, list);
      if (next !== node || byKey.has(key)) byKey.set(key, next);
    }
    return [...byKey.values()];
  }
  insert(entry) {
    this.sorted.splice(this.lowerBound(entry.seq), 0, entry);
    this.entries.set(entry.key, entry);
  }
  remove(entry) {
    this.sorted.splice(this.sorted.indexOf(entry), 1);
    this.entries.delete(entry.key);
  }
  /** First index whose seq is at least `seq`. */
  lowerBound(seq) {
    let low = 0;
    let high = this.sorted.length;
    while (low < high) {
      const middle = low + high >>> 1;
      if ((this.sorted[middle]?.seq ?? Number.POSITIVE_INFINITY) < seq) low = middle + 1;
      else high = middle;
    }
    return low;
  }
  /** Last index of the boundary-free run containing `index`. */
  runEnd(index) {
    let end = index;
    while (end + 1 < this.sorted.length && this.sorted[end + 1]?.kind !== "boundary") end++;
    return end;
  }
  /** First index of the boundary-free run containing `index`. */
  runStart(index) {
    let start = index;
    while (start - 1 >= 0 && this.sorted[start - 1]?.kind !== "boundary") start--;
    return start;
  }
  /** Record the names every message of the run `[start, end]` carries. */
  assignRun(start, end, names) {
    const list = [];
    for (let index = start; index <= end; index++) {
      const entry = this.sorted[index];
      if (entry?.kind === "skill" && entry.name !== null && !list.includes(entry.name)) list.push(entry.name);
    }
    for (let index = start; index <= end; index++) {
      const entry = this.sorted[index];
      if (entry?.kind === "message") names.set(entry.key, list);
    }
  }
  /**
   * Re-read the run(s) around one changed seq: the run holding a message or
   * skill entry, or — for a boundary, or a seq that left the index — the runs
   * on both sides of that position.
   */
  collectAround(seq, names) {
    const at = this.lowerBound(seq);
    const here = this.sorted[at];
    if (here !== void 0 && here.seq === seq && here.kind !== "boundary") {
      this.assignRun(this.runStart(at), this.runEnd(at), names);
      return;
    }
    if (at - 1 >= 0 && this.sorted[at - 1]?.kind !== "boundary") {
      this.assignRun(this.runStart(at - 1), at - 1, names);
    }
    const right = here !== void 0 && here.seq === seq ? at + 1 : at;
    if (right < this.sorted.length && this.sorted[right]?.kind !== "boundary") {
      this.assignRun(right, this.runEnd(right), names);
    }
  }
};
var ChatSnapshotBuilder = class {
  store = new MutableChatNodeStore();
  locations = new MutableChatLocationIndex();
  navigation = new MutableTurnNavigationIndex();
  referenceLabels = new ReferenceLabelProjector();
  skillNames = new SkillNameProjector();
  order = EMPTY_KEYS;
  latestGroupInput;
  readGroupNode = (key) => this.store.get(key);
  readGroupTurn = (turn) => this.locations.getTurn(turn);
  readGroupPosition = (key) => this.locations.getPosition(key);
  /** Last published timeline: a Turn boundary can land without a new node. */
  timeline = null;
  empty;
  constructor() {
    this.empty = this.snapshot({ turnOrder: EMPTY_TURNS, turns: /* @__PURE__ */ new Map() });
    this.latestGroupInput = {
      kind: "replace",
      order: this.order,
      readNode: this.readGroupNode,
      readTurn: this.readGroupTurn,
      readPosition: this.readGroupPosition,
      timeline: this.empty.timeline
    };
  }
  replace(input) {
    const nodes = this.skillNames.replace(this.referenceLabels.replace(input.nodes));
    this.store.replace(nodes);
    this.order = orderedVisibleChatNodes(nodes).map((node) => node.key);
    this.locations.rebuild(this.order, this.store);
    this.store.replaceProcesses(this.order, this.locations);
    this.store.settleBottom(input.timeline.turnOrder, this.locations);
    this.navigation.rebuild(input.timeline, this.locations, this.store);
    this.timeline = input.timeline;
    this.latestGroupInput = {
      kind: "replace",
      order: this.order,
      readNode: this.readGroupNode,
      readTurn: this.readGroupTurn,
      readPosition: this.readGroupPosition,
      timeline: input.timeline
    };
    return this.snapshot(input.timeline);
  }
  apply(input) {
    const upserts = this.skillNames.apply(this.referenceLabels.apply(input.upserts, this.store), this.store);
    const processTurns = /* @__PURE__ */ new Set();
    let structural = false;
    const contentOnly = [];
    const changes = [];
    for (const node of upserts) {
      const previous = this.store.get(node.key);
      if (previous !== node) changes.push({ previous, current: node });
      const nodeStructural = previous === void 0 || previous.kind !== node.kind || previous.anchorSeq !== node.anchorSeq || previous.visibility !== node.visibility || previous.groupTree !== node.groupTree || locationIdentity(previous.location) !== locationIdentity(node.location);
      structural ||= nodeStructural;
      if (!nodeStructural) contentOnly.push(node);
      if (processPresentationInputChanged(previous, node, nodeStructural)) {
        const previousTurn = previous === void 0 ? void 0 : locationCoordinates(previous.location).turn;
        const nextTurn = locationCoordinates(node.location).turn;
        if (previousTurn !== void 0) processTurns.add(previousTurn);
        if (nextTurn !== void 0) processTurns.add(nextTurn);
      }
    }
    this.store.upsert(upserts);
    let changedTurnOrders = EMPTY_TURNS;
    if (structural) {
      const next = orderedVisibleChatNodes(this.store.values()).map((node) => node.key);
      this.order = sameReferences(this.order, next) ? this.order : next;
      changedTurnOrders = this.locations.rebuild(this.order, this.store);
    }
    this.locations.touch(contentOnly);
    this.store.updateProcesses(processTurns, this.locations);
    this.store.settleBottom(input.timeline.turnOrder, this.locations);
    if (structural || input.timeline !== this.timeline) {
      this.navigation.rebuild(input.timeline, this.locations, this.store);
    } else {
      this.navigation.touch(turnsOf(contentOnly), this.locations, this.store);
    }
    this.timeline = input.timeline;
    this.latestGroupInput = {
      kind: "apply",
      changes,
      order: this.order,
      readNode: this.readGroupNode,
      readTurn: this.readGroupTurn,
      readPosition: this.readGroupPosition,
      timeline: input.timeline,
      changedTurns: input.changedTurns ?? EMPTY_TURNS,
      changedTurnOrders
    };
    return this.snapshot(input.timeline);
  }
  groupInput() {
    return this.latestGroupInput;
  }
  publish() {
    this.store.publish();
  }
  snapshot(timeline) {
    return {
      order: this.order,
      nodes: this.store,
      locations: this.locations,
      navigation: this.navigation,
      timeline
    };
  }
};
function turnsOf(nodes) {
  const turns = /* @__PURE__ */ new Set();
  for (const node of nodes) {
    const turn = locationCoordinates(node.location).turn;
    if (turn !== void 0) turns.add(turn);
  }
  return turns;
}
function locationIdentity(location) {
  const coordinates = locationCoordinates(location);
  return `${location.kind}:${coordinates.turn ?? ""}:${coordinates.step ?? ""}`;
}
var chatViewDefinition = {
  target: "chat",
  create: () => new ChatSnapshotBuilder(),
  isActive: (snapshot2) => snapshot2.order.some((key) => snapshot2.nodes.get(key)?.kind !== "command")
};
function registerChatConversationView(ctx) {
  ctx.uiConversation.views.register(chatViewDefinition);
}

// source/ui-chat/client/conversation-nodes/command.ts
var COMPACT_KIND = "compact-checkpoint";
function commandFromRun(match) {
  if (match.event.type !== "command/run") throw new Error("command start requires command/run");
  const data = match.event.data;
  return {
    kind: "command",
    seq: match.event.seq,
    time: match.event.time,
    commandId: data.commandId,
    name: data.name,
    args: data.args ?? null,
    outcome: null
  };
}
function commandFromDone(match, previous) {
  if (match.event.type !== "command/done") throw new Error("command update requires command/done");
  const data = match.event.data;
  const sourceEventSeq = data.kind === "success" && data.sourceEventSeq !== void 0 && Number.isSafeInteger(data.sourceEventSeq) && data.sourceEventSeq >= 0 ? data.sourceEventSeq : void 0;
  return {
    kind: "command",
    seq: previous?.seq ?? match.event.seq,
    time: previous?.time ?? match.event.time,
    commandId: data.commandId,
    name: previous?.name ?? null,
    args: previous?.args ?? null,
    outcome: {
      kind: data.kind,
      ...data.text === void 0 ? {} : { text: data.text },
      ...sourceEventSeq === void 0 ? {} : { sourceEventSeq }
    }
  };
}
function compactSource(event) {
  if (event.type !== "user/message" || !isReplacementSurfaceEvent(event)) return void 0;
  const source = event.data.source;
  if (source.kind !== COMPACT_KIND || typeof source.compactionId !== "string") return void 0;
  return {
    compactionId: source.compactionId,
    ...source.sourceCommandId === void 0 ? {} : { sourceCommandId: source.sourceCommandId }
  };
}
function compactSummary(match, checkpoint) {
  let shadowedItemCount = null;
  let shadowedTokenCount = null;
  if (match?.event.type === "compaction/summary") {
    const data = match.event.data;
    shadowedItemCount = Array.isArray(data.shadowedSeqs) && data.shadowedSeqs.every((seq) => Number.isSafeInteger(seq) && seq >= 0) ? data.shadowedSeqs.length : null;
    shadowedTokenCount = Number.isSafeInteger(data.shadowedTokenCount) && data.shadowedTokenCount >= 0 ? data.shadowedTokenCount : null;
  }
  return {
    kind: "compaction",
    seq: checkpoint.event.seq,
    time: checkpoint.event.time,
    summaryEventSeq: match?.event.seq ?? null,
    shadowedItemCount,
    shadowedTokenCount
  };
}
function fallbackState3(context) {
  const done = context.matches.find((match) => match.event.type === "command/done");
  const checkpoint = context.matches.find((match) => compactSource(match.event) !== void 0);
  const summary = context.matches.find((match) => match.event.type === "compaction/summary");
  if (checkpoint === void 0) return done === void 0 ? void 0 : { command: commandFromDone(done) };
  const source = compactSource(checkpoint.event);
  if (source?.sourceCommandId === void 0) return done === void 0 ? void 0 : { command: commandFromDone(done) };
  const fallbackCommand = done === void 0 ? {
    kind: "command",
    seq: checkpoint.event.seq,
    time: checkpoint.event.time,
    commandId: source.sourceCommandId,
    name: "compact",
    args: null,
    outcome: null
  } : { ...commandFromDone(done), name: "compact" };
  return {
    command: fallbackCommand,
    checkpoint,
    ...summary === void 0 ? {} : { summary }
  };
}
function updateCompactionState(state, match) {
  if (match.event.type === "compaction/summary") return { ...state, summary: match };
  if (compactSource(match.event) !== void 0) return { ...state, checkpoint: match };
  return state;
}
var commandDefinition = {
  kind: "command",
  target: "chat",
  match: (event) => {
    if (event.type === "command/run") {
      return { id: String(event.data.commandId), role: "start" };
    }
    if (event.type === "command/done") {
      return { id: String(event.data.commandId), role: "update" };
    }
    const checkpoint = compactSource(event);
    if (checkpoint?.sourceCommandId !== void 0) {
      return { id: String(checkpoint.sourceCommandId), role: "update" };
    }
    if (event.type === "compaction/start" || event.type === "compaction/summary" || event.type === "compaction/end") {
      if (event.data.sourceCommandId !== void 0) {
        return { id: String(event.data.sourceCommandId), role: "update" };
      }
    }
    return null;
  },
  start: (_context, match) => ({ command: commandFromRun(match) }),
  update: (context, match) => {
    if (match.event.type === "command/done") {
      return { ...context.state, command: commandFromDone(match, context.state.command) };
    }
    return updateCompactionState(context.state, match);
  },
  buildViewNode: (context) => {
    const state = context.state ?? fallbackState3(context);
    if (state === void 0) return null;
    if (state.command.name !== "compact") {
      return chatNode(context, "command", state.command.seq, state.command);
    }
    const compaction = state.checkpoint === void 0 ? null : compactSummary(state.summary, state.checkpoint);
    const data = { command: state.command, compaction };
    return chatNode(context, "manual-compaction", compaction?.seq ?? state.command.seq, data);
  }
};
function registerCommandConversationNode(ctx) {
  ctx.uiConversation.events.register(commandDefinition);
}

// source/ui-chat/client/conversation-nodes/compaction.ts
function fallbackState4(context) {
  const ended = context.matches.find((match) => match.event.type === "compaction/end");
  const summary = context.matches.find((match) => match.event.type === "compaction/summary");
  const checkpoint = context.matches.find((match) => compactSource(match.event) !== void 0);
  return {
    ...ended === void 0 ? {} : { ended },
    ...summary === void 0 ? {} : { summary },
    ...checkpoint === void 0 ? {} : { checkpoint }
  };
}
var compactionDefinition = {
  kind: "compaction",
  target: "chat",
  match: (event) => {
    const checkpoint = compactSource(event);
    if (checkpoint !== void 0 && checkpoint.sourceCommandId === void 0) {
      return { id: checkpoint.compactionId, role: "update" };
    }
    if (event.type === "compaction/start" || event.type === "compaction/summary" || event.type === "compaction/end") {
      if (event.data.sourceCommandId !== void 0) return null;
      const compactionId = event.data.compactionId;
      if (typeof compactionId !== "string" || compactionId === "") return null;
      return { id: compactionId, role: event.type === "compaction/start" ? "start" : "update" };
    }
    return null;
  },
  start: () => ({}),
  update: (context, match) => match.event.type === "compaction/end" ? { ...context.state, ended: match } : updateCompactionState(context.state, match),
  buildViewNode: (context) => {
    const state = context.state ?? fallbackState4(context);
    if (state.checkpoint === void 0) {
      const anchor = context.start ?? state.ended;
      if (anchor === void 0) return null;
      const location = contextLocation(context);
      const closed = (location.kind === "turn" || location.kind === "step") && location.turn.status === "closed";
      const ended = state.ended?.event;
      const progress = ended?.type === "compaction/end" ? { kind: "compaction-progress", status: "ended", ...ended.data.error === void 0 ? {} : { error: ended.data.error } } : { kind: "compaction-progress", status: closed ? "interrupted" : "running" };
      return chatNode(context, "compaction", anchor.event.seq, progress);
    }
    const marker = compactSummary(state.summary, state.checkpoint);
    return chatNode(context, "compaction", marker.seq, marker);
  }
};
function registerCompactionConversationNode(ctx) {
  ctx.uiConversation.events.register(compactionDefinition);
}

// source/ui-chat/client/conversation-nodes/fallback.ts
var unknownFallbackDefinition = {
  kind: "unknown-surface",
  target: "chat",
  match: (event) => event.type !== "assistant/live-chunk" && isAppendSurfaceEvent(event) ? { id: String(event.seq), role: "start" } : null,
  start: (_context, match) => ({
    kind: "unknown",
    seq: match.event.seq,
    time: match.event.time,
    type: match.event.type,
    data: match.event.data
  }),
  update: (context) => context.state,
  buildViewNode: (context) => context.state === void 0 ? null : chatNode(context, "unknown", context.state.seq, context.state)
};
function registerUnknownConversationFallback(ctx) {
  ctx.uiConversation.events.registerFallback(unknownFallbackDefinition);
}

// source/ui-chat/client/conversation-nodes/inbox.ts
var EMPTY_PENDING = { kind: "snapshot", ids: [] };
var EMPTY_CURRENT_CLAIMED = /* @__PURE__ */ new Set();
function materializePending(state) {
  const splices = [];
  let current = state;
  while (current.kind === "splice") {
    splices.push(current);
    current = current.previous;
  }
  const pending = [...current.ids];
  for (const splice of splices.reverse()) {
    pending.splice(splice.start, splice.removedCount, ...splice.inserted);
  }
  return pending;
}
function withoutInserted(claimed, inserted) {
  let next;
  for (const { id } of inserted) {
    if (!claimed.has(id)) continue;
    next ??= new Set(claimed);
    next.delete(id);
  }
  return next ?? claimed;
}
function applySplice(previous, splice, seq) {
  const priorPending = previous?.state.pending ?? EMPTY_PENDING;
  const inserted = splice.inserted;
  const removedCount = splice.removedCount ?? 0;
  if (removedCount > 0 && splice.outcome !== "canceled") {
    const pending = materializePending(priorPending);
    const removed = pending.splice(splice.start, removedCount, ...inserted);
    return {
      pending: { kind: "snapshot", ids: pending },
      currentClaimed: new Set(removed.map((message) => message.id)),
      claimSeq: seq,
      firstClaimedHuman: removed.find((message) => message.source.kind === "user")?.id
    };
  }
  const currentClaimed = withoutInserted(
    previous?.state.currentClaimed ?? EMPTY_CURRENT_CLAIMED,
    inserted
  );
  return {
    pending: {
      kind: "splice",
      previous: priorPending,
      start: splice.start,
      removedCount,
      inserted
    },
    currentClaimed,
    claimSeq: previous?.state.claimSeq ?? -1,
    firstClaimedHuman: previous?.state.firstClaimedHuman
  };
}
function inboxDefinition(target) {
  const kind = `inbox-${target}`;
  return {
    kind,
    match: (event) => event.type === "agent/inbox/spliced" && event.data.target === target ? { id: String(event.seq), role: "start" } : null,
    start: (_context, match, reader) => {
      if (match.event.type !== "agent/inbox/spliced") throw new Error("inbox start requires agent/inbox/spliced");
      return applySplice(reader.previous(kind), match.event.data, match.event.seq);
    },
    update: (context) => context.state,
    publication: () => "none"
  };
}
var nextStepInboxDefinition = inboxDefinition("next-step");
var nextTurnInboxDefinition = inboxDefinition("next-turn");
function registerInboxConversationNodes(ctx) {
  ctx.uiConversation.events.register(nextStepInboxDefinition);
  ctx.uiConversation.events.register(nextTurnInboxDefinition);
}

// source/ui-chat/client/conversation-nodes/inherited-history.ts
var inheritedHistoryDefinition = {
  kind: "inherited-history",
  target: "chat",
  match: (event) => event.type === "session/end-seed" && event.data.inherited === true ? { id: "inherited-history", role: "start" } : null,
  start: () => null,
  update: () => null,
  buildViewNode: (context) => {
    const latest = context.matches.at(-1);
    if (latest === void 0) return null;
    return chatNode(context, "inherited-history", latest.event.seq, {}, {
      location: latest.location,
      groupTree: "turn"
    });
  }
};
function registerInheritedHistoryConversationNode(ctx) {
  ctx.uiConversation.events.register(inheritedHistoryDefinition);
}

// source/ui-chat/client/conversation-nodes/message.ts
function isCompactionCheckpoint(event) {
  if (event.type !== "user/message" || !isReplacementSurfaceEvent(event)) return false;
  const source = event.data.source;
  return source.kind === "compact-checkpoint";
}
function contextMessage(event, message) {
  return {
    kind: "context",
    seq: event.seq,
    time: event.time,
    content: message.content,
    source: message.source,
    producer: contextProducer(message.source),
    form: contextForm(message.source)
  };
}
function followsProcessEvidence(location, reader) {
  if (location.kind !== "turn" && location.kind !== "step") return false;
  return reader.previous("process-evidence")?.state.turn === location.turn.turn;
}
var messageDefinition = {
  kind: "input-message",
  target: "chat",
  match: (event) => {
    if (event.type === "user/message") {
      return isAppendSurfaceEvent(event) && !isCompactionCheckpoint(event) ? { id: String(event.data.id), role: "start" } : null;
    }
    return null;
  },
  start: (_context, match, reader) => {
    const event = match.event;
    if (event.type !== "user/message") throw new Error("input-message start requires user/message");
    if (event.data.source.kind !== "user") {
      const nextTurn = reader.previous("inbox-next-turn")?.state;
      const nextStep = reader.previous("inbox-next-step")?.state;
      const location = match.location;
      const turnStart = location.kind === "step" ? location.turn.start?.seq : void 0;
      const idleSteer = location.kind === "step" && location.step.step === 1 && turnStart !== void 0 && (nextStep?.claimSeq ?? -1) > turnStart && (nextTurn?.claimSeq ?? -1) < turnStart && nextStep !== void 0 && nextStep.firstClaimedHuman === void 0 && nextStep.currentClaimed.has(String(event.data.id));
      return {
        ...contextMessage(event, event.data),
        waking: nextTurn?.currentClaimed.has(String(event.data.id)) === true || idleSteer
      };
    }
    const id = String(event.data.id);
    const claim = reader.previous("inbox-next-step")?.state;
    return claim?.currentClaimed.has(id) === true ? {
      kind: "steering",
      messageId: event.data.id,
      seq: event.seq,
      time: event.time,
      content: event.data.content,
      source: event.data.source,
      ...claim.firstClaimedHuman === id && followsProcessEvidence(match.location, reader) ? { batchStart: true } : {}
    } : {
      kind: "user",
      messageId: event.data.id,
      seq: event.seq,
      time: event.time,
      content: event.data.content,
      source: event.data.source
    };
  },
  update: (context) => context.state,
  buildViewNode: (context) => {
    if (context.state === void 0) return null;
    const location = contextLocation(context);
    if (context.state.kind === "context" && context.start?.event.type === "user/message" && context.start.event.data.source.kind === "retry" && context.start.event.data.content.length === 0) {
      return chatNode(context, "turn-trigger", context.state.seq, context.state, { location, groupTree: "input" });
    }
    const waking = context.state.kind === "context" && context.start?.event.type === "user/message" && context.state.waking === true;
    const human = context.state.kind === "user" || context.state.kind === "steering";
    const opensExchange = human && location.kind === "step" && location.step.step === 1;
    const degraded = isResidentDegradedSource(context.state?.source);
    return chatNode(
      context,
      waking ? "turn-trigger" : context.state.kind,
      context.state.seq,
      context.state,
      { location, groupTree: degraded ? "turn" : opensExchange ? "exchange" : human || waking ? "input" : void 0 }
    );
  }
};
var developerMessageDefinition = {
  ...messageDefinition,
  kind: "developer-message",
  match: (event) => event.type === "developer/message" ? { id: String(event.data.message.id), role: "start" } : null,
  start: (_context, match) => {
    const event = match.event;
    if (event.type !== "developer/message") throw new Error("developer-message start requires developer/message");
    return contextMessage(event, event.data.message);
  }
};
function registerMessageConversationNode(ctx) {
  ctx.uiConversation.events.register(messageDefinition);
  ctx.uiConversation.events.register(developerMessageDefinition);
}

// source/ui-chat/client/conversation-nodes/request-prompt.ts
function requestPromptAnchor(match, previous, isInitial) {
  if (match.location.kind !== "step") return match.event.seq;
  if (previous === void 0 && !isInitial) return match.event.seq;
  if (previous?.turn === match.location.turn.turn && previous.step === match.location.step.step) return match.event.seq;
  return match.location.step.step === 1 ? match.location.turn.start?.seq ?? match.location.step.start?.seq ?? match.event.seq : match.location.step.start?.seq ?? match.event.seq;
}
function stableRequestPromptAnchor(context, match, previous, isInitial) {
  const current = context.current.get("chat");
  return current?.kind === "system-prompt" ? current.anchorSeq : requestPromptAnchor(match, previous, isInitial);
}
function systemMessageDefinition(inspect) {
  return {
    kind: "system-message",
    target: "chat",
    match: (event) => event.type === "system/message" || "surfaceOp" in event && event.surfaceOp !== "append" ? { id: String(event.seq), role: "start" } : null,
    start: (_context, match, reader) => {
      if (match.event.type === "assistant/live-chunk") throw new Error("system-message requires a durable event");
      return inspect(reader.previous("system-message")?.state, match.event);
    },
    update: (context) => context.state,
    buildViewNode: (context) => {
      const state = context.state?.introduced;
      const sectioned = state?.update === true && state.message !== void 0;
      if (state === void 0 || state.text === "" && !sectioned || context.start?.event.type !== "system/message" || context.start.event.surfaceOp !== "append") {
        const current = context.current.get("chat");
        if (current?.kind !== "system-prompt") return null;
        return chatNode(context, "system-prompt", current.anchorSeq, current.data, { visibility: "hidden" });
      }
      const anchor = state.update ? state.seq : requestPromptAnchor(context.start, void 0, true);
      return chatNode(context, "system-prompt", anchor, {
        text: state.text,
        ...state.update ? { update: true } : {},
        ...state.update && state.message !== void 0 ? { message: state.message } : {}
      });
    }
  };
}
function requestPromptDefinition(inspect) {
  return {
    kind: "request-prompt",
    target: "chat",
    match: (event) => event.type === "request/header" ? { id: String(event.seq), role: "start" } : null,
    start: (context, match, reader) => {
      if (match.event.type !== "request/header") {
        throw new Error("request-prompt start requires request/header");
      }
      const previous = reader.previous("request-prompt")?.state;
      const systemContext = reader.previous("system-message");
      const system = systemContext?.state.effective;
      const location = match.location.kind === "step" ? { turn: match.location.turn.turn, step: match.location.step.step } : {};
      const inspection = inspect(previous?.prompt, match.event, system);
      const change = inspection.change?.kind;
      const systemEvent = systemContext?.matches[0]?.event;
      const shownByUpdate = system !== void 0 && systemEvent?.type === "system/message" && systemEvent.surfaceOp === "append" && (system.update || previous === void 0) && system.turn === location.turn && system.step === location.step;
      return {
        anchorSeq: stableRequestPromptAnchor(
          context,
          match,
          previous,
          match.event.data.reason === "initial"
        ),
        showsPrompt: !shownByUpdate && (previous === void 0 || match.event.data.reason !== "change" || match.event.data.startsSeries === true || change === "system" || change === "system-and-tools"),
        ...location,
        ...inspection
      };
    },
    update: (context) => context.state,
    buildViewNode: (context) => {
      const state = context.state;
      if (state === void 0) return null;
      const current = context.current.get("chat");
      const visible = state.showsPrompt && state.prompt.system !== "";
      if (!visible && current?.kind !== "system-prompt") return null;
      return chatNode(
        context,
        "system-prompt",
        state.anchorSeq,
        { text: state.prompt.system },
        { visibility: visible ? "visible" : "hidden" }
      );
    }
  };
}
function registerRequestPromptConversationNode(ctx) {
  ctx.uiConversation.events.register(systemMessageDefinition(
    (previous, event) => ctx.uiConversation.inspectSystemPrompt(previous, event)
  ));
  ctx.uiConversation.events.register(requestPromptDefinition(
    (previous, event, system) => ctx.uiConversation.inspectRequestPrompt(previous, event, system)
  ));
}

// source/ui-chat/client/conversation-nodes/retry.ts
function scheduledNode(match) {
  if (match.event.type !== "llm/retry") return void 0;
  return {
    kind: "model-retry",
    seq: match.event.seq,
    time: match.event.time,
    retryState: "scheduled",
    ...match.event.data
  };
}
function isClosed(location) {
  return location.kind === "step" && location.step.status === "closed" || (location.kind === "step" || location.kind === "turn") && location.turn.status === "closed";
}
function finallyFailed(location, current) {
  if (current.retryState !== "started" || location.kind !== "step") return false;
  const turn = location.turn;
  return turn.end?.data.reason.kind === "error" && turn.steps.at(-1)?.step === current.step;
}
var retryDefinition = {
  kind: "model-retry",
  target: "chat",
  match: (event) => {
    if (event.type === "llm/retry") {
      const retryId = event.data.retryId;
      if (typeof retryId !== "string" || retryId === "") return null;
      return { id: retryId, role: event.data.retry === 1 ? "start" : "update" };
    }
    if (event.type === "llm/retry-started") {
      const retryId = event.data.retryId;
      return typeof retryId === "string" && retryId !== "" ? { id: retryId, role: "update" } : null;
    }
    return null;
  },
  start: (_context, match) => {
    const node = scheduledNode(match);
    if (node === void 0) throw new Error("model-retry start requires a valid llm/retry event");
    return { turn: node.turn, step: node.step, attempts: [node] };
  },
  update: (context, match) => {
    if (match.event.type === "llm/retry") {
      const node = scheduledNode(match);
      return node === void 0 ? context.state : { ...context.state, attempts: [...context.state.attempts, node] };
    }
    if (match.event.type !== "llm/retry-started") return context.state;
    const retry = match.event.data.retry;
    return {
      ...context.state,
      attempts: context.state.attempts.map((attempt) => attempt.retry === retry ? { ...attempt, retryState: "started" } : attempt)
    };
  },
  buildViewNode: (context) => {
    if (context.state === void 0 || context.state.attempts.length === 0) return null;
    const location = context.start?.location ?? context.matches[0]?.location ?? { kind: "unresolved" };
    const stateAttempts = context.state.attempts;
    const attempts = stateAttempts.map((attempt, index) => index === stateAttempts.length - 1 && attempt.retryState === "scheduled" && isClosed(location) ? { ...attempt, retryState: "cancelled" } : attempt);
    const current = attempts.at(-1);
    if (current === void 0) return null;
    const currentLocation = context.matches.findLast((match) => match.event.seq === current.seq)?.location ?? location;
    const data = {
      attempts,
      current,
      inFlight: current.retryState === "started" && !isClosed(currentLocation),
      failed: finallyFailed(currentLocation, current)
    };
    return chatNode(context, "model-retry", attempts[0]?.seq ?? current.seq, data, { groupTree: "process" });
  }
};
function registerRetryConversationNode(ctx) {
  ctx.uiConversation.events.register(retryDefinition);
}

// source/ui-chat/client/conversation-nodes/tool.ts
var MAX_DEPTH = 256;
function emptyDispatchTree() {
  return { children: /* @__PURE__ */ new Map(), parents: /* @__PURE__ */ new Map() };
}
var projectedBlocks = /* @__PURE__ */ new WeakMap();
function jsonArguments(value) {
  return JSON.stringify(value);
}
function rootCall(match, previous) {
  if (match.event.type !== "tool/call") throw new Error("tool-call start requires tool/call");
  return {
    phase: "start",
    callId: String(match.event.data.callId),
    name: match.event.data.name,
    argsRaw: match.event.data.arguments,
    args: previous === void 0 ? PartialArguments.fromText(match.event.data.arguments) : previous.args.settle(match.event.data.arguments),
    turn: match.event.data.turn,
    step: match.event.data.step,
    time: match.event.time,
    subCalls: []
  };
}
function applyDelta(state, match) {
  const event = match.event;
  if (event.type !== "assistant/live-chunk") return state;
  const chunk = event.data.chunk;
  const root = state.root;
  if (chunk.type === "block-end" && chunk.block.type === "tool-call") {
    if (root === void 0 || "kind" in root || root.phase !== "preparing") return state;
    return { ...state, root: { ...root, name: chunk.block.name, args: root.args.settle(chunk.block.arguments) } };
  }
  if (chunk.type !== "tool-call-delta") return state;
  if (root === void 0) {
    if (!chunk.name) return state;
    const args = new PartialArguments();
    args.append(chunk.argumentsDelta);
    return {
      ...state,
      root: {
        phase: "preparing",
        callId: String(chunk.id),
        name: chunk.name,
        turn: event.data.turn,
        step: event.data.step,
        time: event.time,
        subCalls: [],
        args
      }
    };
  }
  if ("kind" in root || root.phase !== "preparing" || root.args.isSealed) return state;
  root.args.append(chunk.argumentsDelta);
  return state;
}
function preparingBlock(root, current) {
  const changed = root.args.refresh();
  if (!changed && current !== void 0 && !("kind" in current) && current.phase === "preparing" && current.name === root.name && current.args === root.args) return current;
  return changed ? { ...root } : root;
}
function rootResult(match, previous) {
  if (match.event.type !== "tool/result") return void 0;
  const message = match.event.data.message;
  return {
    kind: "tool-result",
    seq: match.event.seq,
    time: match.event.time,
    callId: String(message.source.callId),
    name: previous?.name ?? "",
    args: previous?.args ?? PartialArguments.EMPTY,
    call: previous === void 0 ? null : { name: previous.name, argsRaw: previous.argsRaw },
    callTime: previous?.time ?? null,
    content: message.content,
    isError: message.isError === true,
    ...match.event.data.error === void 0 ? {} : { error: match.event.data.error },
    meta: match.event.data.meta,
    subCalls: []
  };
}
function childCall(match, data) {
  return {
    phase: "start",
    callId: data.subCallId,
    parentCallId: data.parentCallId,
    name: data.name,
    argsRaw: jsonArguments(data.arguments),
    args: PartialArguments.fromObject(data.arguments),
    turn: locationTurn(match),
    step: locationStep(match),
    time: match.event.time,
    subCalls: []
  };
}
function childResult(match, data, previous) {
  return {
    kind: "tool-result",
    seq: match.event.seq,
    time: match.event.time,
    callId: data.subCallId,
    parentCallId: data.parentCallId,
    name: data.name,
    args: previous !== void 0 && !("kind" in previous) ? previous.args : PartialArguments.fromObject(data.arguments),
    call: { name: data.name, argsRaw: jsonArguments(data.arguments) },
    callTime: previous?.time ?? null,
    content: data.content ?? [],
    meta: data.meta,
    isError: data.isError === true,
    ...data.error === void 0 ? {} : { error: data.error },
    subCalls: []
  };
}
function locationTurn(match) {
  return match.location.kind === "step" || match.location.kind === "turn" ? match.location.turn.turn : 0;
}
function locationStep(match) {
  return match.location.kind === "step" ? match.location.step.step : 0;
}
function acceptsEdge(state, parent, child) {
  if (parent === child || state.calls.parents.has(child)) return false;
  let cursor = parent;
  let parentDepth = 0;
  const ancestors = /* @__PURE__ */ new Set();
  while (cursor !== void 0) {
    if (cursor === child || ancestors.has(cursor)) return false;
    ancestors.add(cursor);
    parentDepth++;
    cursor = state.calls.parents.get(cursor);
  }
  const pending = [{ callId: child, depth: 1 }];
  const descendants = /* @__PURE__ */ new Set();
  let subtreeDepth = 0;
  for (const candidate of pending) {
    if (descendants.has(candidate.callId)) return false;
    descendants.add(candidate.callId);
    subtreeDepth = Math.max(subtreeDepth, candidate.depth);
    for (const nested of state.calls.children.get(candidate.callId)?.values() ?? []) {
      pending.push({ callId: nested.callId, depth: candidate.depth + 1 });
    }
  }
  return parentDepth + subtreeDepth <= MAX_DEPTH;
}
function updateDispatch(state, match) {
  const event = match.event;
  if (event.type !== "tool/ptc-dispatch-start" && event.type !== "tool/ptc-dispatch") return state;
  const data = event.data;
  const parentCallId = String(data.parentCallId);
  const subCallId = String(data.subCallId);
  const previous = state.calls.children.get(parentCallId)?.get(subCallId);
  if (event.type === "tool/ptc-dispatch-start") {
    if (previous !== void 0 || !acceptsEdge(state, parentCallId, subCallId)) return state;
    attachChild(state.calls, parentCallId, childCall(match, data));
    return state;
  }
  if (previous === void 0 && !acceptsEdge(state, parentCallId, subCallId)) return state;
  attachChild(state.calls, parentCallId, childResult(match, data, previous));
  return state;
}
function attachChild(calls, parentCallId, child) {
  let siblings = calls.children.get(parentCallId);
  if (siblings === void 0) {
    siblings = /* @__PURE__ */ new Map();
    calls.children.set(parentCallId, siblings);
  }
  siblings.set(child.callId, child);
  calls.parents.set(child.callId, parentCallId);
}
function projectBlock(block, state, interruptedAt, visited = /* @__PURE__ */ new Set(), depth = 1) {
  if (!("kind" in block) && block.phase === "preparing") return block;
  if (visited.has(block.callId) || depth > MAX_DEPTH) return { ...block, subCalls: [] };
  const nextVisited = new Set(visited);
  nextVisited.add(block.callId);
  const attached = state.calls.children.get(block.callId);
  const children = (attached === void 0 ? block.subCalls : [...attached.values()]).map((child) => projectBlock(child, state, interruptedAt, nextVisited, depth + 1));
  const interruptionSeq = "kind" in block ? void 0 : interruptedAt?.seq;
  const interruptionTime = "kind" in block ? void 0 : interruptedAt?.time;
  const cached = projectedBlocks.get(block);
  if (cached !== void 0 && cached.interruptionSeq === interruptionSeq && cached.interruptionTime === interruptionTime && sameReferences2(cached.children, children)) {
    return cached.value;
  }
  const projected = "kind" in block || interruptedAt === void 0 ? sameReferences2(block.subCalls, children) ? block : { ...block, subCalls: children } : {
    kind: "tool-result",
    seq: interruptedAt.seq + CHAT_SYNTHETIC_SEQ_OFFSETS.interruptedFollowup,
    time: interruptedAt.time,
    callId: block.callId,
    ...block.parentCallId === void 0 ? {} : { parentCallId: block.parentCallId },
    name: block.name,
    args: block.args,
    call: { name: block.name, argsRaw: block.argsRaw },
    callTime: block.time,
    content: [],
    isError: true,
    error: { name: "Interrupted", code: "interrupted" },
    subCalls: children
  };
  projectedBlocks.set(block, { children, interruptionSeq, interruptionTime, value: projected });
  return projected;
}
function sameReferences2(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
function interruption(context) {
  const location = context.start?.location;
  if (location?.kind === "step" && location.step.status === "closed") return location.step.end;
  if ((location?.kind === "step" || location?.kind === "turn") && location.turn.status === "closed") {
    return location.turn.end;
  }
  return void 0;
}
function fallbackState5(context) {
  const match = context.matches.find((candidate) => candidate.event.type === "tool/result");
  const root = match === void 0 ? void 0 : rootResult(match);
  if (root === void 0) return void 0;
  let state = { root, calls: emptyDispatchTree() };
  for (const candidate of context.matches) state = updateDispatch(state, candidate);
  return state;
}
var toolDefinition = {
  kind: "tool-call",
  target: "chat",
  match: (event) => {
    if (event.type === "assistant/live-chunk") {
      const chunk = event.data.chunk;
      if (chunk.type === "block-end" && chunk.block.type === "tool-call") {
        return { id: String(chunk.block.id), role: "start" };
      }
      return chunk.type === "tool-call-delta" ? { id: String(chunk.id), role: "start" } : null;
    }
    if (event.type === "tool/call") return { id: String(event.data.callId), role: "start" };
    if (event.type === "tool/result" && isAppendSurfaceEvent(event)) {
      return { id: String(event.data.message.source.callId), role: "update" };
    }
    if (event.type === "tool/ptc-dispatch-start" || event.type === "tool/ptc-dispatch") {
      const rootCallId = event.data.rootCallId;
      return typeof rootCallId === "string" && rootCallId !== "" ? { id: rootCallId, role: "update" } : null;
    }
    return null;
  },
  start: (_context, match) => {
    const state = { root: void 0, calls: emptyDispatchTree() };
    return match.event.type === "tool/call" ? { ...state, root: rootCall(match) } : applyDelta(state, match);
  },
  update: (context, match) => {
    if (match.event.type === "assistant/live-chunk") return applyDelta(context.state, match);
    if (match.event.type === "tool/call") return { ...context.state, root: rootCall(match, context.state.root) };
    if (match.event.type === "tool/result") {
      const root = context.state.root;
      const running = root !== void 0 && !("kind" in root) && root.phase === "start" ? root : void 0;
      const result = rootResult(match, running);
      return result === void 0 ? context.state : { ...context.state, root: result };
    }
    return updateDispatch(context.state, match);
  },
  publication: (match) => match.event.type === "assistant/live-chunk" ? "animation-frame" : "immediate",
  buildViewNode: (context) => {
    const current = context.current.get("chat");
    const state = context.state ?? fallbackState5(context);
    if (state?.root === void 0) {
      return current == null ? null : current.visibility === "hidden" ? current : { ...current, visibility: "hidden" };
    }
    const interruptedAt = interruption(context);
    const root = !("kind" in state.root) && state.root.phase === "preparing" ? preparingBlock(state.root, current?.data.root) : state.root;
    const projected = projectBlock(root, state, interruptedAt);
    const anchor = context.start?.event.seq ?? ("kind" in state.root ? state.root.seq : context.matches[0]?.event.seq ?? 0);
    const preparing = !("kind" in projected) && projected.phase === "preparing";
    const visibility = preparing && interruptedAt !== void 0 ? "hidden" : "visible";
    const location = contextLocation(context);
    const data = current?.data.root === projected ? current.data : { root: projected };
    if (current?.data === data && current.anchorSeq === anchor && current.visibility === visibility && current.location === location) return current;
    return chatNode(context, "tool-call", anchor, data, { visibility, location });
  }
};
function registerToolConversationNode(ctx) {
  const match = toolDefinition.match.bind(toolDefinition);
  ctx.uiConversation.events.register({
    ...toolDefinition,
    match: {
      "assistant/live-chunk": match,
      "tool/call": match,
      "tool/result": match,
      "tool/ptc-dispatch-start": match,
      "tool/ptc-dispatch": match
    }
  });
}

// source/ui-chat/client/conversation-nodes/turn-error.ts
function lastStep(context) {
  const location = context.start?.location ?? context.matches[0]?.location;
  if (location?.kind !== "turn" && location?.kind !== "step") return 0;
  return location.turn.steps.at(-1)?.step ?? 0;
}
function endFailure(reason) {
  switch (reason.kind) {
    case "error":
      return reason.error;
    case "aborted":
      return reason.reason.kind === "hook" && reason.reason.reason === "deepseek-account/signed-out" ? { message: "Stopped because you signed out of DeepSeek.", code: "ACCOUNT_SIGNED_OUT" } : void 0;
    case "interrupted":
      return { message: "The DSH process exited before this turn finished.", code: "INTERRUPTED" };
    default:
      return void 0;
  }
}
function failureFrom(match) {
  if (match.event.type !== "turn/end") return void 0;
  const failure = endFailure(match.event.data.reason);
  if (failure === void 0) return void 0;
  const display = displayFailure(failure);
  return {
    seq: match.event.seq,
    time: match.event.time,
    message: display.message,
    ...display.code === void 0 ? {} : { code: display.code }
  };
}
function fallbackState6(context) {
  const end = context.matches.find((match) => failureFrom(match) !== void 0);
  if (end?.event.type !== "turn/end") return void 0;
  const failure = failureFrom(end);
  if (failure === void 0) return void 0;
  return { turn: end.event.data.turn, failure };
}
var turnErrorDefinition = {
  kind: "turn-error",
  target: "chat",
  match: (event) => {
    if (event.type === "turn/start") return { id: String(event.data.turn), role: "start" };
    if (event.type === "turn/end" && endFailure(event.data.reason) !== void 0) {
      return { id: String(event.data.turn), role: "update" };
    }
    return null;
  },
  start: (_context, match) => {
    if (match.event.type !== "turn/start") throw new Error("turn-error start requires turn/start");
    return { turn: match.event.data.turn };
  },
  update: (context, match) => {
    const failure = failureFrom(match);
    return failure === void 0 ? context.state : { ...context.state, failure };
  },
  buildViewNode: (context) => {
    const state = context.state ?? fallbackState6(context);
    if (state?.failure === void 0) return null;
    const failure = state.failure;
    const node = {
      kind: "turn-error",
      seq: failure.seq,
      time: failure.time,
      turn: state.turn,
      step: lastStep(context),
      message: failure.message,
      ...failure.code === void 0 ? {} : { code: failure.code }
    };
    return chatNode(context, "turn-error", node.seq, node, { groupTree: "turn" });
  }
};
function registerTurnErrorConversationNode(ctx) {
  ctx.uiConversation.events.register(turnErrorDefinition);
}

// source/ui-chat/client/conversation-nodes/turn-max-tokens.ts
function lastStep2(context) {
  const location = context.start?.location ?? context.matches[0]?.location;
  if (location?.kind !== "turn" && location?.kind !== "step") return 0;
  return location.turn.steps.at(-1)?.step ?? 0;
}
function noticeAnchor(context, seq) {
  const location = context.start?.location ?? context.matches[0]?.location;
  if (location?.kind !== "turn" && location?.kind !== "step") return seq;
  const closing = location.turn.data.get("turn-tail")?.closing;
  return closing === null || closing === void 0 ? seq : closing.finalNode.seq + CHAT_SYNTHETIC_SEQ_OFFSETS.maxTokensNotice;
}
function stateFrom(match) {
  if (match.event.type !== "turn/end" || match.event.data.reason.kind !== "max-tokens") return void 0;
  return { turn: match.event.data.turn, seq: match.event.seq, time: match.event.time };
}
var turnMaxTokensDefinition = {
  kind: "turn-max-tokens",
  target: "chat",
  match: (event) => {
    if (event.type === "turn/end" && event.data.reason.kind === "max-tokens") {
      return { id: String(event.data.turn), role: "start" };
    }
    return null;
  },
  start: (_context, match) => {
    const state = stateFrom(match);
    if (state === void 0) throw new Error("turn-max-tokens start requires a max-tokens turn/end");
    return state;
  },
  update: (context) => context.state,
  buildViewNode: (context) => {
    const state = context.state;
    if (state === void 0) return null;
    const node = {
      kind: "turn-max-tokens",
      seq: state.seq,
      time: state.time,
      turn: state.turn,
      step: lastStep2(context)
    };
    return chatNode(context, "turn-max-tokens", noticeAnchor(context, state.seq), node, { groupTree: "turn" });
  }
};
function registerTurnMaxTokensConversationNode(ctx) {
  ctx.uiConversation.events.register(turnMaxTokensDefinition);
}

// source/ui-chat/client/conversation-nodes/turn-process.ts
function eventTurn2(event) {
  const data = event.data;
  return typeof data.turn === "number" ? data.turn : void 0;
}
function visibleChunk(chunk) {
  if (chunk.type === "text-delta" || chunk.type === "reasoning-delta") return chunk.text.trim() !== "";
  if (chunk.type === "block-start") {
    return chunk.blockType !== "text" && chunk.blockType !== "reasoning" && chunk.blockType !== "tool-call";
  }
  if (chunk.type !== "block-end") return false;
  const block = chunk.block;
  if (block.type === "tool-call") return false;
  if (block.type === "text" || block.type === "reasoning") return block.text.trim() !== "";
  return true;
}
function visibleAssistantEvent(event) {
  if (event.type === "assistant/live-chunk") return visibleChunk(event.data.chunk);
  if (event.type === "assistant/attempt") return false;
  return event.type === "assistant/message" && event.surfaceOp === "append" && toAssistantBlocks(event.data.message.content).some((block) => {
    if (block.kind === "tool-call") return false;
    if (block.kind === "text" || block.kind === "reasoning") return block.text.trim() !== "";
    return true;
  });
}
function processEvidence(event) {
  if (visibleAssistantEvent(event)) {
    if (event.type !== "assistant/live-chunk" && event.type !== "assistant/message" && event.type !== "assistant/attempt") return void 0;
    return { kind: "assistant", seq: event.seq, step: event.data.step };
  }
  if (event.type === "tool/call" || event.type === "tool/result" && event.surfaceOp === "append" || event.type === "llm/retry") return { kind: "other", seq: event.seq };
  return void 0;
}
function durableEvidenceStep(event) {
  if (processEvidence(event) === void 0) return void 0;
  switch (event.type) {
    case "assistant/message":
    case "tool/call":
    case "tool/result":
    case "llm/retry":
      return { turn: event.data.turn, step: event.data.step };
    default:
      return void 0;
  }
}
var processEvidenceDefinition = {
  kind: "process-evidence",
  match: (event) => {
    const coordinates = durableEvidenceStep(event);
    return coordinates === void 0 ? null : { id: `${coordinates.turn}:${coordinates.step}`, role: "start" };
  },
  start: (_context, match) => {
    const coordinates = durableEvidenceStep(match.event);
    if (coordinates === void 0) throw new Error("process-evidence start requires durable process evidence");
    return { turn: coordinates.turn };
  },
  update: (context) => context.state,
  publication: () => "none"
};
function turnLocation(context) {
  const location = context.start?.location ?? context.matches.at(-1)?.location;
  return location?.kind === "turn" || location?.kind === "step" ? location.turn : void 0;
}
function fallbackState7(context) {
  const turn = context.matches.map((match) => eventTurn2(match.event)).find((candidate) => candidate !== void 0);
  if (turn === void 0) return void 0;
  let state = {
    turn,
    assistantStartByStep: /* @__PURE__ */ new Map(),
    messageCountByStep: /* @__PURE__ */ new Map(),
    messageCount: 0,
    toolCallCount: 0,
    subagentCount: 0
  };
  for (const match of context.matches) state = updateProcessState(state, match.event);
  return state;
}
function isFinalAssistant(data) {
  return data?.finalNode !== void 0;
}
function latestAnswer(turn) {
  const latestStep = turn.steps.at(-1);
  const data = latestStep?.data.get("assistant-step");
  if (!isFinalAssistant(data) || !hasAssistantReplyContent(data.blocks)) return null;
  return data.blocks.some((block) => block.kind === "tool-call") ? null : data;
}
function processSpec(state, turn) {
  const controlAnchorSeq = state.controlAnchorSeq ?? turn.start?.seq;
  if (controlAnchorSeq === void 0) return null;
  const answer = latestAnswer(turn);
  const counts = {
    messageCount: answer === null ? state.messageCount : [...state.messageCountByStep].filter(([step]) => step < answer.step).reduce((total, [, count]) => total + count, 0),
    toolCallCount: state.toolCallCount,
    subagentCount: state.subagentCount
  };
  if (answer === null) {
    return {
      turn: turn.turn,
      controlAnchorSeq,
      processStartSeq: controlAnchorSeq,
      answerAnchorSeq: null,
      answerStep: null,
      inlineReasoning: false,
      ...counts
    };
  }
  const inlineReasoning = answer.blocks.some((block) => block.kind === "reasoning" && block.text.trim() !== "");
  const earlierAssistantSeq = Math.min(
    ...[...state.assistantStartByStep].filter(([step]) => step < answer.step).map(([, seq]) => seq)
  );
  const externalProcessSeq = Math.min(
    state.otherStartSeq ?? Number.POSITIVE_INFINITY,
    earlierAssistantSeq
  );
  return {
    turn: turn.turn,
    controlAnchorSeq,
    processStartSeq: turn.start?.seq ?? (Number.isFinite(externalProcessSeq) ? externalProcessSeq : answer.finalNode.seq),
    answerAnchorSeq: answer.finalNode.seq,
    answerStep: answer.step,
    inlineReasoning,
    ...counts
  };
}
function updateProcessState(state, event) {
  let current = state;
  if (event.type === "assistant/message" && event.surfaceOp === "append" && hasAssistantReplyContent(toAssistantBlocks(event.data.message.content))) {
    const messageCountByStep = new Map(current.messageCountByStep);
    messageCountByStep.set(event.data.step, (messageCountByStep.get(event.data.step) ?? 0) + 1);
    current = { ...current, messageCountByStep, messageCount: current.messageCount + 1 };
  }
  if (event.type === "tool/call") {
    const subagent = isSubagentDelegationTool(event.data.name);
    current = {
      ...current,
      toolCallCount: current.toolCallCount + (subagent ? 0 : 1),
      subagentCount: current.subagentCount + (subagent ? 1 : 0)
    };
  }
  const evidence = processEvidence(event);
  if (evidence === void 0) return current;
  if (evidence.kind === "other") {
    return current.otherStartSeq === void 0 ? {
      ...current,
      otherStartSeq: evidence.seq,
      controlAnchorSeq: Math.min(current.controlAnchorSeq ?? Number.POSITIVE_INFINITY, evidence.seq)
    } : current;
  }
  if (current.assistantStartByStep.has(evidence.step)) return current;
  const assistantStartByStep = new Map(current.assistantStartByStep);
  assistantStartByStep.set(evidence.step, evidence.seq);
  return {
    ...current,
    assistantStartByStep,
    controlAnchorSeq: Math.min(current.controlAnchorSeq ?? Number.POSITIVE_INFINITY, evidence.seq)
  };
}
var turnProcessDefinition = {
  kind: "turn-process",
  target: "chat",
  match: (event) => {
    if (event.type === "turn/start") return { id: String(event.data.turn), role: "start" };
    const turn = eventTurn2(event);
    if (turn === void 0) return null;
    if (event.type === "assistant/live-chunk" || event.type === "assistant/message" || event.type === "tool/call" || event.type === "tool/result" || event.type === "llm/retry" || event.type === "step/start" || event.type === "step/end" || event.type === "turn/end") {
      return { id: String(turn), role: "update" };
    }
    return null;
  },
  start: (_context, match) => {
    if (match.event.type !== "turn/start") throw new Error("turn-process start requires turn/start");
    return {
      turn: match.event.data.turn,
      assistantStartByStep: /* @__PURE__ */ new Map(),
      messageCountByStep: /* @__PURE__ */ new Map(),
      messageCount: 0,
      toolCallCount: 0,
      subagentCount: 0
    };
  },
  update: (context, match) => updateProcessState(context.state, match.event),
  publication: (match) => {
    if (match.event.type === "assistant/live-chunk") {
      const type = match.event.data.chunk.type;
      return type === "usage" || type === "finish" ? "none" : "animation-frame";
    }
    return "immediate";
  },
  buildLocationData: (context, scope, previous) => {
    if (scope !== "turn") return null;
    const state = context.state ?? fallbackState7(context);
    if (state === void 0) return null;
    const turn = turnLocation(context);
    if (turn === void 0) return null;
    const current = context.current.get("chat");
    const latestStep = turn.steps.at(-1);
    if (previous?.kind === "turn" && previous.key === "turn-process" && current?.kind === "turn-process" && current.data.answerAnchorSeq === null && current.data.controlAnchorSeq === state.controlAnchorSeq && current.data.messageCount === state.messageCount && current.data.toolCallCount === state.toolCallCount && current.data.subagentCount === state.subagentCount && turn.status !== "closed" && latestStep?.status !== "closed") return previous;
    const spec = processSpec(state, turn);
    if (spec === null) return null;
    if (previous?.kind === "turn" && previous.turn === spec.turn && previous.key === "turn-process" && sameTurnProcessSpec(previous.value, spec)) return previous;
    return {
      kind: "turn",
      turn: turn.turn,
      key: "turn-process",
      value: spec
    };
  },
  buildViewNode: (context) => {
    const turn = turnLocation(context);
    const data = turn?.data.get("turn-process");
    if (turn === void 0 || data === void 0) return null;
    const current = context.current.get("chat");
    const state = context.state;
    if (current?.kind === "turn-process" && state !== void 0 && current.data.answerAnchorSeq === null && current.data.controlAnchorSeq === state.controlAnchorSeq && current.data.messageCount === state.messageCount && current.data.toolCallCount === state.toolCallCount && current.data.subagentCount === state.subagentCount && turn.status !== "closed" && turn.steps.at(-1)?.status !== "closed" && current.location === (context.start?.location ?? context.matches[0]?.location)) return current;
    return chatNode(
      context,
      "turn-process",
      data.controlAnchorSeq + CHAT_SYNTHETIC_SEQ_OFFSETS.processControl,
      data,
      { groupTree: "turn" }
    );
  }
};
function registerTurnProcess(ctx) {
  const match = turnProcessDefinition.match.bind(turnProcessDefinition);
  ctx.uiConversation.events.register({
    ...turnProcessDefinition,
    match: {
      "turn/start": match,
      "assistant/live-chunk": match,
      "assistant/message": match,
      "tool/call": match,
      "tool/result": match,
      "llm/retry": match,
      "step/start": match,
      "step/end": match,
      "turn/end": match
    }
  });
  const evidence = processEvidenceDefinition.match.bind(processEvidenceDefinition);
  ctx.uiConversation.events.register({
    ...processEvidenceDefinition,
    match: {
      "assistant/message": evidence,
      "tool/call": evidence,
      "tool/result": evidence,
      "llm/retry": evidence
    }
  });
}

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-llm/lib/types/error.js
var LLM_FAILURE_CODES = {
  ABORTED: {},
  ACCOUNT_QUOTA: {},
  ACCOUNT_SIGN_IN_REQUIRED: {},
  ACCOUNT_TOKEN_INVALID: {},
  AUTH: {},
  CLIENT_UPGRADE_REQUIRED: {},
  CONTENT_REFUSED: {},
  CONTEXT_WINDOW_EXCEEDED: {},
  DISCOVERY_FAILED: {},
  DISCOVERY_UNSUPPORTED: {},
  DUPLICATE_ADAPTER: {},
  DUPLICATE_DIRECTORY: {},
  DUPLICATE_DISCOVERY: {},
  EMPTY_RESPONSE: { retryChoice: true },
  FILES_API: {},
  IMAGE_OFFLOAD_REQUIRED: {},
  INVALID_ADAPTER: {},
  INVALID_CATALOG: {},
  INVALID_CONFIG: {},
  INVALID_CREDENTIAL: {},
  INVALID_DIRECTORY: {},
  INVALID_DISCOVERY: {},
  INVALID_MODEL_CONTEXT: {},
  INVALID_MODEL_INFO: {},
  INVALID_MODEL_MAX_TOKENS: {},
  INVALID_MODEL_REASONING: {},
  INVALID_PREPARED_CALL: {},
  INVALID_REPLAY_STATE: {},
  INVALID_REQUEST: {},
  INVALID_RESPONSE: {},
  // Completed tool-call arguments are invalid JSON or not an object. The attempt fails before
  // any tool runs; a new request samples fresh output. Protocol violations stay MALFORMED_RESPONSE.
  INVALID_TOOL_ARGUMENTS: { retryChoice: true },
  MALFORMED_RESPONSE: { retryChoice: true },
  MISSING_CREDENTIAL: {},
  MODEL_SWITCH_COMPACTION_FAILED: {},
  MODEL_UNSUPPORTED: {},
  NO_ADAPTER: {},
  NO_CREDENTIAL_STORE: {},
  NO_DISCOVERY: {},
  PI_AI_ERROR: {},
  QUOTA: { retryChoice: true },
  RATE_LIMIT: { retryChoice: true },
  REGISTRATION_DISPOSED: {},
  REQUEST_EXTENSION: {},
  REQUEST_HEADERS: {},
  SERVER: { retryChoice: true },
  STREAM_CLOSED: { retryChoice: true },
  TIMEOUT: { retryChoice: true },
  TRANSPORT: { retryChoice: true },
  UNKNOWN: {},
  UNKNOWN_MODEL: {},
  UNSTORABLE_PROVIDER_ID: {},
  UNSUPPORTED_CONTENT: {},
  UNSUPPORTED_OPTION: {},
  UNSUPPORTED_REASONING_EFFORT: {}
};
var RETRY_CODE_CHOICES = Object.freeze(Object.keys(LLM_FAILURE_CODES).filter((code) => "retryChoice" in LLM_FAILURE_CODES[code]));
var STRUCTURED_CONTEXT_OVERFLOW = new RegExp(String.raw`(?:^|[^a-z0-9])context[\s_-](?:length|window)[\s_-]` + String.raw`(?:exceed(?:ed|s)?|overflow(?:ed)?|limit[\s_-]exceeded)(?:$|[^a-z0-9])`, "i");
var TOO_LARGE_FOR_CONTEXT = new RegExp(String.raw`\b(?:request|prompt|input|messages?)\s+(?:is\s+|are\s+)?` + String.raw`too\s+(?:large|long)\s+for\s+(?:(?:this|the)\s+)?` + String.raw`(?:model(?:'s)?\s+)?context(?:\s+window)?\b`, "i");
var EXCEEDS_MODEL_CONTEXT = new RegExp(String.raw`\b(?:input|prompt|request|messages?)\b.{0,40}` + String.raw`\b(?:exceed(?:s|ed)?|overflows?|is\s+larger\s+than)\b.{0,40}` + String.raw`\b(?:the\s+)?(?:model(?:'s)?\s+)?context(?:\s+(?:length|window))?\b`, "i");

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-llm/lib/types/assistant-stream.js
function lastAssistantStreamChunk(stream, type) {
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record3 = stream[index];
    if (record3.type === "chunk" && record3.chunk.type === type)
      return record3.chunk;
  }
  return void 0;
}

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/dsh-token-meter/lib/types/turn-usage.js
function isCount(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function safeSum(values) {
  let total = 0;
  for (const value of values) {
    total += value;
    if (!Number.isSafeInteger(total))
      return void 0;
  }
  return total;
}
function messageRoute(message) {
  const { provider, model } = message.source;
  return provider.length > 0 && model.length > 0 ? { provider, model } : void 0;
}
function streamUsage(stream) {
  return lastAssistantStreamChunk(stream, "usage")?.usage;
}
function normalizeUsage(usage, route) {
  const { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens, totalTokens } = usage;
  if (!isCount(inputTokens) || !isCount(outputTokens))
    return void 0;
  if (cacheReadTokens !== void 0 && !isCount(cacheReadTokens))
    return void 0;
  if (cacheWriteTokens !== void 0 && !isCount(cacheWriteTokens))
    return void 0;
  if (reasoningTokens !== void 0 && (!isCount(reasoningTokens) || reasoningTokens > outputTokens)) {
    return void 0;
  }
  const knownPrompt = safeSum([
    inputTokens,
    ...cacheReadTokens === void 0 ? [] : [cacheReadTokens],
    ...cacheWriteTokens === void 0 ? [] : [cacheWriteTokens]
  ]);
  if (knownPrompt === void 0)
    return void 0;
  let exactTotal;
  if (totalTokens !== void 0) {
    if (!isCount(totalTokens))
      return void 0;
    const exactPrompt = totalTokens - outputTokens;
    if (!isCount(exactPrompt) || exactPrompt < knownPrompt)
      return void 0;
    if (cacheReadTokens !== void 0 && cacheWriteTokens !== void 0 && exactPrompt !== knownPrompt) {
      return void 0;
    }
    exactTotal = totalTokens;
  } else {
    if (cacheReadTokens === void 0 || cacheWriteTokens === void 0)
      return void 0;
    const derivedTotal = safeSum([knownPrompt, outputTokens]);
    if (derivedTotal === void 0)
      return void 0;
    exactTotal = derivedTotal;
  }
  return {
    inputTokens,
    outputTokens,
    totalTokens: exactTotal,
    ...cacheReadTokens === void 0 ? {} : { cacheReadTokens },
    ...cacheWriteTokens === void 0 ? {} : { cacheWriteTokens },
    ...reasoningTokens === void 0 ? {} : { reasoningTokens },
    ...route === void 0 ? {} : { route }
  };
}
function aggregateAttempts(attempts) {
  if (attempts.length === 0)
    return void 0;
  const inputTokens = safeSum(attempts.map((attempt) => attempt.inputTokens));
  const outputTokens = safeSum(attempts.map((attempt) => attempt.outputTokens));
  const totalTokens = safeSum(attempts.map((attempt) => attempt.totalTokens));
  if (inputTokens === void 0 || outputTokens === void 0 || totalTokens === void 0)
    return void 0;
  const cacheRead = attempts.map((attempt) => attempt.cacheReadTokens);
  const cacheWrite = attempts.map((attempt) => attempt.cacheWriteTokens);
  const reasoning2 = attempts.map((attempt) => attempt.reasoningTokens);
  const cacheReadTokens = cacheRead.every(isCount) ? safeSum(cacheRead) : void 0;
  const cacheWriteTokens = cacheWrite.every(isCount) ? safeSum(cacheWrite) : void 0;
  const reasoningTokens = reasoning2.every(isCount) ? safeSum(reasoning2) : void 0;
  let routes;
  const attributed = attempts.map((attempt) => attempt.route);
  if (attributed.every((route) => route !== void 0)) {
    const unique = /* @__PURE__ */ new Map();
    for (const route of attributed)
      unique.set(`${route.provider}\0${route.model}`, route);
    routes = [...unique.values()];
  }
  return {
    uncachedInputTokens: inputTokens,
    outputTokens,
    totalTokens,
    ...cacheReadTokens === void 0 ? {} : { cacheReadTokens },
    ...cacheWriteTokens === void 0 ? {} : { cacheWriteTokens },
    ...reasoningTokens === void 0 ? {} : { reasoningTokens },
    ...routes === void 0 ? {} : { routes }
  };
}
function sameAttempt(state, turn, step) {
  return state.turn === turn && state.step === step;
}
function deriveTurnTokenUsage(events) {
  let state = { kind: "idle" };
  const attempts = [];
  let turn;
  let sawEnd = false;
  let invalid = false;
  const closeOpen = (route) => {
    if (state.kind !== "open" || state.sample === void 0)
      return false;
    const normalized = normalizeUsage(state.sample, route);
    if (normalized === void 0)
      return false;
    attempts.push(normalized);
    return true;
  };
  for (const event of events) {
    if (invalid)
      break;
    if (event.type === "turn/start") {
      if (turn !== void 0 || state.kind !== "idle")
        invalid = true;
      else
        turn = event.data.turn;
      continue;
    }
    if (turn === void 0) {
      invalid = true;
      break;
    }
    if (event.type === "turn/end") {
      if (event.data.turn !== turn || state.kind !== "idle" || sawEnd)
        invalid = true;
      else
        sawEnd = true;
      continue;
    }
    if (sawEnd) {
      invalid = true;
      break;
    }
    if (event.type === "step/start") {
      if (event.data.turn !== turn || state.kind !== "idle")
        invalid = true;
      else
        state = { kind: "open", turn, step: event.data.step };
      continue;
    }
    if (event.type === "llm/retry-started") {
      if (event.data.turn !== turn || state.kind !== "settled" || state.by !== "retry" || !sameAttempt(state, event.data.turn, event.data.step))
        invalid = true;
      else
        state = { kind: "open", turn, step: event.data.step };
      continue;
    }
    if (state.kind === "finishClosed" && (event.type === "assistant/attempt" || event.type === "assistant/message")) {
      state = { kind: "open", turn: state.turn, step: state.step };
    }
    if (event.type === "assistant/attempt") {
      if (event.data.turn !== turn || state.kind !== "open" || !sameAttempt(state, event.data.turn, event.data.step)) {
        invalid = true;
        continue;
      }
      const sample = streamUsage(event.data.stream) ?? state.sample;
      state = { kind: "open", turn, step: event.data.step, ...sample === void 0 ? {} : { sample } };
      if (!closeOpen())
        invalid = true;
      else
        state = { kind: "finishClosed", turn, step: event.data.step };
      continue;
    }
    if (event.type === "assistant/message") {
      if (event.data.turn !== turn || state.kind !== "open" || !sameAttempt(state, event.data.turn, event.data.step)) {
        invalid = true;
        continue;
      }
      const sample = event.data.usage ?? streamUsage(event.data.stream);
      if (sample !== void 0)
        state = { ...state, sample };
      if (!closeOpen(messageRoute(event.data.message)))
        invalid = true;
      else
        state = { kind: "settled", turn, step: event.data.step, by: "message" };
      continue;
    }
    if (event.type === "llm/retry") {
      if (event.data.turn !== turn || state.kind === "idle" || !sameAttempt(state, event.data.turn, event.data.step)) {
        invalid = true;
        continue;
      }
      if (state.kind === "settled" || state.kind === "open" && !closeOpen())
        invalid = true;
      if (!invalid)
        state = { kind: "settled", turn, step: event.data.step, by: "retry" };
      continue;
    }
    if (event.type === "step/end") {
      if (event.data.turn !== turn || state.kind === "idle" || !sameAttempt(state, event.data.turn, event.data.step)) {
        invalid = true;
        continue;
      }
      if (state.kind === "open" && !closeOpen())
        invalid = true;
      if (!invalid)
        state = { kind: "idle" };
    }
  }
  return invalid || !sawEnd || state.kind !== "idle" ? void 0 : aggregateAttempts(attempts);
}

// source/ui-chat/client/conversation-nodes/turn-tail.ts
function isSessionEvent(event) {
  return event.type !== "assistant/live-chunk";
}
function turnCoordinates(event) {
  if (event.type === "assistant/message" || event.type === "assistant/attempt" || event.type === "assistant/live-chunk" || event.type === "step/start" || event.type === "step/end") {
    return { turn: event.data.turn, step: event.data.step };
  }
  if (event.type === "llm/retry" || event.type === "llm/retry-started") {
    return { turn: event.data.turn, step: event.data.step };
  }
  return void 0;
}
function turnLocation2(context) {
  const location = context.start?.location ?? context.matches[0]?.location;
  return location?.kind === "turn" || location?.kind === "step" ? location.turn : void 0;
}
function hasText(data) {
  return data.finalNode !== void 0 && data.blocks.some((block) => block.kind === "text" && block.text.trim() !== "");
}
function tailData(context) {
  const end = context.state === void 0 ? context.matches.find((match) => match.event.type === "turn/end") : context.state.end;
  if (end?.event.type !== "turn/end") return null;
  const turn = turnLocation2(context);
  if (turn === void 0) return null;
  const assistants = turn.steps.map((step) => step.data.get("assistant-step")).filter((candidate) => candidate !== void 0);
  const finalized = assistants.filter((candidate) => candidate.finalNode !== void 0).sort((left, right) => left.finalNode.seq - right.finalNode.seq);
  const closing = finalized.findLast(hasText) ?? null;
  let latestTranscriptSeq = finalized.at(-1)?.finalNode.seq;
  for (const match of context.matches) {
    const event = match.event;
    const candidate = event.type === "tool/call" || event.type === "tool/result" && event.surfaceOp === "append" || event.type === "turn/end" && event.data.reason.kind === "error" || event.type === "llm/retry" ? event.seq : void 0;
    if (candidate !== void 0 && (latestTranscriptSeq === void 0 || candidate > latestTranscriptSeq)) {
      latestTranscriptSeq = candidate;
    }
  }
  const tokenUsage = context.start?.event.type === "turn/start" ? deriveTurnTokenUsage(context.matches.map((match) => match.event).filter(isSessionEvent)) : void 0;
  return {
    turn: end.event.data.turn,
    seq: end.event.seq,
    time: end.event.time,
    closing,
    branchUnavailable: closing === null || latestTranscriptSeq !== closing.finalNode.seq,
    ...tokenUsage === void 0 ? {} : { tokenUsage }
  };
}
var turnTailDefinition = {
  kind: "turn-tail",
  target: "chat",
  match: (event) => {
    if (event.type === "turn/start") return { id: String(event.data.turn), role: "start" };
    if (event.type === "turn/end") return { id: String(event.data.turn), role: "update" };
    if (event.type === "tool/call" || event.type === "tool/result") {
      return { id: String(event.data.turn), role: "update" };
    }
    const coordinates = turnCoordinates(event);
    if (coordinates !== void 0) return { id: String(coordinates.turn), role: "update" };
    return null;
  },
  start: (_context, match) => {
    if (match.event.type !== "turn/start") throw new Error("turn-tail start requires turn/start");
    return { turn: match.event.data.turn };
  },
  update: (context, match) => match.event.type === "turn/end" ? { ...context.state, end: match } : context.state,
  publication: (match) => match.event.type === "turn/end" ? "immediate" : "none",
  buildLocationData: (context, scope) => {
    if (scope !== "turn") return null;
    const value = tailData(context);
    return value === null ? null : {
      kind: "turn",
      turn: value.turn,
      key: "turn-tail",
      value
    };
  },
  buildViewNode: (context) => {
    const turn = turnLocation2(context);
    const data = turn?.data.get("turn-tail");
    return data === void 0 ? null : chatNode(context, "turn-tail", data.seq + CHAT_SYNTHETIC_SEQ_OFFSETS.finalizedFollowup, data, { groupTree: "turn" });
  }
};
function registerTurnTailConversationNode(ctx) {
  const match = turnTailDefinition.match.bind(turnTailDefinition);
  ctx.uiConversation.events.register({
    ...turnTailDefinition,
    match: {
      "turn/start": match,
      "turn/end": match,
      "tool/call": match,
      "tool/result": match,
      "assistant/message": match,
      "assistant/attempt": match,
      "assistant/live-chunk": match,
      "step/start": match,
      "step/end": match,
      "llm/retry": match,
      "llm/retry-started": match
    }
  });
}

// source/ui-chat/client/contract/chat-nodes.ts
function isSettledTool(block) {
  return "kind" in block;
}
function isRunningTool(block) {
  return !isSettledTool(block);
}

// source/ui-chat/client/conversation-nodes/process-activity.ts
function activity(name) {
  if (name === "read") return "read";
  if (name === "read_image") return "readImage";
  if (name === "grep" || name === "glob" || name.endsWith("_inspect")) return "search";
  if (name === "write") return "write";
  if (name === "edit" || name === "apply_patch") return "edit";
  if (["bash", "pwsh", "exec_command", "write_stdin"].includes(name) || name.startsWith("terminal_")) return "commands";
  if (name === "run_code" || name === "cua_run_code") return "code";
  if (name === "web_search") return "webSearch";
  if (name === "web_fetch") return "webFetch";
  if (name === "subagent" || name.startsWith("subagent_")) return "subagents";
  if (["todo_write", "create_goal", "update_goal", "get_goal"].includes(name)) return "plan";
  if (name === "ask_user_question" || name === "request_user_input") return "questions";
  return "tools";
}
var LIVE_TOOL_DETAIL_MAX_CHARS = 160;
var LIVE_TOOL_DETAIL_PREFIX_CHARS = 512;
var LIVE_TOOL_DETAIL_SEGMENTER = new Intl.Segmenter(void 0, { granularity: "grapheme" });
var LIVE_TOOL_DETAIL_KEYS = [
  "title",
  "description",
  "objective",
  "task",
  "task_name",
  "name",
  "question",
  "questions",
  "prompt",
  "message",
  "command",
  "cmd",
  "queries",
  "query",
  "pattern",
  "url",
  "uri",
  "file_path",
  "path",
  "target",
  "action",
  "status"
];
function normalizeLiveToolText(text) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= LIVE_TOOL_DETAIL_MAX_CHARS) return { text: normalized, truncated: false };
  const chars = [];
  for (const { segment } of LIVE_TOOL_DETAIL_SEGMENTER.segment(normalized)) {
    if (chars.length === LIVE_TOOL_DETAIL_MAX_CHARS) {
      return {
        text: `${chars.slice(0, LIVE_TOOL_DETAIL_MAX_CHARS - 1).join("").trimEnd()}\u2026`,
        truncated: true
      };
    }
    chars.push(segment);
  }
  return { text: normalized, truncated: false };
}
function normalizeLiveToolDetail(value) {
  const text = typeof value === "string" ? value : Array.isArray(value) && value.every((item) => typeof item === "string") ? value.join(", ") : "";
  return normalizeLiveToolText(text).text;
}
function argumentTextDetail(args, key) {
  let limit = LIVE_TOOL_DETAIL_PREFIX_CHARS;
  while (true) {
    let prefix = args.textPrefix(key, limit);
    if (prefix === void 0) return void 0;
    const last = prefix.charCodeAt(prefix.length - 1);
    if (last >= 55296 && last <= 56319) {
      const extended = args.textPrefix(key, limit + 1);
      const next = extended.charCodeAt(prefix.length);
      if (next >= 56320 && next <= 57343) {
        prefix = extended;
        limit++;
      } else if (extended.length === prefix.length && !args.isSealed && !args.complete(key)) {
        prefix = prefix.slice(0, -1);
      }
    }
    const detail = normalizeLiveToolText(prefix);
    if (detail.truncated || !args.stringExceeds(key, limit)) return detail.text;
    limit *= 2;
  }
}
function questionDetail(value) {
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    if (item === null || typeof item !== "object") continue;
    const detail = normalizeLiveToolDetail(Reflect.get(item, "question"));
    if (detail !== "") return detail;
  }
  return "";
}
function liveReasoningDetail(nodes) {
  for (let nodeIndex = nodes.length - 1; nodeIndex >= 0; nodeIndex--) {
    const node = nodes[nodeIndex];
    if (node?.kind !== "assistant-step" || node.data.status !== "running") continue;
    for (let blockIndex = node.data.blocks.length - 1; blockIndex >= 0; blockIndex--) {
      const block = node.data.blocks[blockIndex];
      if (block?.kind !== "reasoning") continue;
      const paragraphs = reasoningText(block.text).split(/\r?\n[\t ]*\r?\n/);
      for (let paragraphIndex = paragraphs.length - 1; paragraphIndex >= 0; paragraphIndex--) {
        const detail = normalizeLiveToolDetail(paragraphs[paragraphIndex]?.replaceAll("**", ""));
        if (detail !== "") return detail;
      }
    }
  }
  return "";
}
function liveToolDetail(name, args) {
  for (const key of LIVE_TOOL_DETAIL_KEYS) {
    if (!args.has(key)) continue;
    const detail = key === "questions" ? questionDetail(args.value(key)) : argumentTextDetail(args, key) ?? normalizeLiveToolDetail(args.value(key));
    if (detail !== "") return detail;
  }
  return args.closed() ? normalizeLiveToolDetail(name) : "";
}
function processActivity(nodes) {
  const counts = /* @__PURE__ */ new Map();
  const seen = /* @__PURE__ */ new Set();
  let running;
  let runningDetail = "";
  let runningTime = -Infinity;
  let preparing;
  const visit = (tool) => {
    if (seen.has(tool.callId)) return;
    seen.add(tool.callId);
    const call = isRunningTool(tool) ? tool : tool.call;
    if (call !== null) {
      const kind = activity(call.name);
      if (isRunningTool(tool) && tool.time >= runningTime) {
        running = kind;
        preparing = tool.phase === "preparing";
        runningDetail = liveToolDetail(tool.name, tool.args);
        runningTime = tool.time;
      }
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    for (const child of tool.subCalls) visit(child);
  };
  for (const node of nodes) {
    if (node.kind === "tool-call") visit(node.data.root);
  }
  if (running === void 0) runningDetail = liveReasoningDetail(nodes);
  if (nodes.length > 0 && nodes.every((node) => node.kind === "context")) counts.set("context", nodes.length);
  return {
    counts: [...counts].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count),
    running,
    runningDetail,
    ...preparing ? { preparing: true } : {}
  };
}

// source/ui-chat/client/conversation-nodes/process-groups.ts
function turnOf3(node) {
  const location = node.location;
  return location.kind === "turn" || location.kind === "step" ? location.turn.turn : void 0;
}
function reasoning(node) {
  return node.kind === "assistant-step" && node.data.blocks.some((block) => block.kind === "reasoning" && block.text.trim() !== "");
}
function reply(node) {
  return node.kind === "assistant-step" && hasAssistantReplyContent(node.data.blocks);
}
function sameSummary(left, right) {
  return left.running === right.running && left.runningDetail === right.runningDetail && left.preparing === right.preparing && left.counts.length === right.counts.length && left.counts.every((value, index) => value.kind === right.counts[index]?.kind && value.count === right.counts[index].count);
}
function sameMembers(left, right) {
  return left.length === right.length && left.every((value, index) => value.key === right[index]?.key && value.groupPart === right[index].groupPart);
}
function structureChanged(previous, current) {
  if (!isVisibleChatNode(current) && (previous === void 0 || !isVisibleChatNode(previous))) return false;
  return previous === void 0 || previous.kind !== current.kind || turnOf3(previous) !== turnOf3(current) || isVisibleChatNode(previous) !== isVisibleChatNode(current) || previous.groupTree !== current.groupTree || reasoning(previous) !== reasoning(current) || reply(previous) !== reply(current);
}
function readNode(input, key) {
  const node = input.readNode(key);
  if (node === void 0) throw new Error(`Chat grouping input is missing Node ${key}`);
  return node;
}
var ProcessGroup = class {
  constructor(key, turn, members) {
    this.key = key;
    this.turn = turn;
    this.members = members;
    this.snapshot = { key, members, data: { turn, closed: false, summary: { counts: [], running: void 0, runningDetail: "" } } };
  }
  nodes = [];
  snapshot;
  refresh(input, closed) {
    const nodes = this.members.map((member) => readNode(input, member.key));
    const unchanged = nodes.length === this.nodes.length && nodes.every((node, index) => node === this.nodes[index]);
    const previous = this.snapshot.data;
    const activity2 = unchanged && previous.closed === closed ? previous.summary : processActivity(nodes);
    const summary = closed ? { counts: activity2.counts, running: void 0, runningDetail: "" } : activity2;
    this.nodes = nodes;
    if (previous.closed !== closed || !sameSummary(previous.summary, summary)) {
      this.snapshot = {
        key: this.key,
        members: this.members,
        data: { turn: this.turn, closed, summary }
      };
    }
  }
};
var TurnGroups = class {
  constructor(turn) {
    this.turn = turn;
  }
  groups = /* @__PURE__ */ new Map();
  membership = /* @__PURE__ */ new Map();
  roots = /* @__PURE__ */ new Map();
  references(key) {
    return this.roots.get(key) ?? [];
  }
  snapshots() {
    return [...this.groups.values()].map((group) => group.snapshot);
  }
  refresh(input, changed) {
    const dirty = /* @__PURE__ */ new Set();
    for (const node of changed) {
      const group = this.membership.get(node);
      if (group !== void 0) dirty.add(group);
    }
    const ended = input.timeline.turns.get(this.turn)?.status === "closed";
    if (ended) {
      for (const group of this.groups.values()) {
        if (!group.snapshot.data.closed) dirty.add(group.key);
      }
    }
    const upserts = [];
    for (const key of dirty) {
      const group = this.groups.get(key);
      const previous = group.snapshot;
      group.refresh(input, previous.data.closed || ended);
      if (group.snapshot !== previous) upserts.push(group.snapshot);
    }
    return upserts;
  }
  rebuild(input, added) {
    const roots = /* @__PURE__ */ new Map();
    const groups = /* @__PURE__ */ new Map();
    const membership = /* @__PURE__ */ new Map();
    let pending = [];
    const upserts = [];
    const emit = (key, entry) => {
      roots.set(key, [...roots.get(key) ?? [], entry]);
    };
    const flush = (closed) => {
      const first = pending[0];
      if (first === void 0) return;
      const retained = this.extendedGroup(pending, added);
      const key = retained?.key ?? brandString(JSON.stringify(["process", first.key, first.groupPart ?? null]));
      const previous2 = this.groups.get(key);
      const before = previous2?.snapshot;
      const group = previous2 !== void 0 && sameMembers(previous2.members, pending) ? previous2 : new ProcessGroup(key, this.turn, pending);
      group.refresh(input, closed || input.timeline.turns.get(this.turn)?.status === "closed");
      groups.set(group.key, group);
      emit(first.key, { kind: "group", key: group.key });
      for (const member of pending) membership.set(member.key, group.key);
      if (group.snapshot !== before) upserts.push(group.snapshot);
      pending = [];
    };
    let previous;
    let followed = false;
    for (const key of input.readTurn(this.turn)) {
      const position = readPosition(input, key);
      if (previous !== void 0 && position.previous !== previous) flush(true);
      previous = key;
      followed = position.next !== void 0;
      const node = readNode(input, key);
      if (isAtOrOutside(node, "process")) {
        flush(true);
        emit(key, { kind: "node", key });
      } else if (node.kind === "assistant-step") {
        if (reasoning(node)) pending.push({ kind: "node", key, groupPart: "reasoning" });
        if (reply(node)) {
          flush(true);
          emit(key, { kind: "node", key, groupPart: "response" });
        }
      } else pending.push({ kind: "node", key });
    }
    flush(followed);
    const removes = [...this.groups.keys()].filter((key) => !groups.has(key));
    this.groups = groups;
    this.membership = membership;
    this.roots = roots;
    return { upserts, removes };
  }
  extendedGroup(members, added) {
    const offset = members.findIndex((member) => !added.has(member.key));
    const first = members[offset];
    if (first === void 0) return void 0;
    const key = this.membership.get(first.key);
    const previous = key === void 0 ? void 0 : this.groups.get(key);
    if (previous === void 0 || offset + previous.members.length > members.length) return void 0;
    for (let index = 0; index < previous.members.length; index++) {
      const before = previous.members[index];
      const after = members[offset + index];
      if (before.key !== after.key || before.groupPart !== after.groupPart) return void 0;
    }
    for (let index = offset + previous.members.length; index < members.length; index++) {
      if (!added.has(members[index].key)) return void 0;
    }
    return previous;
  }
};
function readPosition(input, key) {
  const position = input.readPosition(key);
  if (position === void 0) throw new Error(`Chat grouping order is missing position for Node ${key}`);
  return position;
}
var ProcessState = class {
  turns = /* @__PURE__ */ new Map();
  order = [];
  pending = null;
  /**
   * Consume one synchronous Builder input without retaining its readers.
   * @param input - projected Node changes, indexed positions, and Turn lifecycle.
   */
  accept(input) {
    if (input.kind === "replace") {
      const previousKeys = new Set(this.order);
      const added2 = new Set(input.order.filter((key) => !previousKeys.has(key)));
      const turns = /* @__PURE__ */ new Map();
      for (const key of input.order) {
        const turn = readPosition(input, key).turn;
        if (turn === void 0 || turns.has(turn)) continue;
        const groups = this.turns.get(turn) ?? new TurnGroups(turn);
        groups.rebuild(input, added2);
        turns.set(turn, groups);
      }
      this.turns = turns;
      this.order = input.order;
      this.pending = {
        entries: this.rootEntries(input),
        groups: { kind: "replace", snapshots: [...turns.values()].flatMap((turn) => turn.snapshots()) }
      };
      return;
    }
    const regroup = new Set(input.changedTurnOrders);
    const added = /* @__PURE__ */ new Set();
    const changed = /* @__PURE__ */ new Map();
    const touch = (turn) => {
      let keys = changed.get(turn);
      if (keys === void 0) {
        keys = /* @__PURE__ */ new Set();
        changed.set(turn, keys);
      }
      return keys;
    };
    for (const change of input.changes) {
      const before = change.previous;
      const after = change.current;
      const turn = turnOf3(after);
      if (before === void 0 || !isVisibleChatNode(before)) added.add(after.key);
      if (structureChanged(before, after)) {
        const previousTurn = before === void 0 ? void 0 : turnOf3(before);
        if (previousTurn !== void 0) regroup.add(previousTurn);
        if (turn !== void 0) regroup.add(turn);
      }
      if (turn !== void 0) touch(turn).add(after.key);
    }
    for (const turn of input.changedTurns) touch(turn);
    const upserts = [];
    const removes = [];
    for (const turn of regroup) {
      const groups = this.turns.get(turn) ?? new TurnGroups(turn);
      const update = groups.rebuild(input, added);
      upserts.push(...update.upserts);
      removes.push(...update.removes);
      if (input.readTurn(turn).length === 0) this.turns.delete(turn);
      else this.turns.set(turn, groups);
    }
    for (const [turn, keys] of changed) {
      if (!regroup.has(turn)) upserts.push(...this.turns.get(turn)?.refresh(input, keys) ?? []);
    }
    const reordered = input.order !== this.order || regroup.size > 0;
    this.order = input.order;
    const installed = new Set(upserts.map((group) => group.key));
    this.pending = reordered || upserts.length > 0 || removes.length > 0 ? {
      ...reordered ? { entries: this.rootEntries(input) } : {},
      groups: { kind: "apply", upserts, removes: removes.filter((key) => !installed.has(key)) }
    } : null;
  }
  rootEntries(input) {
    return input.order.flatMap((key) => {
      const turn = readPosition(input, key).turn;
      if (turn === void 0) return [{ kind: "node", key }];
      const groups = this.turns.get(turn);
      if (groups === void 0) throw new Error(`Chat grouping order is missing Turn ${turn}`);
      return groups.references(key);
    });
  }
  /**
   * Read pending output without advancing State.
   * @returns the repeatable update for the last input batch.
   */
  output() {
    return this.pending;
  }
};
var processGroupDefinition = {
  kind: "process-groups",
  target: "chat",
  create: () => new ProcessState(),
  update: (context, input) => {
    context.state.accept(input);
    return context.state;
  },
  buildGroups: (context) => context.state.output()
};

// source/ui-chat/client/conversation-nodes/register.ts
function registerConversationNodes(ctx) {
  registerInboxConversationNodes(ctx);
  registerMessageConversationNode(ctx);
  registerRequestPromptConversationNode(ctx);
  registerAssistantConversationNode(ctx);
  registerTurnProcess(ctx);
  registerToolConversationNode(ctx);
  registerCommandConversationNode(ctx);
  registerCompactionConversationNode(ctx);
  registerInheritedHistoryConversationNode(ctx);
  registerRetryConversationNode(ctx);
  registerTurnErrorConversationNode(ctx);
  registerTurnMaxTokensConversationNode(ctx);
  registerTurnTailConversationNode(ctx);
  registerUnknownConversationFallback(ctx);
  registerChatConversationView(ctx);
  registerResidentTurnNodes(ctx);
  ctx.uiConversation.groups.register(processGroupDefinition);
}

// source/ui-chat/client/fence/FenceLayers.tsx
var import_react43 = require("react");
var import_client24 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_jsx_runtime31 = require("react/jsx-runtime");
function MathFenceLayer({ code, streaming, children }) {
  return streaming ? children : /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(import_client24.FenceMathBlock, { code });
}
function DiffFenceLayer({ lang, code, streaming, t }) {
  const labels = (0, import_react43.useMemo)(() => markdownLabels(t).code, [t]);
  return /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(import_client24.FenceCodeBlock, { lang, code, streaming, labels, diff: true });
}

// source/ui-chat/client/fence/register.ts
function registerFenceLayers(ctx) {
  ctx.slots.inject("conversation.chat.markdown.fence", () => ctx.slots.register({
    name: "conversation.chat.markdown.fence",
    key: "math",
    id: "@deepseek-ai/dsh-client-ui-chat/fence/math"
  }, MathFenceLayer));
  ctx.slots.inject("conversation.chat.markdown.fence", () => ctx.slots.register({
    name: "conversation.chat.markdown.fence",
    key: "diff",
    id: "@deepseek-ai/dsh-client-ui-chat/fence/diff",
    locale: NS
  }, DiffFenceLayer));
  ctx.slots.inject("conversation.chat.markdown.fence", () => ctx.slots.register({
    name: "conversation.chat.markdown.fence",
    key: "patch",
    id: "@deepseek-ai/dsh-client-ui-chat/fence/diff",
    locale: NS
  }, DiffFenceLayer));
}

// source/ui-chat/client/chat/QuotaNoticeHost.tsx
var import_react44 = require("react");
var import_client25 = require("@deepseek-ai/dsh-client-ui-primitives/client");
var import_jsx_runtime32 = require("react/jsx-runtime");
function QuotaNoticeHost({ useNotice, dismissNotice, keepNoticeOpen, renderSlotChain, t }) {
  const notice = useNotice((current) => current);
  if (notice === null) return null;
  const owner = {
    code: notice.code,
    message: t("message.failure.quota"),
    dismiss: dismissNotice,
    keepOpen: keepNoticeOpen
  };
  return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_react44.Fragment, { children: renderSlotChain("shell.quota-notice", owner, {
    fallback: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_client25.Toast, { text: owner.message, icon: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_client25.IconWarningOutlineRegular, { size: 18 }), onDone: dismissNotice })
  }) }, `quota-notice-${String(notice.seq)}`);
}

// source/ui-chat/client/chat/ResidentSessionSwitch.tsx
var import_react45 = require("react");
var import_client26 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var ResidentSessionSwitch_default = { "entry": "uic_14cad869_entry", "control": "uic_14cad869_control", "label": "uic_14cad869_label", "error": "uic_14cad869_error" };

// source/ui-chat/client/chat/ResidentSessionSwitch.tsx
var import_jsx_runtime33 = require("react/jsx-runtime");
var TRUE_STORE = { getSnapshot: () => true, subscribe: () => () => {
} };
function ResidentSessionSwitch({ residentSwitch, t }) {
  const enabled = (0, import_react45.useSyncExternalStore)(residentSwitch.enabled.subscribe, residentSwitch.enabled.getSnapshot);
  const mainStore = residentSwitch.mainSession ?? TRUE_STORE;
  const globalStore = residentSwitch.globalEnabled ?? TRUE_STORE;
  const mainSession = (0, import_react45.useSyncExternalStore)(mainStore.subscribe, mainStore.getSnapshot);
  const globalState = (0, import_react45.useSyncExternalStore)(globalStore.subscribe, globalStore.getSnapshot);
  const globalEnabled = typeof globalState === "boolean" ? globalState : globalState?.globalLongTurnEnabled !== false;
  const effective = enabled && globalEnabled;
  const [pending, setPending] = (0, import_react45.useState)(false);
  const [error, setError] = (0, import_react45.useState)(null);
  if (!mainSession) return null;
  const toggle = async (next) => {
    if (pending || !globalEnabled) return;
    setPending(true);
    setError(null);
    try {
      await residentSwitch.setEnabled(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
    }
  };
  const label = t("resident.switch.label");
  const globalOff = !globalEnabled;
  return /* @__PURE__ */ (0, import_jsx_runtime33.jsxs)(
    "div",
    {
      className: ResidentSessionSwitch_default.entry,
      "data-resident-switch-row": "true",
      "data-resident-main-session": "true",
      "data-resident-global-enabled": globalEnabled ? "true" : "false",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime33.jsx)("span", { className: ResidentSessionSwitch_default.label, "data-resident-switch-label": true, children: label }),
        /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(
          "span",
          {
            className: ResidentSessionSwitch_default.control,
            "data-resident-session-switch": "true",
            "data-resident-session-enabled": effective ? "true" : "false",
            "data-resident-session-setting": enabled ? "true" : "false",
            "data-resident-global-enabled": globalEnabled ? "true" : "false",
            "data-resident-switch-disabled-reason": globalOff ? "global-off" : pending ? "pending" : void 0,
            children: /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(
              import_client26.Switch,
              {
                checked: effective,
                onChange: (next) => {
                  void toggle(next);
                },
                label,
                title: globalOff ? t("resident.settings.globalOffHint") : t("resident.switch.hint"),
                disabled: pending || globalOff
              }
            )
          }
        ),
        error !== null && /* @__PURE__ */ (0, import_jsx_runtime33.jsx)("span", { className: ResidentSessionSwitch_default.error, role: "status", "data-resident-switch-error": true, children: error })
      ]
    }
  );
}

// source/ui-chat/client/settings/ResidentSettings.tsx
var import_react46 = require("react");
var import_client27 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var ResidentSettings_default = { "page": "uic_6c920ba3_page", "head": "uic_6c920ba3_head", "title": "uic_6c920ba3_title", "description": "uic_6c920ba3_description", "rows": "uic_6c920ba3_rows", "row": "uic_6c920ba3_row", "text": "uic_6c920ba3_text", "label": "uic_6c920ba3_label", "desc": "uic_6c920ba3_desc", "control": "uic_6c920ba3_control", "note": "uic_6c920ba3_note", "saved": "uic_6c920ba3_saved", "error": "uic_6c920ba3_error", "groups": "uic_6c920ba3_groups", "group": "uic_6c920ba3_group", "groupHead": "uic_6c920ba3_groupHead", "groupTitles": "uic_6c920ba3_groupTitles", "groupTitle": "uic_6c920ba3_groupTitle", "groupDesc": "uic_6c920ba3_groupDesc", "groupChevron": "uic_6c920ba3_groupChevron", "groupBody": "uic_6c920ba3_groupBody", "alwaysOnBadge": "uic_6c920ba3_alwaysOnBadge" };

// source/ui-chat/client/settings/ResidentSettings.tsx
var import_jsx_runtime34 = require("react/jsx-runtime");
var DEFAULTS = { globalLongTurnEnabled: true, subagentDecisionProtocol: false, autoFinishWhenUndecided: false };
var GROUPS = [
  {
    id: "core",
    titleKey: "resident.settings.group.core",
    descKey: "resident.settings.group.coreDesc",
    fields: ["globalLongTurnEnabled"],
    alwaysOn: ["agentLoop", "host", "timeline"]
  },
  {
    id: "decision",
    titleKey: "resident.settings.group.decision",
    descKey: "resident.settings.group.decisionDesc",
    fields: ["autoFinishWhenUndecided", "subagentDecisionProtocol"],
    alwaysOn: ["watcher"]
  },
  {
    id: "ui",
    titleKey: "resident.settings.group.ui",
    descKey: "resident.settings.group.uiDesc",
    fields: [],
    alwaysOn: ["uiChat"]
  }
];
var FIELD_KEYS = {
  globalLongTurnEnabled: { label: "resident.settings.global.label", desc: "resident.settings.global.description" },
  subagentDecisionProtocol: { label: "resident.settings.subagent.label", desc: "resident.settings.subagent.description" },
  autoFinishWhenUndecided: { label: "resident.settings.autoFinish.label", desc: "resident.settings.autoFinish.description" }
};
var ALWAYS_ON_KEYS = {
  agentLoop: { label: "resident.settings.always.agentLoop.label", desc: "resident.settings.always.agentLoop.desc" },
  host: { label: "resident.settings.always.host.label", desc: "resident.settings.always.host.desc" },
  timeline: { label: "resident.settings.always.timeline.label", desc: "resident.settings.always.timeline.desc" },
  watcher: { label: "resident.settings.always.watcher.label", desc: "resident.settings.always.watcher.desc" },
  uiChat: { label: "resident.settings.always.uiChat.label", desc: "resident.settings.always.uiChat.desc" }
};
function ResidentSettings({ residentSettings, t }) {
  const snapshot2 = (0, import_react46.useSyncExternalStore)(residentSettings.subscribe, residentSettings.getSnapshot);
  const [pendingField, setPendingField] = (0, import_react46.useState)(null);
  const [feedback, setFeedback] = (0, import_react46.useState)(null);
  const [openGroups, setOpenGroups] = (0, import_react46.useState)({ core: true, decision: true, ui: true });
  const status = snapshot2?.status ?? "loading";
  const ready = status === "ready" && snapshot2?.value !== null && typeof snapshot2?.value === "object";
  const writable = snapshot2?.writable !== false;
  const value = ready ? snapshot2.value : {};
  const read = (field2) => value[field2] !== void 0 ? value[field2] !== false : DEFAULTS[field2];
  const startRevision = snapshot2?.revision;
  const toggle = async (field2, next) => {
    if (pendingField !== null || !ready || !writable) return;
    setPendingField(field2);
    setFeedback(null);
    let ok = false;
    try {
      ok = await residentSettings.set(field2, next) === true;
    } catch {
      ok = false;
    }
    const latest = residentSettings.getSnapshot?.();
    if (ok) {
      setFeedback({ kind: "saved" });
    } else {
      const conflict = latest?.revision !== void 0 && startRevision !== void 0 && latest.revision !== startRevision;
      setFeedback({ kind: "error", conflict });
    }
    setPendingField(null);
  };
  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  return /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(
    "div",
    {
      className: ResidentSettings_default.page,
      "data-resident-settings-page": "true",
      "data-resident-settings-status": status,
      "data-resident-settings-writable": writable ? "true" : "false",
      "data-resident-settings-feedback": feedback?.kind ?? "idle",
      "data-resident-settings-conflict": feedback?.kind === "error" ? feedback.conflict === true ? "true" : "false" : void 0,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)("div", { className: ResidentSettings_default.head, children: [
          /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.title, children: t("resident.settings.title") }),
          /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.description, children: t("resident.settings.description") })
        ] }),
        status === "loading" && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.note, role: "status", "data-resident-settings-note": "loading", children: t("resident.settings.loading") }),
        status === "unavailable" && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.note, role: "status", "data-resident-settings-note": "unavailable", children: t("resident.settings.unavailable") }),
        ready && !writable && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.note, role: "status", "data-resident-settings-note": "readonly", children: t("resident.settings.readonly") }),
        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("div", { className: ResidentSettings_default.groups, children: GROUPS.map((group) => {
          const open = openGroups[group.id];
          return /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(
            "section",
            {
              className: ResidentSettings_default.group,
              "data-resident-component-group": "true",
              "data-resident-component-group-id": group.id,
              "data-resident-component-group-open": open ? "true" : "false",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: ResidentSettings_default.groupHead,
                    "aria-expanded": open,
                    "aria-controls": `resident-component-group-${group.id}`,
                    "data-resident-component-group-toggle": group.id,
                    onClick: () => toggleGroup(group.id),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)("span", { className: ResidentSettings_default.groupTitles, children: [
                        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.groupTitle, children: t(group.titleKey) }),
                        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.groupDesc, children: t(group.descKey) })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.groupChevron, "aria-hidden": "true", children: open ? "\u25BE" : "\u25B8" })
                    ]
                  }
                ),
                open && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("div", { className: ResidentSettings_default.groupBody, id: `resident-component-group-${group.id}`, children: /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)("div", { className: ResidentSettings_default.rows, children: [
                  group.fields.map((field2) => {
                    const checked = read(field2);
                    const disabled = !ready || !writable || pendingField !== null;
                    const label = t(FIELD_KEYS[field2].label);
                    const desc = t(FIELD_KEYS[field2].desc);
                    return /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(
                      "div",
                      {
                        className: ResidentSettings_default.row,
                        "data-resident-settings-field": field2,
                        "data-resident-settings-value": checked ? "true" : "false",
                        "data-resident-settings-pending": pendingField === field2 ? "true" : void 0,
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)("div", { className: ResidentSettings_default.text, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.label, children: label }),
                            /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.desc, children: desc })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.control, "data-resident-settings-switch": field2, children: /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(
                            import_client27.Switch,
                            {
                              checked,
                              onChange: (next) => {
                                void toggle(field2, next);
                              },
                              label,
                              title: desc,
                              disabled
                            }
                          ) })
                        ]
                      },
                      field2
                    );
                  }),
                  group.alwaysOn.map((key) => /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(
                    "div",
                    {
                      className: ResidentSettings_default.row,
                      "data-resident-settings-always-on": key,
                      "data-resident-always-on": "true",
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)("div", { className: ResidentSettings_default.text, children: [
                          /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.label, children: t(ALWAYS_ON_KEYS[key].label) }),
                          /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.desc, children: t(ALWAYS_ON_KEYS[key].desc) })
                        ] }),
                        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("span", { className: ResidentSettings_default.alwaysOnBadge, children: t("resident.settings.alwaysOnBadge") })
                      ]
                    },
                    key
                  ))
                ] }) })
              ]
            },
            group.id
          );
        }) }),
        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: ResidentSettings_default.note, children: t("resident.settings.roamingNote") }),
        feedback !== null && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(
          "p",
          {
            className: feedback.kind === "error" ? ResidentSettings_default.error : ResidentSettings_default.saved,
            role: "status",
            "data-resident-settings-message": feedback.kind,
            children: t(feedback.kind === "error" ? "resident.settings.saveError" : "resident.settings.saved")
          }
        )
      ]
    }
  );
}

// source/ui-chat/client/settings/TranscriptViewRow.tsx
var import_react48 = require("react");

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/cosmokit/lib/index.js
function isNullable(value) {
  return value === null || value === void 0;
}
function isPlainObject(data) {
  return data && typeof data === "object" && !Array.isArray(data);
}
function filterKeys(object, filter) {
  return Object.fromEntries(Object.entries(object).filter(([key, value]) => filter(key, value)));
}
function mapValues(object, transform) {
  return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, transform(value, key)]));
}
function pick(source, keys, forced) {
  if (!keys) return { ...source };
  const result = {};
  for (const key of keys) if (forced || source[key] !== void 0) result[key] = source[key];
  return result;
}
var write = Symbol.for("cosmokit.volatile.write");
function snapshot(value, ancestors = /* @__PURE__ */ new Set()) {
  if (typeof value === "function") throw new TypeError("volatile config cannot contain functions");
  if (value === null || typeof value !== "object") return value;
  if (ancestors.has(value)) throw new TypeError("volatile config cannot contain cycles");
  ancestors.add(value);
  try {
    if (Array.isArray(value)) return Object.freeze(value.map((item) => snapshot(item, ancestors)));
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new TypeError("volatile config objects must be plain objects or arrays");
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, snapshot(item, ancestors)])));
  } finally {
    ancestors.delete(value);
  }
}
function createVolatile(value) {
  let current = snapshot(value);
  return Object.freeze({
    get: () => current,
    [write]: (value2) => {
      current = value2;
    }
  });
}
function isVolatile(value) {
  return typeof value === "object" && value !== null && write in value;
}
function is(type, value) {
  if (arguments.length === 1) return (value2) => is(type, value2);
  return type in globalThis && value instanceof globalThis[type] || Object.prototype.toString.call(value).slice(8, -1) === type;
}
function isArrayBufferLike(value) {
  return is("ArrayBuffer", value) || is("SharedArrayBuffer", value);
}
function isArrayBufferSource(value) {
  return isArrayBufferLike(value) || ArrayBuffer.isView(value);
}
var Binary;
(function(Binary2) {
  Binary2.is = isArrayBufferLike;
  Binary2.isSource = isArrayBufferSource;
  function fromSource(source) {
    if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
    else return source;
  }
  Binary2.fromSource = fromSource;
  function toBase64(source) {
    source = fromSource(source);
    if (typeof Buffer !== "undefined") return Buffer.from(source).toString("base64");
    let binary = "";
    const bytes = new Uint8Array(source);
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  Binary2.toBase64 = toBase64;
  function fromBase64(source) {
    if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "base64"));
    return Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
  }
  Binary2.fromBase64 = fromBase64;
  function toHex(source) {
    source = fromSource(source);
    if (typeof Buffer !== "undefined") return Buffer.from(source).toString("hex");
    return Array.from(new Uint8Array(source), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  Binary2.toHex = toHex;
  function fromHex(source) {
    if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "hex"));
    const hex = source.length % 2 === 0 ? source : source.slice(0, source.length - 1);
    const buffer = [];
    for (let i = 0; i < hex.length; i += 2) buffer.push(parseInt(`${hex[i]}${hex[i + 1]}`, 16));
    return Uint8Array.from(buffer).buffer;
  }
  Binary2.fromHex = fromHex;
})(Binary || (Binary = {}));
var base64ToArrayBuffer = Binary.fromBase64;
var arrayBufferToBase64 = Binary.toBase64;
var hexToArrayBuffer = Binary.fromHex;
var arrayBufferToHex = Binary.toHex;
function clone(source, refs = /* @__PURE__ */ new Map()) {
  if (!source || typeof source !== "object") return source;
  if (is("Date", source)) return new Date(source.valueOf());
  if (is("RegExp", source)) return new RegExp(source.source, source.flags);
  if (isArrayBufferLike(source)) return source.slice(0);
  if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
  const cached = refs.get(source);
  if (cached) return cached;
  if (Array.isArray(source)) {
    const result2 = [];
    refs.set(source, result2);
    source.forEach((value, index) => {
      result2[index] = Reflect.apply(clone, null, [value, refs]);
    });
    return result2;
  }
  const result = Object.create(Object.getPrototypeOf(source));
  refs.set(source, result);
  for (const key of Reflect.ownKeys(source)) {
    const descriptor = { ...Reflect.getOwnPropertyDescriptor(source, key) };
    if ("value" in descriptor) descriptor.value = Reflect.apply(clone, null, [descriptor.value, refs]);
    Reflect.defineProperty(result, key, descriptor);
  }
  return result;
}
function deepEqual(a, b, strict) {
  const ancestors = /* @__PURE__ */ new Set();
  function compare(a2, b2) {
    if (a2 === b2) return true;
    if (isVolatile(a2) || isVolatile(b2)) return isVolatile(a2) && isVolatile(b2);
    if (!strict && isNullable(a2) && isNullable(b2)) return true;
    if (typeof a2 !== typeof b2 || typeof a2 !== "object" || !a2 || !b2) return false;
    if (ancestors.has(a2)) return false;
    function check(test, then) {
      return test(a2) ? test(b2) ? then(a2, b2) : false : test(b2) ? false : void 0;
    }
    ancestors.add(a2);
    try {
      return check(Array.isArray, (a3, b3) => {
        if (a3.length !== b3.length) return false;
        for (let index = 0; index < a3.length; index++) if (!compare(a3[index], b3[index])) return false;
        return true;
      }) ?? check(is("Date"), (a3, b3) => a3.valueOf() === b3.valueOf()) ?? check(is("URL"), (a3, b3) => a3.href === b3.href) ?? check(is("RegExp"), (a3, b3) => a3.source === b3.source && a3.flags === b3.flags) ?? check(isArrayBufferLike, (a3, b3) => {
        if (a3.byteLength !== b3.byteLength) return false;
        const viewA = new Uint8Array(a3);
        const viewB = new Uint8Array(b3);
        for (let i = 0; i < viewA.length; i++) if (viewA[i] !== viewB[i]) return false;
        return true;
      }) ?? ((!strict || [a2, b2].every((value) => Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) && Object.keys({
        ...a2,
        ...b2
      }).every((key) => compare(a2[key], b2[key])));
    } finally {
      ancestors.delete(a2);
    }
  }
  return compare(a, b);
}
var Time;
(function(Time2) {
  Time2.millisecond = 1;
  Time2.second = 1e3;
  Time2.minute = Time2.second * 60;
  Time2.hour = Time2.minute * 60;
  Time2.day = Time2.hour * 24;
  Time2.week = Time2.day * 7;
  let timezoneOffset = (/* @__PURE__ */ new Date()).getTimezoneOffset();
  function setTimezoneOffset(offset) {
    timezoneOffset = offset;
  }
  Time2.setTimezoneOffset = setTimezoneOffset;
  function getTimezoneOffset() {
    return timezoneOffset;
  }
  Time2.getTimezoneOffset = getTimezoneOffset;
  function getDateNumber(date2 = /* @__PURE__ */ new Date(), offset) {
    if (typeof date2 === "number") date2 = new Date(date2);
    if (offset === void 0) offset = timezoneOffset;
    return Math.floor((date2.valueOf() / Time2.minute - offset) / 1440);
  }
  Time2.getDateNumber = getDateNumber;
  function fromDateNumber(value, offset) {
    const date2 = new Date(value * Time2.day);
    if (offset === void 0) offset = timezoneOffset;
    return new Date(+date2 + offset * Time2.minute);
  }
  Time2.fromDateNumber = fromDateNumber;
  const numeric = /\d+(?:\.\d+)?/.source;
  const timeRegExp = new RegExp(`^${[
    "w(?:eek(?:s)?)?",
    "d(?:ay(?:s)?)?",
    "h(?:our(?:s)?)?",
    "m(?:in(?:ute)?(?:s)?)?",
    "s(?:ec(?:ond)?(?:s)?)?"
  ].map((unit) => `(${numeric}${unit})?`).join("")}$`);
  function parseTime(source) {
    const capture = timeRegExp.exec(source);
    if (!capture) return 0;
    return (parseFloat(capture[1]) * Time2.week || 0) + (parseFloat(capture[2]) * Time2.day || 0) + (parseFloat(capture[3]) * Time2.hour || 0) + (parseFloat(capture[4]) * Time2.minute || 0) + (parseFloat(capture[5]) * Time2.second || 0);
  }
  Time2.parseTime = parseTime;
  function parseDate(date2) {
    const parsed = parseTime(date2);
    if (parsed) date2 = Date.now() + parsed;
    else if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(date2)) date2 = `${(/* @__PURE__ */ new Date()).toLocaleDateString()}-${date2}`;
    else if (/^\d{1,2}-\d{1,2}-\d{1,2}(:\d{1,2}){1,2}$/.test(date2)) date2 = `${(/* @__PURE__ */ new Date()).getFullYear()}-${date2}`;
    return date2 ? new Date(date2) : /* @__PURE__ */ new Date();
  }
  Time2.parseDate = parseDate;
  function format(ms) {
    const abs = Math.abs(ms);
    if (abs >= Time2.day - Time2.hour / 2) return Math.round(ms / Time2.day) + "d";
    else if (abs >= Time2.hour - Time2.minute / 2) return Math.round(ms / Time2.hour) + "h";
    else if (abs >= Time2.minute - Time2.second / 2) return Math.round(ms / Time2.minute) + "m";
    else if (abs >= Time2.second) return Math.round(ms / Time2.second) + "s";
    return ms + "ms";
  }
  Time2.format = format;
  function toDigits(source, length = 2) {
    return source.toString().padStart(length, "0");
  }
  Time2.toDigits = toDigits;
  function template(template2, time = /* @__PURE__ */ new Date()) {
    return template2.replace("yyyy", time.getFullYear().toString()).replace("yy", time.getFullYear().toString().slice(2)).replace("MM", toDigits(time.getMonth() + 1)).replace("dd", toDigits(time.getDate())).replace("hh", toDigits(time.getHours())).replace("mm", toDigits(time.getMinutes())).replace("ss", toDigits(time.getSeconds())).replace("SSS", toDigits(time.getMilliseconds(), 3));
  }
  Time2.template = template;
})(Time || (Time = {}));

// ../work/adapt-0.4.0-rc.1/node_modules/@deepseek-ai/schemastery/lib/index.mjs
var kSchema = Symbol.for("schemastery");
var kValidationError = Symbol.for("ValidationError");
globalThis.__schemastery_index__ ??= 0;
globalThis.__schemastery_refs__ = void 0;
var ValidationError = class extends TypeError {
  options;
  name = "ValidationError";
  constructor(message, options) {
    let prefix = "$";
    for (const segment of options.path || []) if (typeof segment === "string") prefix += "." + segment;
    else if (typeof segment === "number") prefix += "[" + segment + "]";
    else if (typeof segment === "symbol") prefix += `[Symbol(${segment.toString()})]`;
    if (prefix.startsWith(".")) prefix = prefix.slice(1);
    super((prefix === "$" ? "" : `${prefix} `) + message);
    this.options = options;
  }
  static is(error) {
    return !!error?.[kValidationError];
  }
};
Object.defineProperty(ValidationError.prototype, kValidationError, { value: true });
var Schema = function(options) {
  const schema = function(data, options2 = {}) {
    return Schema.resolve(data, schema, options2)[0];
  };
  if (options.refs) {
    const refs = mapValues(options.refs, (options2) => new Schema(options2));
    const getRef = (uid) => refs[uid];
    for (const key in refs) {
      const options2 = refs[key];
      options2.sKey = getRef(options2.sKey);
      options2.inner = getRef(options2.inner);
      options2.list = options2.list && options2.list.map(getRef);
      options2.dict = options2.dict && mapValues(options2.dict, getRef);
    }
    return refs[options.uid];
  }
  Object.assign(schema, options);
  if (typeof schema.callback === "string") try {
    schema.callback = new Function("return " + schema.callback)();
  } catch {
  }
  Object.defineProperty(schema, "uid", { value: globalThis.__schemastery_index__++ });
  Object.setPrototypeOf(schema, Schema.prototype);
  schema.meta ||= {};
  schema.toString = schema.toString.bind(schema);
  return schema;
};
Schema.prototype = Object.create(Function.prototype);
Schema.prototype[kSchema] = true;
Object.defineProperty(Schema.prototype, "~standard", { get() {
  return {
    version: 1,
    vendor: "schemastery",
    validate: (value) => {
      try {
        return { value: Schema.resolve(value, this, {})[0] };
      } catch (error) {
        if (ValidationError.is(error)) return { issues: [{
          message: error.message,
          path: error.options.path
        }] };
        throw error;
      }
    }
  };
} });
Schema.ValidationError = ValidationError;
Schema.prototype.toJSON = function toJSON() {
  if (globalThis.__schemastery_refs__) {
    globalThis.__schemastery_refs__[this.uid] ??= JSON.parse(JSON.stringify({ ...this }));
    return this.uid;
  }
  globalThis.__schemastery_refs__ = { [this.uid]: { ...this } };
  globalThis.__schemastery_refs__[this.uid] = JSON.parse(JSON.stringify({ ...this }));
  const result = {
    uid: this.uid,
    refs: globalThis.__schemastery_refs__
  };
  globalThis.__schemastery_refs__ = void 0;
  return result;
};
Schema.prototype.set = function set(key, value) {
  this.dict[key] = value;
  return this;
};
Schema.prototype.push = function push(value) {
  this.list.push(value);
  return this;
};
function mergeDesc(original, messages) {
  const result = typeof original === "string" ? { "": original } : { ...original };
  for (const locale in messages) {
    const value = messages[locale];
    if (value?.$description || value?.$desc) result[locale] = value.$description || value.$desc;
    else if (typeof value === "string") result[locale] = value;
  }
  return result;
}
function getInner(value) {
  return value?.$value ?? value?.$inner;
}
function extractKeys(data) {
  return filterKeys(data ?? {}, (key) => !key.startsWith("$"));
}
Schema.prototype.i18n = function i18n(messages) {
  const schema = Schema(this);
  const desc = mergeDesc(schema.meta.description, messages);
  if (Object.keys(desc).length) schema.meta.description = desc;
  if (schema.dict) schema.dict = mapValues(schema.dict, (inner, key) => {
    return inner.i18n(mapValues(messages, (data) => getInner(data)?.[key] ?? data?.[key]));
  });
  if (schema.list) schema.list = schema.list.map((inner, index) => {
    return inner.i18n(mapValues(messages, (data = {}) => {
      if (Array.isArray(getInner(data))) return getInner(data)[index];
      if (Array.isArray(data)) return data[index];
      return extractKeys(data);
    }));
  });
  if (schema.inner) schema.inner = schema.inner.i18n(mapValues(messages, (data) => {
    if (getInner(data)) return getInner(data);
    return extractKeys(data);
  }));
  if (schema.sKey) schema.sKey = schema.sKey.i18n(mapValues(messages, (data) => data?.$key));
  return schema;
};
Schema.prototype.extra = function extra(key, value) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    [key]: value
  };
  return schema;
};
for (const key of [
  "required",
  "disabled",
  "collapse",
  "hidden",
  "loose"
]) Object.assign(Schema.prototype, { [key](value = true) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    [key]: value
  };
  return schema;
} });
Schema.prototype.deprecated = function deprecated() {
  const schema = Schema(this);
  schema.meta.badges ||= [];
  schema.meta.badges.push({
    text: "deprecated",
    type: "danger"
  });
  return schema;
};
Schema.prototype.experimental = function experimental() {
  const schema = Schema(this);
  schema.meta.badges ||= [];
  schema.meta.badges.push({
    text: "experimental",
    type: "warning"
  });
  return schema;
};
Schema.prototype.pattern = function pattern(regexp) {
  const schema = Schema(this);
  const pattern2 = pick(regexp, ["source", "flags"]);
  schema.meta = {
    ...schema.meta,
    pattern: pattern2
  };
  return schema;
};
Schema.prototype.simplify = function simplify(value) {
  if (isVolatile(value)) value = value.get();
  if (deepEqual(value, this.meta.default, this.type === "dict")) return null;
  if (isNullable(value)) return value;
  if (this.type === "object" || this.type === "dict") {
    const result = {};
    for (const key in value) {
      const item = (this.type === "object" ? this.dict[key] : this.inner)?.simplify(value[key]);
      if (this.type === "dict" || !isNullable(item)) result[key] = item;
    }
    if (deepEqual(result, this.meta.default, this.type === "dict")) return null;
    return result;
  } else if (this.type === "array" || this.type === "tuple") {
    const result = [];
    value.forEach((value2, index) => {
      const schema = this.type === "array" ? this.inner : this.list[index];
      const item = schema ? schema.simplify(value2) : value2;
      result.push(item);
    });
    return result;
  } else if (this.type === "intersect") {
    const result = {};
    for (const item of this.list) Object.assign(result, item.simplify(value));
    return result;
  } else if (this.type === "union") for (const schema of this.list) try {
    Schema.resolve(value, schema, {});
    return schema.simplify(value);
  } catch {
  }
  return value;
};
Schema.prototype.toString = function toString(inline) {
  return formatters[this.type]?.(this, inline) ?? `Schema<${this.type}>`;
};
Schema.prototype.role = function role(role, extra2) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    role,
    extra: extra2
  };
  return schema;
};
for (const key of [
  "default",
  "link",
  "comment",
  "description",
  "max",
  "min",
  "step"
]) Object.assign(Schema.prototype, { [key](value) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    [key]: value
  };
  return schema;
} });
Schema.prototype.volatile = function volatile() {
  if (this.meta.volatile) throw new TypeError("volatile schema is already wrapped");
  return this.extra("volatile", true);
};
var resolvers = {};
var checkedVolatile = Symbol("checked-volatile-schema");
function validateVolatileSchema(schema, path = [], blocked = false, seen = /* @__PURE__ */ new Map()) {
  const states = seen.get(schema) ?? /* @__PURE__ */ new Set();
  if (states.has(blocked)) return;
  states.add(blocked);
  seen.set(schema, states);
  if (schema.meta?.volatile && blocked) throw new ValidationError("volatile fields require a fixed object path without an enclosing volatile field", { path });
  const nested = blocked || !!schema.meta?.volatile;
  if (schema.dict) for (const [key, child] of Object.entries(schema.dict)) validateVolatileSchema(child, [...path, key], nested, seen);
  if (schema.sKey) validateVolatileSchema(schema.sKey, [...path, "<key>"], true, seen);
  if (schema.inner && (schema.type !== "lazy" || schema.inner[kSchema])) validateVolatileSchema(schema.inner, [...path, "*"], true, seen);
  if (schema.list) for (let index = 0; index < schema.list.length; index++) validateVolatileSchema(schema.list[index], [...path, String(index)], true, seen);
}
Schema.extend = function extend(type, resolve2) {
  resolvers[type] = resolve2;
};
Schema.resolve = function resolve(data, schema, options = {}, strict = false) {
  if (!schema) return [data];
  if (!options[checkedVolatile]) {
    validateVolatileSchema(schema, options.path);
    options = {
      ...options,
      [checkedVolatile]: true
    };
  }
  if (schema.meta?.volatile) {
    const inner = Schema(schema);
    inner.meta = {
      ...schema.meta,
      volatile: false
    };
    const [value, adapted] = Schema.resolve(data, inner, options, strict);
    try {
      return [createVolatile(value), adapted];
    } catch (error) {
      throw new ValidationError(error instanceof Error ? error.message : String(error), options);
    }
  }
  if (options.ignore?.(data, schema)) return [data];
  if (isNullable(data) && schema.type !== "lazy") {
    if (schema.meta.required) throw new ValidationError(`missing required value`, options);
    let current = schema;
    let fallback = schema.meta.default;
    while (current?.type === "intersect" && isNullable(fallback)) {
      current = current.list[0];
      fallback = current?.meta.default;
    }
    if (isNullable(fallback)) return [data];
    data = clone(fallback);
  }
  const callback = resolvers[schema.type];
  if (!callback) throw new ValidationError(`unsupported type "${schema.type}"`, options);
  try {
    return callback(data, schema, options, strict);
  } catch (error) {
    if (!schema.meta.loose) throw error;
    return [schema.meta.default];
  }
};
Schema.from = function from(source) {
  if (isNullable(source)) return Schema.any();
  else if ([
    "string",
    "number",
    "boolean"
  ].includes(typeof source)) return Schema.const(source).required();
  else if (source[kSchema]) return source;
  else if (typeof source === "function") switch (source) {
    case String:
      return Schema.string().required();
    case Number:
      return Schema.number().required();
    case Boolean:
      return Schema.boolean().required();
    case Function:
      return Schema.function().required();
    default:
      return Schema.is(source).required();
  }
  else throw new TypeError(`cannot infer schema from ${source}`);
};
Schema.lazy = function lazy(builder) {
  const toJSON2 = () => {
    if (!schema.inner[kSchema]) {
      schema.inner = schema.builder();
      schema.inner.meta = {
        ...schema.meta,
        ...schema.inner.meta
      };
    }
    return schema.inner.toJSON();
  };
  const schema = new Schema({
    type: "lazy",
    builder,
    inner: { toJSON: toJSON2 }
  });
  return schema;
};
Schema.natural = function natural() {
  return Schema.number().step(1).min(0);
};
Schema.percent = function percent() {
  return Schema.number().step(0.01).min(0).max(1).role("slider");
};
Schema.date = function date() {
  return Schema.union([Schema.is(Date), Schema.transform(Schema.string().role("datetime"), (value, options) => {
    const date2 = new Date(value);
    if (isNaN(+date2)) throw new ValidationError(`invalid date "${value}"`, options);
    return date2;
  }, true)]);
};
Schema.regExp = function regExp(flag = "") {
  return Schema.union([Schema.is(RegExp), Schema.transform(Schema.string().role("regexp", { flag }), (value, options) => {
    try {
      return new RegExp(value, flag);
    } catch (e) {
      throw new ValidationError(e.message, options);
    }
  }, true)]);
};
Schema.arrayBuffer = function arrayBuffer(encoding) {
  return Schema.union([
    Schema.is(ArrayBuffer),
    Schema.is(SharedArrayBuffer),
    Schema.transform(Schema.any(), (value, options) => {
      if (Binary.isSource(value)) return Binary.fromSource(value);
      throw new ValidationError(`expected ArrayBufferSource but got ${value}`, options);
    }, true),
    ...encoding ? [Schema.transform(Schema.string(), (value, options) => {
      try {
        return encoding === "base64" ? Binary.fromBase64(value) : Binary.fromHex(value);
      } catch (e) {
        throw new ValidationError(e.message, options);
      }
    }, true)] : []
  ]);
};
Schema.extend("lazy", (data, schema, options, strict) => {
  if (!schema.inner[kSchema]) {
    schema.inner = schema.builder();
    schema.inner.meta = {
      ...schema.meta,
      ...schema.inner.meta
    };
    validateVolatileSchema(schema.inner, options.path, true);
  }
  return Schema.resolve(data, schema.inner, options, strict);
});
Schema.extend("any", (data) => {
  return [data];
});
Schema.extend("never", (data, _, options) => {
  throw new ValidationError(`expected nullable but got ${data}`, options);
});
Schema.extend("const", (data, { value }, options) => {
  if (deepEqual(data, value)) return [value];
  throw new ValidationError(`expected ${value} but got ${data}`, options);
});
function checkWithinRange(data, meta, description, options, skipMin = false) {
  const { max = Infinity, min = -Infinity } = meta;
  if (data > max) throw new ValidationError(`expected ${description} <= ${max} but got ${data}`, options);
  if (data < min && !skipMin) throw new ValidationError(`expected ${description} >= ${min} but got ${data}`, options);
}
Schema.extend("string", (data, { meta }, options) => {
  if (typeof data !== "string") throw new ValidationError(`expected string but got ${data}`, options);
  if (meta.pattern) {
    const regexp = new RegExp(meta.pattern.source, meta.pattern.flags);
    if (!regexp.test(data)) throw new ValidationError(`expect string to match regexp ${regexp}`, options);
  }
  checkWithinRange(data.length, meta, "string length", options);
  return [data];
});
function decimalShift(data, digits) {
  const str = data.toString();
  if (str.includes("e")) return data * Math.pow(10, digits);
  const index = str.indexOf(".");
  if (index === -1) return data * Math.pow(10, digits);
  const frac = str.slice(index + 1);
  const integer = str.slice(0, index);
  if (frac.length <= digits) return +(integer + frac.padEnd(digits, "0"));
  return +(integer + frac.slice(0, digits) + "." + frac.slice(digits));
}
function isMultipleOf(data, min, step) {
  step = Math.abs(step);
  if (!/^\d+\.\d+$/.test(step.toString())) return (data - min) % step === 0;
  const index = step.toString().indexOf(".");
  const digits = step.toString().slice(index + 1).length;
  return Math.abs(decimalShift(data, digits) - decimalShift(min, digits)) % decimalShift(step, digits) === 0;
}
Schema.extend("number", (data, { meta }, options) => {
  if (typeof data !== "number") throw new ValidationError(`expected number but got ${data}`, options);
  checkWithinRange(data, meta, "number", options);
  const { step } = meta;
  if (step && !isMultipleOf(data, meta.min ?? 0, step)) throw new ValidationError(`expected number multiple of ${step} but got ${data}`, options);
  return [data];
});
Schema.extend("boolean", (data, _, options) => {
  if (typeof data === "boolean") return [data];
  throw new ValidationError(`expected boolean but got ${data}`, options);
});
Schema.extend("bitset", (data, { bits, meta }, options) => {
  let value = 0, keys = [];
  if (typeof data === "number") {
    value = data;
    for (const key in bits) if (data & bits[key]) keys.push(key);
  } else if (Array.isArray(data)) {
    keys = data;
    for (const key of keys) {
      if (typeof key !== "string") throw new ValidationError(`expected string but got ${key}`, options);
      if (key in bits) value |= bits[key];
    }
  } else throw new ValidationError(`expected number or array but got ${data}`, options);
  if (value === meta.default) return [value];
  return [value, keys];
});
Schema.extend("function", (data, _, options) => {
  if (typeof data === "function") return [data];
  throw new ValidationError(`expected function but got ${data}`, options);
});
Schema.extend("is", (data, { constructor }, options) => {
  if (typeof constructor === "function") {
    if (data instanceof constructor) return [data];
    throw new ValidationError(`expected ${constructor.name} but got ${data}`, options);
  } else {
    if (isNullable(data)) throw new ValidationError(`expected ${constructor} but got ${data}`, options);
    let prototype = Object.getPrototypeOf(data);
    while (prototype) {
      if (prototype.constructor?.name === constructor) return [data];
      prototype = Object.getPrototypeOf(prototype);
    }
    throw new ValidationError(`expected ${constructor} but got ${data}`, options);
  }
});
function property(data, key, schema, options) {
  try {
    const [value, adapted] = Schema.resolve(data[key], schema, {
      ...options,
      path: [...options.path || [], key]
    });
    if (adapted !== void 0) data[key] = adapted;
    return value;
  } catch (e) {
    if (!options?.autofix) throw e;
    delete data[key];
    return schema.meta.volatile ? createVolatile(schema.meta.default) : schema.meta.default;
  }
}
Schema.extend("array", (data, { inner, meta }, options) => {
  if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
  checkWithinRange(data.length, meta, "array length", options, !isNullable(inner.meta.default));
  return [data.map((_, index) => property(data, index, inner, options))];
});
Schema.extend("dict", (data, { inner, sKey }, options, strict) => {
  if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
  const result = {};
  for (const key in data) {
    let rKey;
    try {
      rKey = Schema.resolve(key, sKey, options)[0];
    } catch (error) {
      if (strict) continue;
      throw error;
    }
    result[rKey] = property(data, key, inner, options);
    data[rKey] = data[key];
    if (key !== rKey) delete data[key];
  }
  return [result];
});
Schema.extend("tuple", (data, { list }, options, strict) => {
  if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
  const result = list.map((inner, index) => property(data, index, inner, options));
  if (strict) return [result];
  result.push(...data.slice(list.length));
  return [result];
});
function merge(result, data) {
  for (const key in data) {
    if (key in result) continue;
    result[key] = data[key];
  }
}
Schema.extend("object", (data, { dict }, options, strict) => {
  if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
  const result = {};
  for (const key in dict) {
    const value = property(data, key, dict[key], options);
    if (!isNullable(value) || key in data) result[key] = value;
  }
  if (!strict) merge(result, data);
  return [result];
});
Schema.extend("union", (data, { list, toString: toString2 }, options, strict) => {
  const messages = [];
  for (const inner of list) try {
    return Schema.resolve(data, inner, options, strict);
  } catch (error) {
    messages.push(error);
  }
  throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
});
Schema.extend("intersect", (data, { list, toString: toString2 }, options, strict) => {
  if (!list.length) return [data];
  let result;
  for (const inner of list) {
    const value = Schema.resolve(data, inner, options, true)[0];
    if (isNullable(value)) continue;
    if (isNullable(result)) result = value;
    else if (typeof result !== typeof value) throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
    else if (typeof value === "object") merge(result ??= {}, value);
    else if (result !== value) throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
  }
  if (!strict && isPlainObject(data)) merge(result, data);
  return [result];
});
Schema.extend("transform", (data, { inner, callback, preserve }, options) => {
  const [result, adapted = data] = Schema.resolve(data, inner, options, true);
  if (preserve) return [callback(result)];
  else return [callback(result), callback(adapted)];
});
var formatters = {};
function defineMethod(name, keys, format) {
  formatters[name] = format;
  Object.assign(Schema, { [name](...args) {
    const schema = new Schema({ type: name });
    keys.forEach((key, index) => {
      switch (key) {
        case "sKey":
          schema.sKey = args[index] ?? Schema.string();
          break;
        case "inner":
          schema.inner = Schema.from(args[index]);
          break;
        case "list":
          schema.list = args[index].map(Schema.from);
          break;
        case "dict":
          schema.dict = mapValues(args[index], Schema.from);
          break;
        case "bits":
          schema.bits = {};
          for (const key2 in args[index]) {
            if (typeof args[index][key2] !== "number") continue;
            schema.bits[key2] = args[index][key2];
          }
          break;
        case "callback": {
          const callback = schema.callback = args[index];
          callback["toJSON"] ||= () => callback.toString();
          break;
        }
        case "constructor": {
          const constructor = schema.constructor = args[index];
          if (typeof constructor === "function") constructor["toJSON"] ||= () => constructor["name"];
          break;
        }
        default:
          schema[key] = args[index];
      }
    });
    if (name === "object" || name === "dict") schema.meta.default = {};
    else if (name === "array" || name === "tuple") schema.meta.default = [];
    else if (name === "bitset") schema.meta.default = 0;
    return schema;
  } });
}
defineMethod("is", ["constructor"], ({ constructor }) => {
  if (typeof constructor === "function") return constructor.name;
  else return constructor;
});
defineMethod("any", [], () => "any");
defineMethod("never", [], () => "never");
defineMethod("const", ["value"], ({ value }) => typeof value === "string" ? JSON.stringify(value) : value);
defineMethod("string", [], () => "string");
defineMethod("number", [], () => "number");
defineMethod("boolean", [], () => "boolean");
defineMethod("bitset", ["bits"], () => "bitset");
defineMethod("function", [], () => "function");
defineMethod("array", ["inner"], ({ inner }) => `${inner.toString(true)}[]`);
defineMethod("dict", ["inner", "sKey"], ({ inner, sKey }) => `{ [key: ${sKey.toString()}]: ${inner.toString()} }`);
defineMethod("tuple", ["list"], ({ list }) => `[${list.map((inner) => inner.toString()).join(", ")}]`);
defineMethod("object", ["dict"], ({ dict }) => {
  if (Object.keys(dict).length === 0) return "{}";
  return `{ ${Object.entries(dict).map(([key, inner]) => {
    return `${key}${inner.meta.required ? "" : "?"}: ${inner.toString()}`;
  }).join(", ")} }`;
});
defineMethod("union", ["list"], ({ list }, inline) => {
  const result = list.map(({ toString: format }) => format()).join(" | ");
  return inline ? `(${result})` : result;
});
defineMethod("intersect", ["list"], ({ list }) => {
  return `${list.map((inner) => inner.toString(true)).join(" & ")}`;
});
defineMethod("transform", [
  "inner",
  "callback",
  "preserve"
], ({ inner }, isInner) => inner.toString(isInner));

// source/ui-chat/chat-settings.ts
var TRANSCRIPT_VIEW_FIELD = "transcriptView";
var COLLAPSE_TIMING_FIELD = "collapseTiming";
var COLLAPSE_TIMINGS = ["completion", "next-input"];
var DEFAULT_COLLAPSE_TIMING = "completion";
var FOLDED_REPLIES_FIELD = "foldedReplies";
var FOLDED_REPLIES = ["all", "final"];
var DEFAULT_FOLDED_REPLIES = "all";
var TRANSCRIPT_VIEW_MODES = ["compact", "standard", "detailed", "verbose"];
var LEGACY_TRANSCRIPT_VIEW_MODE = "normal";
var LEGACY_EXPANDED_TRANSCRIPT_VIEW_MODE = "expanded";
var TRANSCRIPT_VIEW_SETTING_VALUES = [
  ...TRANSCRIPT_VIEW_MODES,
  LEGACY_TRANSCRIPT_VIEW_MODE,
  LEGACY_EXPANDED_TRANSCRIPT_VIEW_MODE
];
var DEFAULT_TRANSCRIPT_VIEW_MODE = "detailed";
var RESIDENT_PROCESS_FIELD = "residentProcess";
var RESIDENT_PROCESS_MODES = ["resident", "extended"];
var DEFAULT_RESIDENT_PROCESS = "extended";
var PERFORMANCE_USAGE_MODES = ["compact", "detailed"];
var DEFAULT_PERFORMANCE_USAGE = "detailed";
var DEFAULT_LINK_OPENING = "sidebar";
var ChatSettingsFields = {
  [COLLAPSE_TIMING_FIELD]: Schema.union([...COLLAPSE_TIMINGS]).default(DEFAULT_COLLAPSE_TIMING),
  [FOLDED_REPLIES_FIELD]: Schema.union([...FOLDED_REPLIES]).default(DEFAULT_FOLDED_REPLIES),
  [RESIDENT_PROCESS_FIELD]: Schema.union([...RESIDENT_PROCESS_MODES]).default(DEFAULT_RESIDENT_PROCESS),
  linkOpening: Schema.union(["sidebar", "new-tab"]).default(DEFAULT_LINK_OPENING),
  performanceUsage: Schema.union([...PERFORMANCE_USAGE_MODES]).default(DEFAULT_PERFORMANCE_USAGE),
  // Missing and unrecognized modes defer to the client's default.
  [TRANSCRIPT_VIEW_FIELD]: Schema.union([...TRANSCRIPT_VIEW_SETTING_VALUES]).loose()
};
var ChatSettingsSchema = Schema.object(ChatSettingsFields);

// source/ui-chat/client/presentation-policy.ts
var POLICIES = {
  compact: {
    mode: "compact",
    foldCompletedTurns: true,
    stepGrouping: "collapsed",
    liveProcessDetail: false,
    settledReasoningPreview: false,
    programCallsOpen: false
  },
  standard: {
    mode: "standard",
    foldCompletedTurns: true,
    stepGrouping: "collapsed",
    liveProcessDetail: true,
    settledReasoningPreview: true,
    programCallsOpen: false
  },
  detailed: {
    mode: "detailed",
    foldCompletedTurns: true,
    stepGrouping: "history",
    liveProcessDetail: true,
    settledReasoningPreview: true,
    programCallsOpen: false
  },
  verbose: {
    mode: "verbose",
    foldCompletedTurns: false,
    stepGrouping: "none",
    liveProcessDetail: false,
    settledReasoningPreview: true,
    programCallsOpen: true
  }
};
function withTiming(collapseTiming, foldedReplies, residentProcess = DEFAULT_RESIDENT_PROCESS) {
  return {
    compact: { ...POLICIES.compact, collapseTiming, foldedReplies, residentProcess },
    standard: { ...POLICIES.standard, collapseTiming, foldedReplies, residentProcess },
    detailed: { ...POLICIES.detailed, collapseTiming, foldedReplies, residentProcess },
    verbose: { ...POLICIES.verbose, collapseTiming, foldedReplies, residentProcess }
  };
}
var TIMING_POLICIES = {
  completion: { all: withTiming("completion", "all"), final: withTiming("completion", "final") },
  "next-input": { all: withTiming("next-input", "all"), final: withTiming("next-input", "final") }
};
function presentationPolicyFor(mode, collapseTiming = "completion", foldedReplies = DEFAULT_FOLDED_REPLIES, residentProcess = DEFAULT_RESIDENT_PROCESS) {
  const base = TIMING_POLICIES[collapseTiming][foldedReplies][mode];
  return base.residentProcess === residentProcess ? base : { ...base, residentProcess };
}
function derivePresentationPolicy(mode, collapseTiming, foldedReplies, residentProcess) {
  return {
    getSnapshot: () => presentationPolicyFor(mode.getSnapshot(), collapseTiming.getSnapshot(), foldedReplies.getSnapshot(), residentProcess?.getSnapshot() ?? DEFAULT_RESIDENT_PROCESS),
    subscribe: (listener) => {
      const unsubscribeMode = mode.subscribe(listener);
      const unsubscribeTiming = collapseTiming.subscribe(listener);
      const unsubscribeReplies = foldedReplies.subscribe(listener);
      const unsubscribeResident = residentProcess?.subscribe(listener);
      return () => {
        unsubscribeMode();
        unsubscribeTiming();
        unsubscribeReplies();
        unsubscribeResident?.();
      };
    }
  };
}

// source/ui-chat/client/settings/PreferenceRow.tsx
var import_react47 = require("react");
var import_client28 = require("@deepseek-ai/dsh-client-ui-primitives/client");

var PreferenceRow_default = { "row": "uic_4f514a19_row", "rowText": "uic_4f514a19_rowText", "title": "uic_4f514a19_title", "desc": "uic_4f514a19_desc", "selector": "uic_4f514a19_selector", "chevron": "uic_4f514a19_chevron" };

// source/ui-chat/client/settings/PreferenceRow.tsx
var import_jsx_runtime35 = require("react/jsx-runtime");
function PreferenceRow({ title, description, value, selectedLabel, options, onSelect }) {
  const [open, setOpen] = (0, import_react47.useState)(false);
  const selectorRef = (0, import_react47.useRef)(null);
  const closeMenu = (0, import_react47.useCallback)(() => {
    setOpen(false);
  }, []);
  const selectMode = (0, import_react47.useCallback)((id) => {
    selectorRef.current?.focus({ preventScroll: true });
    closeMenu();
    onSelect(id);
  }, [closeMenu, onSelect]);
  const selector = /* @__PURE__ */ (0, import_jsx_runtime35.jsxs)(
    "button",
    {
      ref: selectorRef,
      type: "button",
      className: PreferenceRow_default.selector,
      "aria-haspopup": "menu",
      "aria-expanded": open,
      onClick: () => {
        setOpen((value2) => !value2);
      },
      children: [
        selectedLabel,
        /* @__PURE__ */ (0, import_jsx_runtime35.jsx)(import_client28.IconChevronDownOutlineRegular, { className: PreferenceRow_default.chevron })
      ]
    }
  );
  return /* @__PURE__ */ (0, import_jsx_runtime35.jsxs)("div", { className: PreferenceRow_default.row, children: [
    /* @__PURE__ */ (0, import_jsx_runtime35.jsxs)("div", { className: PreferenceRow_default.rowText, children: [
      /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("div", { className: PreferenceRow_default.title, children: title }),
      /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("div", { className: PreferenceRow_default.desc, children: description })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime35.jsx)(
      import_client28.Menu,
      {
        open,
        onClose: closeMenu,
        items: options,
        selectedId: value,
        onSelect: selectMode,
        align: "end",
        portal: true,
        anchor: selector
      }
    )
  ] });
}

// source/ui-chat/client/settings/TranscriptViewRow.tsx
var import_jsx_runtime36 = require("react/jsx-runtime");
var LABELS = {
  compact: "settings.transcript.compact",
  standard: "settings.transcript.standard",
  detailed: "settings.transcript.detailed",
  verbose: "settings.transcript.verbose"
};
var COLLAPSE_LABELS = {
  completion: "settings.collapse.completion",
  "next-input": "settings.collapse.nextInput"
};
var FOLDED_REPLY_LABELS = {
  all: "settings.foldedReplies.all",
  final: "settings.foldedReplies.final"
};
var RESIDENT_LABELS = {
  resident: "settings.residentProcess.resident",
  extended: "settings.residentProcess.extended"
};
function TranscriptViewRow({
  useTranscriptView,
  setTranscriptView,
  useCollapseTiming,
  setCollapseTiming,
  useFoldedReplies,
  setFoldedReplies,
  useResidentProcess,
  setResidentProcess,
  t
}) {
  const mode = useTranscriptView((value) => value);
  const timing = useCollapseTiming((value) => value);
  const replies = useFoldedReplies((value) => value);
  const residentProcess = useResidentProcess((value) => value);
  const selectResident = (0, import_react48.useCallback)((value) => {
    setResidentProcess(value);
  }, [setResidentProcess]);
  const selectMode = (0, import_react48.useCallback)(
    (value) => {
      setTranscriptView(value);
    },
    [setTranscriptView]
  );
  const selectTiming = (0, import_react48.useCallback)(
    (value) => {
      setCollapseTiming(value);
    },
    [setCollapseTiming]
  );
  const selectReplies = (0, import_react48.useCallback)(
    (value) => {
      setFoldedReplies(value);
    },
    [setFoldedReplies]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime36.jsxs)(import_jsx_runtime36.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime36.jsx)(
      PreferenceRow,
      {
        title: t("settings.transcript.title"),
        description: t("settings.transcript.description"),
        value: mode,
        selectedLabel: t(LABELS[mode]),
        options: TRANSCRIPT_VIEW_MODES.map((id) => ({ id, label: t(LABELS[id]) })),
        onSelect: selectMode
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime36.jsx)(
      PreferenceRow,
      {
        title: t("settings.collapse.title"),
        description: t("settings.collapse.description"),
        value: timing,
        selectedLabel: t(COLLAPSE_LABELS[timing]),
        options: COLLAPSE_TIMINGS.map((id) => ({ id, label: t(COLLAPSE_LABELS[id]) })),
        onSelect: selectTiming
      }
    ),
    mode !== "verbose" && /* @__PURE__ */ (0, import_jsx_runtime36.jsx)(
      PreferenceRow,
      {
        title: t("settings.foldedReplies.title"),
        description: t("settings.foldedReplies.description"),
        value: replies,
        selectedLabel: t(FOLDED_REPLY_LABELS[replies]),
        options: FOLDED_REPLIES.map((id) => ({ id, label: t(FOLDED_REPLY_LABELS[id]) })),
        onSelect: selectReplies
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime36.jsx)(
      PreferenceRow,
      {
        title: t("settings.residentProcess.title"),
        description: t("settings.residentProcess.description"),
        value: residentProcess,
        selectedLabel: t(RESIDENT_LABELS[residentProcess]),
        options: RESIDENT_PROCESS_MODES.map((id) => ({ id, label: t(RESIDENT_LABELS[id]) })),
        onSelect: selectResident
      }
    )
  ] });
}

// source/ui-chat/client/transcript-view.ts
var import_dsh_client_store6 = require("@deepseek-ai/dsh-client-store");
var TranscriptViewPolicy = class {
  /**
   * @param host - durable Chat settings scope.
   * @param defaultMode - presentation used without an explicit saved mode.
   */
  constructor(host, defaultMode = DEFAULT_TRANSCRIPT_VIEW_MODE) {
    this.host = host;
    this.defaultMode = defaultMode;
    this.mode = (0, import_dsh_client_store6.createSnapshotStore)(defaultMode);
    this.unsubscribe = host.subscribe(() => {
      this.adopt();
    });
    this.adopt();
  }
  unsubscribe;
  /** Reactive current mode, including the client default before Host settings arrive. */
  mode;
  /** Reactive collapse timing, defaulting to completion until Host settings arrive. */
  collapseTiming = (0, import_dsh_client_store6.createSnapshotStore)(DEFAULT_COLLAPSE_TIMING);
  /** Reactive folded-reply choice, keeping every reply until Host settings arrive. */
  foldedReplies = (0, import_dsh_client_store6.createSnapshotStore)(DEFAULT_FOLDED_REPLIES);
  /** Reactive resident presentation scope, defaulting to resident turns only. */
  residentProcess = (0, import_dsh_client_store6.createSnapshotStore)(DEFAULT_RESIDENT_PROCESS);
  /** Release the accepted-value subscription. */
  dispose() {
    this.unsubscribe();
  }
  /**
   * Publish and persist one explicit user choice.
   * @param mode - Compact, Standard, Detailed, or Verbose work details.
   */
  setMode(mode) {
    if (this.mode.getSnapshot() === mode) return;
    this.mode.set(mode);
    void this.host.set(TRANSCRIPT_VIEW_FIELD, mode);
  }
  /**
   * Publish and persist collapse timing without changing the work-details mode.
   * @param timing - immediate completion folding or deferred folding at the next input.
   */
  setCollapseTiming(timing) {
    if (this.collapseTiming.getSnapshot() === timing) return;
    this.collapseTiming.set(timing);
    void this.host.set(COLLAPSE_TIMING_FIELD, timing);
  }
  /**
   * Publish and persist which Assistant replies stay visible in a folded Turn.
   * @param replies - every reply, or only the final answer.
   */
  setFoldedReplies(replies) {
    if (this.foldedReplies.getSnapshot() === replies) return;
    this.foldedReplies.set(replies);
    void this.host.set(FOLDED_REPLIES_FIELD, replies);
  }
  /** Publish and persist the two-level resident process scope. */
  setResidentProcess(mode) {
    if (this.residentProcess.getSnapshot() === mode) return;
    this.residentProcess.set(mode);
    void this.host.set(RESIDENT_PROCESS_FIELD, mode);
  }
  /** Adopt the latest accepted Host section without writing it back. */
  adopt() {
    const section = this.host.getSnapshot().value;
    if (section === void 0) return;
    const saved = section.transcriptView;
    const mode = saved === LEGACY_TRANSCRIPT_VIEW_MODE || saved === LEGACY_EXPANDED_TRANSCRIPT_VIEW_MODE ? "detailed" : saved ?? this.defaultMode;
    if (this.mode.getSnapshot() !== mode) this.mode.set(mode);
    const timing = section.collapseTiming ?? DEFAULT_COLLAPSE_TIMING;
    if (this.collapseTiming.getSnapshot() !== timing) this.collapseTiming.set(timing);
    const replies = section.foldedReplies ?? DEFAULT_FOLDED_REPLIES;
    if (this.foldedReplies.getSnapshot() !== replies) this.foldedReplies.set(replies);
    const resident = section.residentProcess ?? DEFAULT_RESIDENT_PROCESS;
    if (this.residentProcess.getSnapshot() !== resident) this.residentProcess.set(resident);
  }
};

// source/ui-chat/client/settings/LinkOpeningRow.tsx
var import_react49 = require("react");
var import_jsx_runtime37 = require("react/jsx-runtime");
function LinkOpeningRow({ useLinkOpening, useBrowserAvailable, setLinkOpening, t }) {
  const destination = useLinkOpening((value) => value);
  const browserAvailable = useBrowserAvailable((value) => value);
  const selectOpening = (0, import_react49.useCallback)((value) => {
    setLinkOpening(value);
  }, [setLinkOpening]);
  if (!browserAvailable) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime37.jsx)(
    PreferenceRow,
    {
      title: t("settings.links.title"),
      description: t("settings.links.description"),
      value: destination,
      selectedLabel: t(destination === "sidebar" ? "settings.links.sidebar" : "settings.links.newTab"),
      options: [
        { id: "sidebar", label: t("settings.links.sidebar") },
        { id: "new-tab", label: t("settings.links.newTab") }
      ],
      onSelect: selectOpening
    }
  );
}

// source/ui-chat/client/settings/PerformanceUsageRow.tsx
var import_react50 = require("react");
var import_jsx_runtime38 = require("react/jsx-runtime");
var OPTIONS = [
  { id: "compact", label: "settings.performance.compact" },
  { id: "detailed", label: "settings.performance.detailed" }
];
function PerformanceUsageRow({ usePerformanceUsage, setPerformanceUsage, t }) {
  const mode = usePerformanceUsage((value) => value);
  const selectMode = (0, import_react50.useCallback)(
    (value) => {
      setPerformanceUsage(value);
    },
    [setPerformanceUsage]
  );
  const selectedLabel = mode === "detailed" ? "settings.performance.detailed" : "settings.performance.compact";
  return /* @__PURE__ */ (0, import_jsx_runtime38.jsx)(
    PreferenceRow,
    {
      title: t("settings.performance.title"),
      description: t("settings.performance.description"),
      value: mode,
      selectedLabel: t(selectedLabel),
      options: OPTIONS.map((option) => ({ id: option.id, label: t(option.label) })),
      onSelect: selectMode
    }
  );
}

// source/ui-chat/client/performance-usage.ts
var import_dsh_client_store7 = require("@deepseek-ai/dsh-client-store");
var PerformanceUsagePolicy = class {
  /** @param host - Chat settings scope persisted through the Host. */
  constructor(host) {
    this.host = host;
    const adopt = () => {
      const accepted = host.getSnapshot().value?.performanceUsage;
      if (accepted !== void 0) this.mode.set(accepted);
    };
    this.unsubscribe = host.subscribe(adopt);
    adopt();
  }
  unsubscribe;
  /** Current choice, reconciled with accepted Host settings when available. */
  mode = (0, import_dsh_client_store7.createSnapshotStore)(DEFAULT_PERFORMANCE_USAGE);
  /** Release the accepted-value subscription. */
  dispose() {
    this.unsubscribe();
  }
  /**
   * Publish a choice immediately and queue its Host write.
   * @param mode - Statistics detail selected by the user.
   */
  setMode(mode) {
    if (mode === this.mode.getSnapshot()) return;
    this.mode.set(mode);
    void this.host.set("performanceUsage", mode);
  }
};

// source/ui-chat/client/chat/use-turn-data.ts
var import_react51 = require("react");
var EMPTY_SOURCE = {
  getSnapshot: () => void 0,
  subscribe: () => () => {
  }
};
function useTurnDataValue(data, key) {
  const source = data?.source(key) ?? EMPTY_SOURCE;
  return (0, import_react51.useSyncExternalStore)(source.subscribe, source.getSnapshot);
}

// source/ui-chat/client/chat/ResidentDrainNotice.tsx
var import_react52 = require("react");

var ResidentDrainNotice_default = { "notice": "uic_0b64d000_notice", "dot": "uic_0b64d000_dot", "text": "uic_0b64d000_text" };

// source/ui-chat/client/chat/ResidentDrainNotice.tsx
var import_jsx_runtime39 = require("react/jsx-runtime");
function ResidentDrainNotice({ residentDrain, t }) {
  const live = (0, import_react52.useSyncExternalStore)(residentDrain.subscribe, residentDrain.getSnapshot);
  if (live?.draining !== true) return null;
  const notice = t("resident.draining.notice");
  return /* @__PURE__ */ (0, import_jsx_runtime39.jsxs)(
    "div",
    {
      className: ResidentDrainNotice_default.notice,
      role: "status",
      "aria-live": "polite",
      "data-resident-draining": "true",
      "data-resident-drain-reason": typeof live.drainReason === "string" && live.drainReason !== "" ? live.drainReason : void 0,
      "data-resident-drain-requested-at": typeof live.drainRequestedAt === "number" ? String(live.drainRequestedAt) : void 0,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime39.jsx)("span", { className: ResidentDrainNotice_default.dot, "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime39.jsx)("span", { className: ResidentDrainNotice_default.text, children: notice })
      ]
    }
  );
}

// source/ui-chat/client/apply.ts
var CHAT_FLOW_INJECT = {
  hooks: {
    groupAction: (_standard, { motion }) => function useGroupAction(hidden, reveal) {
      return useFlowHidden(hidden, reveal, motion);
    },
    groupHeaderAction: (_standard, { motion }) => function useGroupHeaderAction(ref, hidden) {
      useMotionHidden(ref, hidden, motion);
    }
  }
};
function chatSettingsForm(ctx) {
  const current = ctx.configForms.get("turn-resident-ui-chat");
  const legacy = ctx.configForms.get("ui-chat");
  const describe = ctx.configForms.describe();
  const active = () => {
    const namespaces = describe.getSnapshot().view?.namespaces.map((view) => view.ns) ?? [];
    if (namespaces.includes("turn-resident-ui-chat")) return current;
    if (namespaces.includes("ui-chat")) return legacy;
    return current.getSnapshot().value !== void 0 ? current : legacy;
  };
  return {
    getSnapshot: () => active().getSnapshot(),
    subscribe: (listener) => {
      const stopCurrent = current.subscribe(listener);
      const stopLegacy = legacy.subscribe(listener);
      return () => {
        stopCurrent();
        stopLegacy();
      };
    },
    set: (field2, value) => active().set(field2, value)
  };
}
var CHAT_NODE_INJECT = {
  hooks: {
    turnData: (_standard, { turnData }) => function useTurnData(key) {
      return useTurnDataValue(turnData, key);
    },
    disclosure: (_standard, { disclosureReset }) => bindDisclosure(disclosureReset),
    groupAction: (_standard, { useGroupAction }) => useGroupAction,
    presentation: (_standard, { usePresentation }) => usePresentation
  }
};
var inject = [
  "slots",
  "sessions",
  "uiWorkspace",
  "uiSession",
  "uiConversation",
  "locale",
  "configForms",
  "connection",
  "remote",
  "remote:session",
  "sidebarRight",
  "fileDrag"
];
function apply(ctx) {
  const quotaNotice = (0, import_dsh_client_store8.createSnapshotStore)(null);
  let quotaNoticeSeq = 0;
  const RESIDENT_CONFIG_NAMESPACE = "turn-resident";
  const residentConfigForm = ctx.configForms.get(RESIDENT_CONFIG_NAMESPACE);
  const readResidentConfig = () => {
    const value = residentConfigForm.getSnapshot().value;
    return {
      globalLongTurnEnabled: value?.globalLongTurnEnabled !== false,
      // v0.0.8: subagent decision protocol is opt-in (default false).
      subagentDecisionProtocol: value?.subagentDecisionProtocol === true,
      // v0.1.2: auto-finish when the model is undecided is opt-in (default false).
      autoFinishWhenUndecided: value?.autoFinishWhenUndecided === true
    };
  };
  const residentGlobal = (0, import_dsh_client_store8.createSnapshotStore)(readResidentConfig());
  const residentSwitchStores = /* @__PURE__ */ new Map();
  const residentNodeStoreFor = (sessionId) => {
    try {
      const binding = ctx.sessions.binding(sessionId);
      if (binding === void 0) return void 0;
      return ctx.uiConversation.binding(binding).target("chat").getSnapshot()?.nodes;
    } catch {
      return void 0;
    }
  };
  const residentEffective = (entry) => entry.enabled.getSnapshot() && entry.mainSession.getSnapshot() && residentGlobal.getSnapshot().globalLongTurnEnabled;
  const syncResidentGate = (sessionId, entry) => {
    setResidentNodeGate(residentNodeStoreFor(sessionId), residentEffective(entry));
  };
  const applyResidentSwitchValue = (sessionId, enabled) => {
    const id = String(sessionId);
    const existing = residentSwitchStores.get(id);
    if (existing !== void 0) {
      existing.enabledEpoch += 1;
      existing.enabledInitialized = true;
      if (existing.enabled.getSnapshot() !== enabled) existing.enabled.set(enabled);
      syncResidentGate(sessionId, existing);
    } else {
      setResidentNodeGate(residentNodeStoreFor(sessionId), enabled && residentGlobal.getSnapshot().globalLongTurnEnabled);
    }
  };
  const parseLiveStatus = (value) => {
    const wait = value?.wait !== null && typeof value?.wait === "object" ? value.wait : {};
    const list = (...candidates) => {
      for (const candidate of candidates) {
        if (Array.isArray(candidate)) return candidate.filter((item) => typeof item === "string");
      }
      return [];
    };
    const firstString = (...candidates) => {
      for (const candidate of candidates) {
        if (typeof candidate === "string" && candidate !== "") return candidate;
      }
      return null;
    };
    const rawDeadline = [
      value?.waitDeadline,
      value?.deadline,
      value?.deadlineAt,
      value?.expiresAt,
      value?.timeoutAt,
      wait.deadline,
      wait.deadlineAt,
      wait.expiresAt,
      wait.timeoutAt
    ].find((candidate) => typeof candidate === "number" && Number.isFinite(candidate) || typeof candidate === "string" && candidate !== "");
    let waitDeadline = null;
    if (typeof rawDeadline === "number") waitDeadline = rawDeadline < 1e12 ? rawDeadline * 1e3 : rawDeadline;
    else if (typeof rawDeadline === "string") {
      const parsed = Date.parse(rawDeadline);
      if (Number.isFinite(parsed)) waitDeadline = parsed;
    }
    const pendingHolds = list(value?.pendingHolds, wait.pendingHolds);
    const boundExplicit = value?.boundSources !== void 0 || value?.boundHolds !== void 0 || value?.holds !== void 0 || wait.sources !== void 0 || wait.boundSources !== void 0 || wait.holds !== void 0;
    const boundSources = boundExplicit ? list(value?.boundSources, value?.boundHolds, value?.holds, wait.sources, wait.boundSources, wait.holds) : list(value?.pendingHolds, wait.pendingHolds);
    const mode = typeof value?.mode === "string" ? value.mode : "off";
    const turnAuto = value?.turnAuto === true || mode === "auto" || value?.phase === "waiting" || value?.waitMode !== void 0;
    const waitReason = firstString(value?.waitReason, value?.reason, value?.wait?.reason, value?.wait?.kind);
    const awaitUser = value?.awaitUser === true || wait.awaitUser === true || value?.awaitingUser === true || value?.waitMode === "await-user";
    const explicitWaiting = value?.waiting === true || wait.waiting === true || value?.parked === true || value?.phase === "waiting";
    const waiting = value?.waiting !== void 0 || wait.waiting !== void 0 ? value?.waiting === true || wait.waiting === true : explicitWaiting || mode === "auto" && pendingHolds.length > 0;
    const waitMode = firstString(value?.waitMode, wait.waitMode);
    const wake = value?.recentWake !== null && typeof value?.recentWake === "object" ? value.recentWake : null;
    const recentWake = wake === null ? firstString(value?.recentWake, wait.recentWake) : firstString(wake.label, wake.kind);
    const emptyWakeCount = Number.isFinite(value?.emptyWakeCount) ? Math.max(0, Number(value.emptyWakeCount)) : 0;
    const finishDetach = value?.finishDetach === true || wait.finishDetach === true;
    const finishOutcome = value?.finishOutcome === "complete" || value?.finishOutcome === "gate" ? value.finishOutcome : null;
    const finishReminderCount = Number.isFinite(value?.finishReminderCount) ? Math.max(0, Number(value.finishReminderCount)) : 0;
    const draining = value?.draining === true;
    const drainRequestedAt = typeof value?.drainRequestedAt === "number" && Number.isFinite(value.drainRequestedAt) ? value.drainRequestedAt < 1e12 ? value.drainRequestedAt * 1e3 : value.drainRequestedAt : null;
    const drainReason = firstString(value?.drainReason, wait.drainReason);
    const gracefulStopAvailable = typeof value?.gracefulStopAvailable === "boolean" ? value.gracefulStopAvailable : void 0;
    const drainOutcome = value?.drainOutcome === "summarized" || value?.drainOutcome === "forced" ? value.drainOutcome : null;
    const stopRequested = value?.stopRequested === true;
    const drainSummary = firstString(value?.drainSummary, wait.drainSummary);
    return {
      mode,
      pendingHolds,
      turnAuto,
      waiting,
      waitReason,
      boundSources,
      awaitUser,
      waitDeadline,
      waitMode,
      recentWake,
      emptyWakeCount,
      finishDetach,
      finishOutcome,
      finishReminderCount,
      draining,
      drainRequestedAt,
      drainReason,
      gracefulStopAvailable,
      drainOutcome,
      stopRequested,
      drainSummary
    };
  };
  const readResidentSwitch = async (sessionId) => {
    const id = String(sessionId);
    const entry = residentSwitchStores.get(id);
    const requestSeq = entry === void 0 ? 0 : ++entry.statusSeq;
    const epochBefore = entry?.enabledEpoch ?? 0;
    const hadInitialized = entry?.enabledInitialized === true;
    try {
      const result = await ctx.connection.rpc.call("/api", "turnResident/state", { args: { sessionId } });
      if (!result.ok) return;
      const raw = result.value;
      const value = raw?.value !== void 0 && typeof raw.value === "object" && raw.value !== null ? raw.value : raw;
      const current = residentSwitchStores.get(id);
      const latest = current !== void 0 && current.statusSeq === requestSeq;
      const enabledFresh = current !== void 0 && current === entry && !hadInitialized && current.enabledEpoch === epochBefore && latest;
      const enabled = typeof value?.enabled === "boolean" ? value.enabled : void 0;
      if (typeof enabled === "boolean" && enabledFresh) {
        if (!current.enabledInitialized) current.enabledInitialized = true;
        if (current.enabled.getSnapshot() !== enabled) current.enabled.set(enabled);
      }
      if (latest && current !== void 0 && typeof value?.mainSession === "boolean" && current.mainSession.getSnapshot() !== value.mainSession) {
        current.mainSession.set(value.mainSession);
      }
      if (latest && current !== void 0) syncResidentGate(sessionId, current);
      if (latest && value !== null && typeof value === "object") {
        const parsed = parseLiveStatus(value);
        current.live.set(parsed);
        setResidentLiveStatus(residentNodeStoreFor(sessionId), parsed);
      }
    } catch {
    }
  };
  const bindResidentSwitchSubscriptions = (sessionId, entry) => {
    const binding = ctx.sessions.binding(sessionId);
    if (entry.binding === binding) return;
    entry.stop?.();
    entry.stop = void 0;
    entry.binding = binding;
    if (binding === void 0) return;
    const stops = [];
    let stopped = false;
    const stopAll = () => {
      if (stopped) return;
      stopped = true;
      for (const stop of stops.splice(0)) {
        try {
          stop();
        } catch {
        }
      }
      if (entry.binding === binding) entry.binding = void 0;
      if (entry.stop === stopAll) entry.stop = void 0;
    };
    entry.stop = stopAll;
    stops.push(binding.eventSource.subscribe(() => {
      const { change } = binding.eventSource.getSnapshot();
      if (change.kind !== "append") return;
      for (const { event } of change.entries) {
        if (event.type !== "plugin:turn-resident/setting") continue;
        const value = event.data?.enabled;
        if (typeof value === "boolean") applyResidentSwitchValue(sessionId, value);
      }
    }));
    try {
      const chat = chatSource(binding);
      stops.push(chat.subscribe(() => {
        setResidentNodeGate(chat.getSnapshot().nodes, residentEffective(entry));
      }));
      setResidentNodeGate(chat.getSnapshot().nodes, residentEffective(entry));
    } catch {
    }
    const statusTimer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void readResidentSwitch(sessionId);
    }, 2500);
    stops.push(() => clearInterval(statusTimer));
    try {
      binding.ctx.effect(() => stopAll, "ui-chat: resident switch binding subscriptions");
    } catch {
    }
  };
  const ensureResidentSwitch = (sessionId) => {
    const id = String(sessionId);
    let entry = residentSwitchStores.get(id);
    if (entry === void 0) {
      entry = { enabled: (0, import_dsh_client_store8.createSnapshotStore)(true), mainSession: (0, import_dsh_client_store8.createSnapshotStore)(true), live: (0, import_dsh_client_store8.createSnapshotStore)(EMPTY_LIVE_STATUS), refresh: () => readResidentSwitch(sessionId), enabledEpoch: 0, enabledInitialized: false, statusSeq: 0 };
      residentSwitchStores.set(id, entry);
    }
    bindResidentSwitchSubscriptions(sessionId, entry);
    return entry;
  };
  const activateResidentSwitch = (sessionId) => {
    const entry = ensureResidentSwitch(sessionId);
    syncResidentGate(sessionId, entry);
    void entry.refresh();
  };
  const setResidentSwitchEnabled = async (sessionId, enabled) => {
    const result = await ctx.connection.rpc.call("/api", "turnResident/setEnabled", { args: { sessionId, enabled } });
    if (!result.ok) throw new Error(result.error?.message ?? "turnResident/setEnabled failed");
    const value = result.value;
    if (value?.ok === false || value?.value?.ok === false) {
      throw new Error(String(value?.reason ?? value?.value?.reason ?? "turnResident/setEnabled rejected"));
    }
    const next = typeof value?.enabled === "boolean" ? value.enabled : typeof value?.value?.enabled === "boolean" ? value.value.enabled : enabled;
    applyResidentSwitchValue(sessionId, next);
  };
  const setEntryLive = (sessionId, entry, next) => {
    entry.live.set(next);
    setResidentLiveStatus(residentNodeStoreFor(sessionId), next);
  };
  const callResidentStop = async (sessionId, mode) => {
    try {
      const result = await ctx.connection.rpc.call("/api", "turnResident/stop", { args: { sessionId, mode } });
      if (!result.ok) return null;
      const raw = result.value;
      const value = raw?.value !== void 0 && raw?.value !== null && typeof raw.value === "object" && typeof raw?.accepted !== "boolean" ? raw.value : raw;
      return value !== null && typeof value === "object" && typeof value.accepted === "boolean" ? value : null;
    } catch {
      return null;
    }
  };
  let stopWrapperInstalled = false;
  const installResidentStopWrapper = () => {
    if (stopWrapperInstalled) return;
    const remote = ctx.remote;
    const service = remote?.session;
    if (service === void 0 || service === null || typeof service.cancel !== "function") return;
    const descriptor = Object.getOwnPropertyDescriptor(service, "cancel");
    if (descriptor !== void 0 && descriptor.configurable === false) return;
    const original = service.cancel.bind(service);
    const wrapper = async (request) => {
      const sessionId = String(request?.sessionId ?? "");
      const entry = residentSwitchStores.get(sessionId);
      if (entry === void 0) return original(request);
      const live = entry.live.getSnapshot();
      const effective = entry.enabled.getSnapshot() && entry.mainSession.getSnapshot() && residentGlobal.getSnapshot().globalLongTurnEnabled;
      if (live.draining === true) {
        const forced = await callResidentStop(sessionId, "force");
        if (forced?.accepted === true) {
          setEntryLive(sessionId, entry, { ...live, draining: false, drainOutcome: "forced", stopRequested: true, drainRequestedAt: null });
          return { ok: true, value: { accepted: true } };
        }
        return original(request);
      }
      const graceEligible = effective && (live.gracefulStopAvailable === true || live.gracefulStopAvailable === void 0 && (live.mode === "auto" || live.turnAuto || live.waiting));
      if (graceEligible) {
        const graceful = await callResidentStop(sessionId, "graceful");
        if (graceful?.accepted === true) {
          setEntryLive(sessionId, entry, {
            ...live,
            draining: true,
            drainReason: "user",
            drainRequestedAt: Date.now(),
            stopRequested: true,
            drainOutcome: null
          });
          return { ok: true, value: { accepted: true } };
        }
      }
      return original(request);
    };
    try {
      Object.defineProperty(service, "cancel", { configurable: true, enumerable: true, writable: true, value: wrapper });
      stopWrapperInstalled = true;
      ctx.effect(() => () => {
        try {
          if (descriptor !== void 0) Object.defineProperty(service, "cancel", descriptor);
          else Reflect.deleteProperty(service, "cancel");
        } catch {
        }
        stopWrapperInstalled = false;
      }, "ui-chat: resident graceful stop wrapper");
    } catch {
    }
  };
  installResidentStopWrapper();
  ctx.effect(() => () => {
    for (const entry of residentSwitchStores.values()) entry.stop?.();
    residentSwitchStores.clear();
  }, "ui-chat: resident session switch subscriptions");
  const quotaNoticeHolds = /* @__PURE__ */ new Set();
  const chatSources = /* @__PURE__ */ new WeakMap();
  const quotaSubscriptions = /* @__PURE__ */ new Set();
  ctx.effect(() => async () => {
    await Promise.all([...quotaSubscriptions].map((dispose) => dispose()));
  }, "ui-chat: live quota notices");
  const chatSource = (binding) => {
    let source = chatSources.get(binding);
    if (source === void 0) {
      const dispose = binding.ctx.effect(() => {
        const retainInfo = ctx.sessions.retainInfo(binding.sessionId);
        const retained = () => ctx.sessions.binding(binding.sessionId) === binding && (retainInfo.getSnapshot().retainedFacets?.conversation ?? 0) > 0;
        let stopEvents;
        const follow = () => {
          if (!retained()) {
            stopEvents?.();
            stopEvents = void 0;
            return;
          }
          stopEvents ??= binding.eventSource.subscribe(() => {
            if (!retained()) return;
            const { change } = binding.eventSource.getSnapshot();
            if (change.kind !== "append") return;
            for (const { event } of change.entries) {
              if (event.type !== "turn/end" || event.data.reason.kind !== "error") continue;
              const { code } = event.data.reason.error;
              if (quotaNoticeHolds.size > 0 || code !== "QUOTA" && code !== "ACCOUNT_QUOTA") continue;
              quotaNotice.set({ code, seq: ++quotaNoticeSeq });
            }
          });
        };
        const stopRetained = retainInfo.subscribe(follow);
        follow();
        return () => {
          stopRetained();
          stopEvents?.();
          chatSources.delete(binding);
          quotaSubscriptions.delete(dispose);
        };
      }, "ui-chat: Provider binding quota notices");
      quotaSubscriptions.add(dispose);
      const target = ctx.uiConversation.binding(binding).target("chat");
      source = {
        getSnapshot: () => target.getSnapshot() ?? EMPTY_CHAT_SNAPSHOT,
        subscribe: (listener) => target.subscribe(listener)
      };
      chatSources.set(binding, source);
    }
    return source;
  };
  registerConversationNodes(ctx);
  ctx.uiSession.provide({
    hooks: ["chat"],
    resolve: (binding) => ({ hooks: { chat: chatSource(binding) } })
  });
  ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), "ui-chat: dictionaries");
  const t = ctx.locale.bind(NS);
  const chatStore = createChatStore();
  const chatScrollPositions = /* @__PURE__ */ new Map();
  const chatSettings = chatSettingsForm(ctx);
  const linkOpening = (0, import_dsh_client_store8.createSnapshotStore)(chatSettings.getSnapshot().value?.linkOpening ?? DEFAULT_LINK_OPENING);
  ctx.effect(() => chatSettings.subscribe(() => {
    const accepted = chatSettings.getSnapshot().value?.linkOpening;
    if (accepted !== void 0) linkOpening.set(accepted);
  }));
  ctx.effect(() => residentConfigForm.subscribe(() => {
    const next = readResidentConfig();
    const prev = residentGlobal.getSnapshot();
    if (prev.globalLongTurnEnabled === next.globalLongTurnEnabled && prev.subagentDecisionProtocol === next.subagentDecisionProtocol && prev.autoFinishWhenUndecided === next.autoFinishWhenUndecided) return;
    residentGlobal.set(next);
    if (prev.globalLongTurnEnabled !== next.globalLongTurnEnabled) {
      for (const [id, entry] of residentSwitchStores) {
        syncResidentGate(id, entry);
        void entry.refresh();
      }
    }
  }), "ui-chat: resident global config");
  ctx.effect(() => ctx.configForms.whileServed([RESIDENT_CONFIG_NAMESPACE], () => {
    const settings = {
      getSnapshot: () => residentConfigForm.getSnapshot(),
      subscribe: (listener) => residentConfigForm.subscribe(listener),
      set: (field2, value) => residentConfigForm.set(field2, value)
    };
    const inject2 = () => ({ residentSettings: settings });
    const disposeBundle = ctx.slots.register({
      name: "plugins.bundle.config",
      key: "dsh-longer-turn",
      locale: NS,
      inject: inject2
    }, ResidentSettings);
    const disposeSection = ctx.slots.register({
      name: "settings.section",
      id: "dsh-longer-turn",
      order: 95,
      label: () => t("resident.settings.title"),
      locale: NS,
      inject: inject2
    }, ResidentSettings);
    return () => {
      disposeBundle();
      disposeSection();
    };
  }), "ui-chat: resident settings page");
  ctx.inject(["sidebarRightTabs"], (scope) => {
    const tabs = scope.sidebarRightTabs;
    const browserAvailable = {
      getSnapshot: () => tabs.get("browser") !== void 0,
      subscribe: (listener) => tabs.subscribe(listener)
    };
    scope.slots.inject("settings.general.group.interaction.item", () => scope.slots.register({
      name: "settings.general.group.interaction.item",
      id: "link-opening",
      order: 10,
      locale: NS,
      inject: () => ({
        hooks: { linkOpening, browserAvailable },
        setLinkOpening: (destination) => {
          linkOpening.set(destination);
          void chatSettings.set("linkOpening", destination).catch((_error) => {
          });
        }
      })
    }, LinkOpeningRow));
  });
  const transcriptView = new TranscriptViewPolicy(chatSettings, "dshDesktop" in globalThis ? "standard" : DEFAULT_TRANSCRIPT_VIEW_MODE);
  const presentation = derivePresentationPolicy(transcriptView.mode, transcriptView.collapseTiming, transcriptView.foldedReplies, transcriptView.residentProcess);
  const performancePolicy = new PerformanceUsagePolicy(chatSettings);
  ctx.effect(() => () => {
    transcriptView.dispose();
    performancePolicy.dispose();
  });
  const performanceUsage = performancePolicy.mode;
  registerChatNodeRenderers(ctx, performanceUsage);
  ctx.slots.registerFactory({
    name: "conversation.chat.user.content",
    scope: "session",
    locale: NS,
    children: { "conversation.chat.user.images": { kind: "single", scope: "session" } }
  }, UserContent);
  ctx.slots.inject("settings.general.group.display.item", () => ctx.slots.register({
    name: "settings.general.group.display.item",
    id: "performance-usage",
    order: 30,
    locale: NS,
    inject: () => ({
      hooks: { performanceUsage },
      setPerformanceUsage: (mode) => {
        performancePolicy.setMode(mode);
      }
    })
  }, PerformanceUsageRow));
  ctx.slots.inject("settings.general.group.display.item", () => ctx.slots.register({
    name: "settings.general.group.display.item",
    id: "transcript-view",
    order: 12,
    locale: NS,
    inject: () => ({
      hooks: {
        transcriptView: transcriptView.mode,
        collapseTiming: transcriptView.collapseTiming,
        foldedReplies: transcriptView.foldedReplies,
        residentProcess: transcriptView.residentProcess
      },
      setTranscriptView: (mode) => {
        transcriptView.setMode(mode);
      },
      setCollapseTiming: (timing) => {
        transcriptView.setCollapseTiming(timing);
      },
      setFoldedReplies: (replies) => {
        transcriptView.setFoldedReplies(replies);
      },
      setResidentProcess: (mode) => {
        transcriptView.setResidentProcess(mode);
      }
    })
  }, TranscriptViewRow));
  const connectionState = ctx.get("connection").state;
  const nodeSources = (binding) => {
    const chat = chatSource(binding);
    const conversation = ctx.uiConversation.binding(binding);
    return {
      keyedHooks: {
        chatNode: (key) => chat.getSnapshot().nodes.source(key),
        chatNodeBottom: (key) => chat.getSnapshot().nodes.bottomSource(key),
        chatNodeProcess: (key) => chat.getSnapshot().nodes.processSource(key),
        chatGroup: (key) => conversation.snapshot.getSnapshot().views.grouped("chat")?.groupSource(key)
      }
    };
  };
  ctx.slots.inject("conversation.chat.flow", () => ctx.slots.register({
    name: "conversation.chat.flow",
    locale: NS,
    store: chatStore,
    children: {
      "conversation.chat.node": { kind: "keyed", scope: "session", inject: CHAT_NODE_INJECT }
    },
    inject: (sessionId) => {
      const binding = ctx.sessions.binding(sessionId);
      if (binding === void 0) throw new Error(`ui-chat: unknown session "${sessionId}"`);
      activateResidentSwitch(sessionId);
      return { ...nodeSources(binding), hooks: { presentation, connectionState } };
    }
  }, ChatFlow));
  ctx.slots.inject("conversation.view", () => {
    const disposeView = ctx.slots.register({
      name: "conversation.view",
      id: "chat",
      order: 0,
      label: () => t("view.chat"),
      locale: NS,
      children: {
        "conversation.chat.flow": { kind: "single", scope: "session", inject: CHAT_FLOW_INJECT },
        "conversation.chat.text-interaction": { kind: "keyed", scope: "session" },
        "conversation.chat.markdown.fence": { kind: "hoc", scope: "session" },
        "conversation.chat.aside": { kind: "single", scope: "session" }
      },
      store: chatStore,
      inject: (sessionId) => {
        const binding = ctx.sessions.binding(sessionId);
        if (binding === void 0) throw new Error(`ui-chat: unknown session "${sessionId}"`);
        activateResidentSwitch(sessionId);
        const session = binding.session;
        const chat = chatSource(binding);
        return {
          ...nodeSources(binding),
          fileDrag: ctx.fileDrag.actions,
          hooks: { presentation, interactionIds: ctx.uiConversation.interactions },
          dispatchInteraction: (gesture) => ctx.uiConversation.interactions.dispatch(sessionId, gesture),
          // Resolve relative paths against the Session directory at click time. The absolute address
          // keeps the tab stable after directory changes. Pass line numbers separately so navigation
          // reuses the tab.
          openFile: async (path, options) => {
            const host = sessionExecutionHost(ctx, sessionId);
            const directory = host?.cwd ?? session.workingDirectory();
            const url = fileAddressFor(sessionId, directory, path, host?.id);
            if (options?.line === void 0) ctx.sidebarRight.openResource(url);
            else ctx.sidebarRight.openResource(url, { params: { line: options.line } });
            await Promise.resolve();
          },
          resolveFilePath: sessionFilePath(ctx, sessionId),
          openExternalLink: (url) => {
            if (linkOpening.getSnapshot() === "sidebar" && ctx.get("sidebarRightTabs")?.get("browser") !== void 0) {
              ctx.sidebarRight.openTab("browser", { params: { url } });
            } else {
              window.open(url, "_blank", "noopener,noreferrer");
            }
          },
          loadOlder: () => {
            void session.loadOlder({ deferConsumption: true });
          },
          consumeOlder: () => session.consumeOlder(),
          loadThrough: (seq) => session.loadThrough(seq),
          loadImage: Object.assign(
            (attachment) => ctx.uiConversation.imageUrl(sessionId, attachment),
            { peek: (attachment) => ctx.uiConversation.peekImageUrl(sessionId, attachment) }
          ),
          chatScroll: {
            save: (position) => {
              if (position === null) chatScrollPositions.delete(sessionId);
              else chatScrollPositions.set(sessionId, position);
            },
            read: () => chatScrollPositions.get(sessionId) ?? null
          },
          forkAt: (seq) => {
            const turn = [...chat.getSnapshot().timeline.turns.values()].find((turn2) => turn2.end?.seq === seq);
            const messageId = turn?.data.get("turn-tail")?.closing?.finalNode.messageId;
            ctx.uiWorkspace.forkSession(sessionId, (childId) => {
              ctx.get("productAnalytics")?.track("branch_session_click", { session_id: childId, parent_session_id: sessionId, ...messageId === void 0 ? {} : { parent_message_id: messageId }, click_position: "footer" });
            }, { atSeq: seq }).then((childId) => {
              ctx.uiWorkspace.openSession(childId);
            }).catch(() => {
            });
          }
        };
      }
    }, ChatView);
    return disposeView;
  });
  registerFenceLayers(ctx);
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "chat.quota-notice",
    locale: NS,
    children: { "shell.quota-notice": { kind: "chain", scope: "root" } },
    inject: () => ({
      hooks: { notice: quotaNotice },
      dismissNotice: () => {
        quotaNoticeHolds.clear();
        quotaNotice.set(null);
      },
      keepNoticeOpen: () => {
        if (quotaNotice.getSnapshot() === null) return () => {
        };
        const token = Symbol("ui-chat quota notice hold");
        quotaNoticeHolds.add(token);
        return () => {
          quotaNoticeHolds.delete(token);
        };
      }
    })
  }, QuotaNoticeHost));
  const statPillInject = () => ({ hooks: { performanceUsage } });
  ctx.slots.inject("conversation.composer.dock", function* () {
    yield ctx.slots.register({
      name: "conversation.composer.dock",
      id: "activity",
      order: 0,
      locale: NS,
      inject: statPillInject
    }, ActivityPill);
    yield ctx.slots.register({
      name: "conversation.composer.dock",
      id: "usage",
      order: 1,
      locale: NS,
      inject: statPillInject
    }, UsagePill);
  });
  ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
    name: "conversation.input.right",
    id: "resident-switch",
    order: 0,
    locale: NS,
    inject: (sessionId) => {
      const entry = ensureResidentSwitch(sessionId);
      return {
        residentSwitch: {
          enabled: entry.enabled,
          mainSession: entry.mainSession,
          globalEnabled: residentGlobal,
          setEnabled: (enabled) => setResidentSwitchEnabled(sessionId, enabled)
        }
      };
    }
  }, ResidentSessionSwitch));
  ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
    name: "conversation.input.dock",
    id: "resident-drain",
    order: 5,
    locale: NS,
    inject: (sessionId) => {
      const entry = ensureResidentSwitch(sessionId);
      return { residentDrain: entry.live };
    }
  }, ResidentDrainNotice));
  ctx.slots.inject("conversation.approval.detail", () => ctx.slots.register({ name: "conversation.approval.detail" }, ApprovalCommand));
}
;return module.exports},meta:()=>({stylesheets:{"src/client/chat/AssistantMarkdown.module.css":{text:context=>".uic_c37a53db_root{display:flex;flex-direction:column;font-size:var(--dsh-content-font-size, 14px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));color:var(--dsw-alias-label-primary)}.uic_c37a53db_body{--dsh-assistant-block-gap: 16px;display:flex;flex-direction:column;gap:var(--dsh-assistant-block-gap)}[data-chat-group-part=reasoning] .uic_c37a53db_body{--dsh-assistant-block-gap: 4px}.uic_c37a53db_body>:where(:not(.uic_c37a53db_reasoning)) .uic_c37a53db_md-table-wide{overflow-x:auto;padding-bottom:0}.uic_c37a53db_body>:where(:not(.uic_c37a53db_reasoning)) .uic_c37a53db_md-table-wide>table{width:auto;max-width:none}.uic_c37a53db_body>:where(:not(.uic_c37a53db_reasoning)) .uic_c37a53db_md-table-wide>table th:last-child{padding-right:0}.uic_c37a53db_body>[data-turn-process-inline][hidden],.uic_c37a53db_body>.uic_c37a53db_reasoning:empty{margin-bottom:calc(-1 * var(--dsh-assistant-block-gap))}.uic_c37a53db_stopped{align-self:flex-start;padding:0 6px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:18px}.uic_c37a53db_actions{margin-top:16px;margin-left:-6px}"},"src/client/chat/ChatGroupSeat.module.css":{text:context=>".uic_fb0a3e15_root{min-width:0}.uic_fb0a3e15_title{display:flex;max-width:100%;align-items:center;gap:6px;padding:0;border:0;background:none;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:var(--dsh-content-font-size, 14px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-align:left;cursor:pointer;-webkit-user-select:none;user-select:none;transition:color .1s ease}@media(hover:hover){.uic_fb0a3e15_title:hover{color:var(--dsw-alias-label-secondary)}}.uic_fb0a3e15_leading{position:relative;flex:none;display:inline-flex;align-items:center;justify-content:center;width:calc(16px + var(--dsh-content-font-delta, 0px));height:calc(16px + var(--dsh-content-font-delta, 0px));color:inherit}.uic_fb0a3e15_leading svg{width:calc(14px + var(--dsh-content-font-delta, 0px));height:calc(14px + var(--dsh-content-font-delta, 0px))}.uic_fb0a3e15_leading svg[width=\"16\"]{width:calc(16px + var(--dsh-content-font-delta, 0px));height:calc(16px + var(--dsh-content-font-delta, 0px))}.uic_fb0a3e15_activityIcon,.uic_fb0a3e15_chevron{position:absolute;inset:0;display:inline-flex;align-items:center;justify-content:center;transition:opacity .1s ease}.uic_fb0a3e15_activityIcon{opacity:1}.uic_fb0a3e15_chevron{opacity:0}.uic_fb0a3e15_title:focus-visible .uic_fb0a3e15_activityIcon{opacity:0}@media(hover:hover){.uic_fb0a3e15_title:hover .uic_fb0a3e15_activityIcon{opacity:0}}.uic_fb0a3e15_title:focus-visible .uic_fb0a3e15_chevron{opacity:1}@media(hover:hover){.uic_fb0a3e15_title:hover .uic_fb0a3e15_chevron{opacity:1}}.uic_fb0a3e15_title[aria-expanded=true] .uic_fb0a3e15_activityIcon{opacity:0}.uic_fb0a3e15_title[aria-expanded=true] .uic_fb0a3e15_chevron{opacity:1}.uic_fb0a3e15_title[aria-expanded=true]{padding-bottom:8px}.uic_fb0a3e15_body{max-height:min(400px,50vh);overflow-y:auto;overscroll-behavior-y:auto;scrollbar-gutter:stable}.uic_fb0a3e15_label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.uic_fb0a3e15_fadeTop{mask-image:linear-gradient(to bottom,transparent 0,#000 24px,#000 100%)}.uic_fb0a3e15_fadeBottom{mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 24px),transparent 100%)}.uic_fb0a3e15_fadeTop.fadeBottom{mask-image:linear-gradient(to bottom,transparent 0,#000 24px,#000 calc(100% - 24px),transparent 100%)}@media(prefers-reduced-motion:reduce){.uic_fb0a3e15_title,.uic_fb0a3e15_activityIcon,.uic_fb0a3e15_chevron{transition:none}}.uic_fb0a3e15_content{display:flex;flex-direction:column}.uic_fb0a3e15_content>*{flex-shrink:0}.uic_fb0a3e15_content>:not([hidden]):not(:empty)~[data-chat-flow-key]:not([hidden]):not(:empty){margin-top:4px}.uic_fb0a3e15_expandedBody{max-height:none;overflow:visible;scrollbar-gutter:auto}[data-chat-motion] .uic_fb0a3e15_content>[data-chat-flow-key]:not([data-chat-motion]){transition:margin-top .16s cubic-bezier(.4,0,.2,1)}@media(prefers-reduced-motion:reduce){[data-chat-motion] .uic_fb0a3e15_content>[data-chat-flow-key]:not([data-chat-motion]){transition:none}}"},"src/client/chat/ChatView.module.css":{text:context=>".uic_fc09df10_frame{position:relative;display:flex;flex-direction:column;min-height:0;flex:1 1 auto;container-type:inline-size}.uic_fc09df10_root{position:relative;display:flex;flex-direction:column;min-height:0;flex:1 1 auto;overflow-x:visible;overflow-y:clip;--dsh-composer-height: initial;--dsh-conversation-viewport-height: initial;--dsh-chat-end-inset: initial}.uic_fc09df10_scroll{flex:1 1 auto;min-height:0;overflow-x:clip;overflow-y:auto;padding:16px calc(var(--dsh-composer-side-clearance) + 16px)}.uic_fc09df10_scroll{overscroll-behavior-y:none}.uic_fc09df10_scroll:focus{outline:none}.uic_fc09df10_root[data-chat-following-tail] .uic_fc09df10_scroll{overflow-anchor:none}.uic_fc09df10_frame:is([data-conversation-scroll] *),.uic_fc09df10_root:is([data-conversation-scroll] *){flex:0 0 auto;min-height:auto;height:auto}.uic_fc09df10_scroll:is([data-conversation-scroll] *){overflow-x:clip;overflow-y:visible;flex:0 0 auto;min-height:auto}.uic_fc09df10_column{position:relative;max-width:var(--dsh-chat-content-width);width:100%;margin:0 auto;display:flex;flex-direction:column}.uic_fc09df10_column>*{--dsh-chat-content-width: initial;--dsh-composer-card-max-width: initial}@property --dsh-chat-flow-gap{syntax: \"<length>\"; inherits: false; initial-value: 4px;}:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>*{margin-top:var(--dsh-chat-flow-gap, 4px)}:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>:is([hidden],[data-chat-empty]){margin-top:0}.uic_fc09df10_column>:first-child,.uic_fc09df10_column>[data-slot=\"conversation.chat.flow\"]:not(.uic_fc09df10_older+*)>:first-child{margin-top:0}.uic_fc09df10_column>[data-slot=\"conversation.chat.flow\"]:not(.uic_fc09df10_older+*)>:is([hidden],[data-chat-empty]):first-child+:is([data-chat-flow-key],[data-submission-echo],[data-pending-steering],.uic_fc09df10_running){margin-top:0}.uic_fc09df10_flowItem[data-chat-group-part=response]{--dsh-chat-flow-gap: 12px}:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-group-part=response]:not([hidden]):not(:empty)+[data-chat-flow-key]:not([data-chat-steering-batch]),:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-group-part=response]:not([hidden]):not(:empty)+:is([data-submission-echo],[data-pending-steering]){--dsh-chat-flow-gap: 12px}.uic_fc09df10_flowItem[data-chat-flow-kind=question-reply],:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>:is([data-chat-group-key],.uic_fc09df10_flowItem:is([data-chat-flow-kind=compaction],[data-chat-flow-kind=manual-compaction],[data-chat-flow-kind=command],[data-chat-flow-kind=context],[data-chat-flow-kind=model-retry],[data-chat-flow-kind=turn-error],[data-chat-flow-kind=turn-max-tokens])):not([hidden])+.uic_fc09df10_flowItem[data-chat-flow-kind=user]{--dsh-chat-flow-gap: 12px}:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>:is([data-chat-flow-kind=user],[data-chat-flow-kind=steering],[data-chat-flow-kind=question-reply])+.uic_fc09df10_flowItem[data-chat-flow-kind=question-reply],:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>:is([data-chat-flow-kind=user],[data-chat-flow-kind=steering],[data-chat-flow-kind=question-reply])+[hidden]+.uic_fc09df10_flowItem[data-chat-flow-kind=question-reply],:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-flow-kind=question-reply]+.uic_fc09df10_flowItem[data-chat-group-part=response],:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-flow-kind=question-reply]+[hidden]+.uic_fc09df10_flowItem[data-chat-group-part=response]{--dsh-chat-flow-gap: 4px}.uic_fc09df10_flowItem{min-width:0}.uic_fc09df10_turnSpacer{height:0}.uic_fc09df10_column[data-chat-motion]>:not([data-chat-motion]),.uic_fc09df10_column[data-chat-motion]>[data-slot=\"conversation.chat.flow\"]>:not([data-chat-motion]){transition:margin-top .16s cubic-bezier(.4,0,.2,1)}.uic_fc09df10_column[data-input-fold]>:not([data-chat-motion]),.uic_fc09df10_column[data-input-fold]>[data-slot=\"conversation.chat.flow\"]>:not([data-chat-motion]){transition:none}.uic_fc09df10_column[data-chat-motion]>[data-chat-flow-kind=turn-process],.uic_fc09df10_column[data-chat-motion]>[data-slot=\"conversation.chat.flow\"]>[data-chat-flow-kind=turn-process]{transition:none}@media(prefers-reduced-motion:reduce){.uic_fc09df10_column[data-chat-motion]>:not([data-chat-motion]),.uic_fc09df10_column[data-chat-motion]>[data-slot=\"conversation.chat.flow\"]>:not([data-chat-motion]){transition:none}}.uic_fc09df10_flowItem[data-chat-flow-kind=turn-process],:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-flow-kind=turn-process]+[data-chat-flow-key]:not([hidden]):not([data-chat-steering-batch]),:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-flow-kind=turn-process]:not([data-chat-empty])+:is([data-submission-echo],[data-pending-steering]){--dsh-chat-flow-gap: 16px}:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>.uic_fc09df10_flowItem[data-chat-steering-batch=start]{--dsh-chat-flow-gap: calc(44px + var(--dsh-content-font-delta, 0px))}.uic_fc09df10_running+[data-pending-steering]{--dsh-chat-flow-gap: 0px}.uic_fc09df10_flowItem[data-chat-flow-kind=turn-tail]+.uic_fc09df10_running{display:none}@media(prefers-reduced-motion:no-preference){:where(.uic_fc09df10_column>[data-slot=\"conversation.chat.flow\"]>.uic_fc09df10_flowItem[data-chat-flow-kind=steering])+.uic_fc09df10_running{animation:running-enters-slot .14s cubic-bezier(.2,.8,.2,1)}.uic_fc09df10_column[data-input-fold] .uic_fc09df10_running{animation-duration:0s}}@keyframes running-enters-slot{0%{opacity:0;translate:0 calc(-44px - var(--dsh-content-font-delta, 0px))}40%{opacity:1}}.uic_fc09df10_flowItem[data-chat-empty]{height:0}.uic_fc09df10_callRow{border-radius:var(--dsw-radius-sm)}.uic_fc09df10_hint{color:var(--dsw-alias-label-tertiary);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(18px + var(--dsh-content-font-delta-secondary, 0px))}.uic_fc09df10_running{position:relative;display:flex;flex-direction:column;align-items:flex-start;--dsh-chat-flow-gap: 12px;--dsw-alias-label-shimmer: var(--dsw-alias-label-deep-diving-shimmer);color:var(--dsw-alias-label-deep-diving);font-size:calc(var(--dsh-content-font-size, 14px) - 2px);line-height:calc(22px + var(--dsh-content-font-delta, 0px));-webkit-user-select:none;user-select:none}.uic_fc09df10_running[data-holding]{visibility:hidden;opacity:0}:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-flow-key]:not([data-chat-flow-kind=user],[data-chat-flow-kind=steering],[data-chat-flow-kind=turn-trigger],[hidden],[data-chat-empty])+.uic_fc09df10_running>.uic_fc09df10_runningDivider,:is(.uic_fc09df10_column,[data-slot=\"conversation.chat.flow\"])>[data-chat-flow-key]:not([data-chat-flow-kind=user],[data-chat-flow-kind=steering],[data-chat-flow-kind=turn-trigger],[hidden],[data-chat-empty])+:is([hidden],[data-chat-empty])+.uic_fc09df10_running>.uic_fc09df10_runningDivider{opacity:1}.uic_fc09df10_runningDivider{position:absolute;top:-4px;left:0;right:0;height:.5px;background:color-mix(in srgb,var(--dsw-alias-border-l1) 75%,var(--dsw-alias-border-l2));opacity:0;pointer-events:none}@media(prefers-reduced-motion:no-preference){.uic_fc09df10_runningDivider{transition:opacity .16s ease}}.uic_fc09df10_runningContent{display:inline-flex;align-items:center;min-width:0;gap:6px;margin-top:4px;height:calc(28px + var(--dsh-content-font-delta, 0px))}.uic_fc09df10_runningText{min-width:0;font-variant-numeric:tabular-nums}.uic_fc09df10_runningIcon{position:relative;display:inline-flex;flex:none;width:calc(14px + var(--dsh-content-font-delta, 0px));height:calc(14px + var(--dsh-content-font-delta, 0px));contain:strict;overflow:hidden}.uic_fc09df10_runningWhaleAnimated{display:none;position:absolute;inset:0}.uic_fc09df10_runningWhaleStill{display:initial}@supports (mask-mode: alpha) and (mask-image: url()){@media(prefers-reduced-motion:no-preference)and (forced-colors:none){.uic_fc09df10_runningWhaleAnimated{display:block;background:currentColor;mask:url("+"url("+context.asset("plugins/@deepseek-ai/dsh-client-ui-chat/assets/running-whale%402x-06738fa29b2f.png")+")"+") center / 100% 100% no-repeat;mask-mode:alpha;will-change:transform}.uic_fc09df10_runningWhaleStill{display:none}}}.uic_fc09df10_openError{color:var(--dsw-alias-state-error-primary);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(18px + var(--dsh-content-font-delta-secondary, 0px))}.uic_fc09df10_older{overflow-anchor:none;display:flex;justify-content:center}.uic_fc09df10_older button{display:grid;line-height:18px;white-space:nowrap;border:none;border-radius:var(--dsw-radius-sm);padding:4px 12px;font-size:12px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover-solid);cursor:pointer}.uic_fc09df10_older button>span{grid-area:1 / 1}.uic_fc09df10_historyHidden{visibility:hidden}.uic_fc09df10_older button:disabled{cursor:default;opacity:.6}.uic_fc09df10_asideSlot{position:absolute;top:0;right:0;left:0;z-index:9;height:0;margin-inline-end:calc(-1 * var(--dsh-chat-end-inset, 0px));pointer-events:none;container-type:inline-size;--dsh-chat-aside-gutter: calc( var(--dsh-chat-end-inset, 0px) + max(0px, (100% - var(--dsh-chat-end-inset, 0px) - var(--dsh-chat-content-width, 100%)) / 2) )}.uic_fc09df10_asideSlot:has([data-session-panel-moving]){transition:margin-inline-end .16s cubic-bezier(.4,0,.2,1)}.uic_fc09df10_asideSlot:is([data-conversation-scroll] *){position:sticky}.uic_fc09df10_toBottomSlot{position:absolute;right:0;bottom:16px;left:0;z-index:8;height:0;display:flex;justify-content:flex-end;padding-right:max(calc(var(--dsh-composer-side-clearance) + 16px),calc((100% - var(--dsh-chat-content-width)) / 2));pointer-events:none}.uic_fc09df10_toBottomSlot:is([data-conversation-scroll] *){position:sticky;bottom:calc(var(--dsh-composer-height, 152px) + 16px)}.uic_fc09df10_toBottom{display:flex;align-items:center;justify-content:center;width:34px;height:34px;margin-top:-34px;padding:0;border:0;--dsw-elevation-stroke-color: var(--dsw-alias-border-l3);border-radius:100px;corner-shape:round;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-button-floating-fill);box-shadow:var(--dsw-elevation-panel);cursor:pointer;pointer-events:auto}@media(hover:hover){.uic_fc09df10_toBottom:hover{background:var(--dsw-alias-button-floating-hover)}}.uic_fc09df10_modalAction{min-width:72px}.uic_fc09df10_column>.uic_fc09df10_textInteraction{position:absolute;z-index:6;visibility:hidden;margin:0;width:max-content}"},"src/client/chat/CommandStatusRow.module.css":{text:context=>".uic_af2e82a8_root{display:flex;flex-direction:column}.uic_af2e82a8_leading{flex-shrink:0}.uic_af2e82a8_title{font-weight:400}.uic_af2e82a8_separator{flex:none;width:2px;height:2px;margin:0 8px;border-radius:1px;background:var(--dsw-alias-label-caption)}.uic_af2e82a8_summary{min-width:0;overflow:hidden;flex:1 1 auto;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-overflow:ellipsis;white-space:nowrap}.uic_af2e82a8_summary[data-error],.uic_af2e82a8_body[data-error]{color:var(--dsw-alias-state-error-primary)}.uic_af2e82a8_body{max-height:260px;margin:4px 0 4px 4px;padding:12px 16px;overflow:auto;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-markdown-code-block);color:var(--dsw-alias-label-primary);font:var(--dsw-font-markdown-code-block-small);white-space:pre-wrap}"},"src/client/chat/ContextBody.module.css":{text:context=>".uic_2269cd51_text{margin:0;color:var(--dsw-alias-label-secondary);font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}.uic_2269cd51_fields{display:flex;flex-direction:column;gap:2px;margin:8px 0 0;padding-top:8px;border-top:.5px solid var(--dsw-alias-border-l2)}.uic_2269cd51_field{display:flex;gap:8px;min-width:0}.uic_2269cd51_fieldKey{flex:none;min-width:96px;color:var(--dsw-alias-label-caption)}.uic_2269cd51_fieldValue{flex:1 1 auto;min-width:0;margin:0;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}.uic_2269cd51_files{display:flex;flex-wrap:wrap;gap:4px 12px;margin:0 0 8px;padding:0;list-style:none}.uic_2269cd51_file{display:flex;align-items:baseline;gap:6px;min-width:0}.uic_2269cd51_filePath{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.uic_2269cd51_fileAction{color:var(--dsw-alias-label-caption)}.uic_2269cd51_catalogNotice{margin:0 0 6px;color:var(--dsw-alias-label-caption)}.uic_2269cd51_entries{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}.uic_2269cd51_entry{display:flex;gap:8px;min-width:0}.uic_2269cd51_entryName{flex:none;color:var(--dsw-alias-label-secondary)}.uic_2269cd51_entryDescription{flex:1 1 auto;min-width:0;overflow:hidden;color:var(--dsw-alias-label-tertiary);text-overflow:ellipsis;white-space:nowrap}.uic_2269cd51_sections{display:flex;flex-direction:column;gap:8px;margin:0}.uic_2269cd51_section{display:flex;flex-direction:column;gap:2px;min-width:0}.uic_2269cd51_sectionName{color:var(--dsw-alias-label-caption)}.uic_2269cd51_sectionText{margin:0;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere}.uic_2269cd51_sectionNotice{margin:0;color:var(--dsw-alias-label-caption);white-space:pre-wrap;overflow-wrap:anywhere}.uic_2269cd51_relaySender{margin:0 0 6px;color:var(--dsw-alias-label-caption);overflow-wrap:anywhere}.uic_2269cd51_recalls{display:flex;flex-direction:column;gap:2px;margin:0 0 8px;padding:0;list-style:none}.uic_2269cd51_recall{display:flex;gap:8px;min-width:0}.uic_2269cd51_recallLabel{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.uic_2269cd51_recallCounts{flex:none;color:var(--dsw-alias-label-caption)}"},"src/client/chat/ContextInjectionRow.module.css":{text:context=>".uic_a7810207_root{min-width:0}.uic_a7810207_root[data-open]{padding-bottom:4px}.uic_a7810207_chevron{color:var(--dsw-alias-label-secondary)}.uic_a7810207_sep{flex:none;width:2px;height:2px;margin:0 8px;border-radius:1px;background:var(--dsw-alias-label-caption)}.uic_a7810207_source{flex:none;min-width:0;overflow:hidden;color:var(--dsw-alias-label-tertiary);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-overflow:ellipsis;white-space:nowrap}.uic_a7810207_summary{flex:1 1 auto;min-width:0;overflow:hidden;color:var(--dsw-alias-label-tertiary);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-overflow:ellipsis;white-space:nowrap}.uic_a7810207_body{box-sizing:border-box;width:calc(100% - 22px - var(--dsh-content-font-delta, 0px));max-height:141px;margin:4px 0 0 calc(22px + var(--dsh-content-font-delta, 0px));overflow:auto;padding:10px 16px 12px 12px;border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-markdown-code-block);color:var(--dsw-alias-label-tertiary);font:400 11px/16px var(--ds-font-family-code)}.uic_a7810207_toolChanges{white-space:nowrap}"},"src/client/chat/MessageIconActions.module.css":{text:context=>".uic_f20d57cf_actions{display:flex;align-items:center;gap:8px;height:calc(28px + var(--dsh-content-font-delta, 0px));-webkit-user-select:none;user-select:none}.uic_f20d57cf_timeStart{padding-right:12px;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));color:var(--dsw-alias-label-tertiary);white-space:nowrap}.uic_f20d57cf_timeEnd{font-size:calc(var(--dsh-content-font-size-secondary, 13px) - 1px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));color:inherit;white-space:nowrap}.uic_f20d57cf_endInfo{display:inline-flex;align-items:center;gap:8px;min-width:0;margin-left:8px;color:var(--dsw-alias-label-tertiary)}@media(hover:hover){[data-actions-reveal=hover] .uic_f20d57cf_actions{opacity:0;transition:opacity 80ms ease}[data-actions-reveal=hover]:hover .uic_f20d57cf_actions,[data-actions-reveal=hover]:focus-within .uic_f20d57cf_actions{opacity:1}[data-actions-reveal=hover] .uic_f20d57cf_actions:has([data-action-ongoing]){opacity:1}}.uic_f20d57cf_action{display:inline-flex;align-items:center;justify-content:center;width:calc(28px + var(--dsh-content-font-delta, 0px));height:calc(28px + var(--dsh-content-font-delta, 0px));padding:6px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}.uic_f20d57cf_action svg{width:calc(15px + var(--dsh-content-font-delta, 0px));height:calc(15px + var(--dsh-content-font-delta, 0px))}.uic_f20d57cf_actions[data-clock=end] .uic_f20d57cf_action svg{flex:none;width:calc(16px + var(--dsh-content-font-delta, 0px));height:calc(16px + var(--dsh-content-font-delta, 0px))}@media(hover:hover){.uic_f20d57cf_action:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}.uic_f20d57cf_action[data-unavailable]{cursor:default;opacity:.4}@media(hover:hover){.uic_f20d57cf_action[data-unavailable]:hover{background:transparent;color:var(--dsw-alias-label-tertiary)}}.uic_f20d57cf_visuallyHidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}"},"src/client/chat/MessageItem.module.css":{text:context=>".uic_76b56425_userRow{display:flex;flex-direction:column;align-items:flex-end;gap:6px}.uic_76b56425_userStack{display:flex;flex-direction:column;align-items:flex-end;gap:8px;min-width:0;max-width:min(var(--dsh-chat-bubble-max-width, 525.096px ),82%)}.uic_76b56425_referenceSummary{color:var(--dsw-alias-label-tertiary);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(18px + var(--dsh-content-font-delta-secondary, 0px));-webkit-user-select:none;user-select:none}.uic_76b56425_contextRow{padding:2px 0}.uic_76b56425_inheritedHistoryRow{display:flex;align-items:center;gap:12px;padding:2px 0 20px;-webkit-user-select:none;user-select:none}.uic_76b56425_inheritedHistoryLine{flex:1 1 0;min-width:16px;border-top:.5px solid var(--dsw-alias-border-l2)}.uic_76b56425_inheritedHistoryCaption{flex:0 1 auto;display:flex;align-items:center;gap:6px;min-width:0;color:var(--dsw-alias-label-tertiary)}.uic_76b56425_inheritedHistoryIcon{flex:none;width:calc(14px + var(--dsh-content-font-delta, 0px));height:calc(14px + var(--dsh-content-font-delta, 0px))}.uic_76b56425_inheritedHistoryLabel{flex:0 1 auto;min-width:0;overflow:hidden;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-overflow:ellipsis;white-space:nowrap}.uic_76b56425_compactionRow{padding:2px 0;-webkit-user-select:none;user-select:none}.uic_76b56425_compactionButton{display:flex;align-items:center;width:100%;height:calc(24px + var(--dsh-content-font-delta, 0px));min-width:0;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:none;color:var(--dsw-alias-label-tertiary);transition:color .1s ease;font:inherit;text-align:left}.uic_76b56425_compactionButton:not(:disabled){cursor:pointer}@media(hover:hover){.uic_76b56425_compactionButton:hover{color:var(--dsw-alias-label-secondary)}.uic_76b56425_compactionButton:not(:disabled):hover{background:var(--dsw-alias-interactive-bg-hover)}}.uic_76b56425_compactionLeading{flex:none;display:inline-grid;place-items:center;width:calc(16px + var(--dsh-content-font-delta, 0px));height:calc(16px + var(--dsh-content-font-delta, 0px));margin-right:6px;color:inherit}.uic_76b56425_compactionLeading svg{width:calc(14px + var(--dsh-content-font-delta, 0px));height:calc(14px + var(--dsh-content-font-delta, 0px))}.uic_76b56425_compactionContextIcon,.uic_76b56425_compactionOpenIcon{display:inline-flex;grid-area:1 / 1;align-items:center;justify-content:center}.uic_76b56425_compactionOpenIcon{opacity:0}.uic_76b56425_compactionButton:not(:disabled):focus-visible .uic_76b56425_compactionContextIcon{opacity:0}@media(hover:hover){.uic_76b56425_compactionButton:not(:disabled):hover .uic_76b56425_compactionContextIcon{opacity:0}}.uic_76b56425_compactionButton:not(:disabled):focus-visible .uic_76b56425_compactionOpenIcon{opacity:1}@media(hover:hover){.uic_76b56425_compactionButton:not(:disabled):hover .uic_76b56425_compactionOpenIcon{opacity:1}}.uic_76b56425_compactionTitle{flex:none;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));color:inherit}.uic_76b56425_compactionSep{flex:none;width:2px;height:2px;margin:0 8px;border-radius:1px;background:var(--dsw-alias-label-caption)}.uic_76b56425_compactionSummary{flex:1 1 auto;min-width:0;overflow:hidden;color:inherit;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-overflow:ellipsis;white-space:nowrap}@media(prefers-reduced-motion:reduce){.uic_76b56425_compactionButton{transition:none}}[data-disclosure-row].uic_76b56425_retryRow{height:auto;min-height:calc(24px + var(--dsh-content-font-delta, 0px));align-items:flex-start}[data-disclosure-row] .uic_76b56425_retryLeading{margin-top:4px}[data-disclosure-row] .uic_76b56425_retryTitle{flex:0 1 auto;font-size:var(--dsh-content-font-size-secondary, 13px);min-width:0;white-space:normal;overflow-wrap:anywhere}.uic_76b56425_retrySeparator{flex:none;align-self:center;width:2px;height:2px;margin:0 8px;border-radius:1px;background:var(--dsw-alias-label-caption)}.uic_76b56425_retryProgress{min-width:0;overflow-wrap:anywhere;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(24px + var(--dsh-content-font-delta, 0px))}.uic_76b56425_retryBesideGroups [data-disclosure-row] .uic_76b56425_retryTitle,.uic_76b56425_retryBesideGroups .uic_76b56425_retryProgress{font-size:var(--dsh-content-font-size, 14px)}.uic_76b56425_retryDetails{display:grid;gap:2px;margin-top:2px;padding-left:calc(22px + var(--dsh-content-font-delta, 0px));color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(18px + var(--dsh-content-font-delta-secondary, 0px))}.uic_76b56425_retryDetailLabel{color:var(--dsw-alias-label-secondary)}.uic_76b56425_turnErrorRow{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:8px;align-items:start;padding:2px 0;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary, 0px))}.uic_76b56425_turnErrorDot{margin-top:5px}.uic_76b56425_turnErrorCopy{min-width:0;overflow-wrap:anywhere}.uic_76b56425_turnErrorTitle{margin-right:6px;color:var(--dsw-alias-state-error-primary);font-weight:600;-webkit-user-select:none;user-select:none}.uic_76b56425_turnErrorMessage{color:var(--dsw-alias-label-secondary)}.uic_76b56425_turnErrorCode{color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-markdown-code-block-small)}.uic_76b56425_maxTokensTitle{margin-right:6px;color:var(--dsw-alias-state-warn-primary);font-weight:600;-webkit-user-select:none;user-select:none}.uic_76b56425_attachmentRow{display:flex;flex-wrap:wrap;justify-content:flex-end;max-width:100%;gap:8px;-webkit-user-select:none;user-select:none}.uic_76b56425_fileCard{display:inline-flex;flex:0 0 240px;align-items:center;gap:10px;width:240px;min-height:64px;padding:8px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-input-major, transparent);box-sizing:border-box}.uic_76b56425_fileIcon{flex:none;width:28px;height:28px}.uic_76b56425_fileContent{display:flex;flex:1;flex-direction:column;min-width:0}.uic_76b56425_fileName{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:500;line-height:22px}.uic_76b56425_fileMeta{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:15px}"},"src/client/chat/ReasoningRow.module.css":{text:context=>".uic_68a9ac30_root{display:flex;flex-direction:column}.uic_68a9ac30_root:not([data-expanded]){contain:size layout;height:calc(24px + var(--dsh-content-font-delta, 0px))}.uic_68a9ac30_row{overflow:hidden}.uic_68a9ac30_root[data-expanded] [data-open] [data-disclosure-header]{position:sticky;top:0;z-index:1;background:var(--dsw-alias-bg-base)}.uic_68a9ac30_leading{flex-shrink:0}.uic_68a9ac30_title{font-weight:400}.uic_68a9ac30_separator{flex:none;width:2px;height:2px;margin:0 8px;border-radius:1px;background:var(--dsw-alias-label-caption)}.uic_68a9ac30_summary{min-width:0;overflow:hidden;flex:1 1 auto;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary, 0px));white-space:nowrap}.uic_68a9ac30_summaryText{display:block;overflow:hidden;text-overflow:ellipsis}.uic_68a9ac30_summary[data-streaming]{mask-image:linear-gradient(to right,black calc(100% - 48px),transparent)}.uic_68a9ac30_summary[data-streaming] .uic_68a9ac30_summaryText{overflow:visible;text-overflow:clip}.uic_68a9ac30_root:not([data-preview]) .uic_68a9ac30_separator,.uic_68a9ac30_root:not([data-preview]) .uic_68a9ac30_summary{display:none}.uic_68a9ac30_thinkBody{padding:4px 0 4px calc(22px + var(--dsh-content-font-delta, 0px));min-width:0}"},"src/client/chat/Resident.module.css":{text:context=>".uic_0edb307f_member{box-sizing:border-box}.uic_0edb307f_entry,.uic_0edb307f_process{--resident-ink: var(--dsw-alias-label-primary, inherit);--resident-mute: var(--dsw-alias-label-secondary, var(--resident-ink));--resident-faint: var(--dsw-alias-label-tertiary, var(--resident-mute));--resident-rule: var(--dsh-claude-divider, var(--dsw-alias-border-l1, transparent));--resident-hover: var(--dsh-claude-hover-bg, var(--dsw-alias-interactive-bg-hover, transparent));--resident-focus: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary, currentColor)));--resident-feedback: var(--dsh-claude-timing-feedback, .12s ease);--resident-status-awaiting: var(--dsh-claude-status-awaiting, var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-secondary)));--resident-status-running: var(--dsh-claude-status-running, var(--dsw-alias-label-tertiary));font:inherit;font-size:var(--dsh-content-font-size-secondary, 13px);line-height:20px;text-align:left;color:var(--resident-faint)}.uic_0edb307f_entry{display:flex;align-items:center;gap:8px;width:auto;min-width:0;margin:0 -8px;padding:4px 8px;border:0;border-radius:7px;background:none;cursor:pointer;transition:color var(--resident-feedback)}.uic_0edb307f_entry:disabled{cursor:default}.uic_0edb307f_entry:hover:not(:disabled),.uic_0edb307f_process:hover:not(:disabled){color:var(--resident-mute)}.uic_0edb307f_entry:focus-visible,.uic_0edb307f_process:focus-visible{outline:2px solid var(--resident-focus);outline-offset:1px}.uic_0edb307f_chevron{flex:none;display:inline-flex;align-items:center;width:14px;height:14px;color:inherit;transition:transform var(--resident-feedback)}.uic_0edb307f_entry[data-resident-entry-open=true] .uic_0edb307f_chevron,.uic_0edb307f_process[data-resident-process-open=true]>.uic_0edb307f_processRow>.uic_0edb307f_chevron{transform:rotate(180deg)}.uic_0edb307f_source{flex:none;font-weight:500;color:var(--resident-ink)}.uic_0edb307f_summary,.uic_0edb307f_preview{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--resident-faint)}.uic_0edb307f_preview{flex:1 1 auto}.uic_0edb307f_time,.uic_0edb307f_status{flex:none;color:var(--resident-faint);font-size:var(--dsh-content-font-size-secondary, 12px);font-variant-numeric:tabular-nums}.uic_0edb307f_status[data-status=running]{color:var(--resident-status-running)}.uic_0edb307f_status[data-status=interrupted]{color:var(--dsw-alias-state-error-primary, var(--dsw-alias-label-secondary, inherit))}.uic_0edb307f_process{box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;gap:0;width:100%;min-width:0;min-height:calc(33px + var(--dsh-content-font-delta, 0px));margin:0;padding:0 0 8px;border:0;border-bottom:.5px solid var(--dsw-alias-border-l2, transparent);border-radius:0;background:none;color:var(--resident-faint);font-size:var(--dsh-content-font-size, 14px);line-height:calc(24px + var(--dsh-content-font-delta, 0px));cursor:pointer;transition:color var(--resident-feedback)}.uic_0edb307f_process:disabled{cursor:default}.uic_0edb307f_processRow{display:flex;align-items:center;gap:6px;width:100%;min-width:0}.uic_0edb307f_processLabel{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;font-size:inherit;line-height:inherit;color:inherit}.uic_0edb307f_count{flex:none;color:var(--resident-faint);font-size:var(--dsh-content-font-size-secondary, 13px);font-variant-numeric:tabular-nums}.uic_0edb307f_process[data-resident-status=waiting] .uic_0edb307f_processLabel{color:var(--resident-status-awaiting)}.uic_0edb307f_process[data-resident-status=running] .uic_0edb307f_processLabel{color:var(--resident-status-running)}body[data-dsh-claude-style] .uic_0edb307f_process[data-resident-status=running] .uic_0edb307f_processLabel,body[data-dsh-claude-style] .uic_0edb307f_roundStatus[data-status=running]{background-image:linear-gradient(var(--dsh-claude-title-angle, 120deg),var(--dsw-alias-label-primary) 37.5%,color-mix(in srgb,var(--dsh-claude-status-title-peak) 16%,var(--dsw-alias-label-primary)) 41%,color-mix(in srgb,var(--dsh-claude-status-title-peak) 46%,var(--dsw-alias-label-primary)) 44%,color-mix(in srgb,var(--dsh-claude-status-title-peak) 83%,var(--dsw-alias-label-primary)) 47%,var(--dsh-claude-status-title-peak) 50%,color-mix(in srgb,var(--dsh-claude-status-title-peak) 83%,var(--dsw-alias-label-primary)) 53%,color-mix(in srgb,var(--dsh-claude-status-title-peak) 46%,var(--dsw-alias-label-primary)) 56%,color-mix(in srgb,var(--dsh-claude-status-title-peak) 16%,var(--dsw-alias-label-primary)) 59%,var(--dsw-alias-label-primary) 62.5%);background-size:400% 100%;background-repeat:no-repeat;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:resident-title-shine var(--dsh-claude-period-status-title, 3s) var(--dsh-claude-ease-status-title, cubic-bezier(.45, 0, .55, 1)) infinite}@keyframes resident-title-shine{0%,15%{background-position:83.333% 0}85%,to{background-position:16.667% 0}}.uic_0edb307f_waitDetail{display:flex;align-items:center;gap:6px;min-width:0;margin-top:2px;color:var(--resident-mute);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:20px;white-space:nowrap;overflow:hidden}.uic_0edb307f_waitGlyph{flex:none;width:5px;height:5px;border-radius:50%;background:var(--resident-status-awaiting);animation:resident-status-breathe var(--dsh-claude-period-status-breathe, 1.2s) var(--dsh-claude-ease-in-out, ease-in-out) infinite}@keyframes resident-status-breathe{0%,to{opacity:.3}50%{opacity:1}}.uic_0edb307f_waitText{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit}.uic_0edb307f_degraded{box-sizing:border-box;display:flex;flex-direction:column;gap:4px;padding:8px 10px;margin:4px 0;border-left:2px solid var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-primary, currentColor));border-radius:var(--dsw-radius-sm, 4px);background:var(--dsw-alias-bg-layer-2, transparent);color:var(--dsw-alias-label-primary, inherit);font-size:var(--dsh-content-font-size-secondary, 13px)}.uic_0edb307f_degradedTitle{font-weight:500;color:var(--dsw-alias-label-primary, inherit)}.uic_0edb307f_degradedBody{display:flex;flex-direction:column;gap:2px;min-width:0}.uic_0edb307f_degradedText{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary, inherit)}.uic_0edb307f_roundMember{box-sizing:border-box;min-width:0;margin-left:0;margin-right:0}.uic_0edb307f_roundNested{box-sizing:border-box;width:100%;min-width:0;margin-left:0;margin-right:0;padding-left:0;padding-right:0}.uic_0edb307f_roundHeader{--round-ink: var(--dsw-alias-label-primary, inherit);--round-mute: var(--dsw-alias-label-secondary, var(--round-ink));--round-faint: var(--dsw-alias-label-tertiary, var(--round-mute));--round-rule: var(--dsh-claude-divider, var(--dsw-alias-border-l1, transparent));--round-focus: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary, currentColor)));--round-feedback: var(--dsh-claude-timing-feedback, .12s ease);--round-status-awaiting: var(--dsh-claude-status-awaiting, var(--dsw-alias-state-warn-primary, var(--round-mute)));--round-status-running: var(--dsh-claude-status-running, var(--round-faint));box-sizing:border-box;display:flex;width:100%;min-width:0;margin-top:4px;font:inherit;font-size:var(--dsh-content-font-size, 14px);font-weight:500;line-height:calc(24px + var(--dsh-content-font-delta, 0px));color:var(--round-faint);text-align:left}.uic_0edb307f_roundToggle,.uic_0edb307f_roundStatic{box-sizing:border-box;display:flex;flex:1 1 auto;align-items:center;gap:6px;width:100%;min-width:0;padding:4px 0;border:0;border-radius:0;background:none;color:inherit;font:inherit;font-size:inherit;line-height:inherit;text-align:left;overflow:hidden}.uic_0edb307f_roundToggle{cursor:pointer;transition:color var(--round-feedback)}.uic_0edb307f_roundToggle:hover{color:var(--round-mute)}.uic_0edb307f_roundToggle:focus-visible{outline:2px solid var(--round-focus);outline-offset:1px}.uic_0edb307f_roundStatic{cursor:default}.uic_0edb307f_roundLeading{position:relative;flex:none;display:inline-flex;align-items:center;justify-content:center;width:calc(16px + var(--dsh-content-font-delta, 0px));height:calc(16px + var(--dsh-content-font-delta, 0px));color:inherit}.uic_0edb307f_roundLeading svg{width:calc(14px + var(--dsh-content-font-delta, 0px));height:calc(14px + var(--dsh-content-font-delta, 0px))}.uic_0edb307f_roundActivityIcon,.uic_0edb307f_roundChevron{position:absolute;inset:0;display:inline-flex;align-items:center;justify-content:center;color:inherit;transition:opacity .1s ease}.uic_0edb307f_roundActivityIcon{opacity:1}.uic_0edb307f_roundChevron{opacity:0}.uic_0edb307f_roundToggle:hover .uic_0edb307f_roundActivityIcon,.uic_0edb307f_roundToggle:focus-visible .uic_0edb307f_roundActivityIcon,.uic_0edb307f_roundToggle[aria-expanded=true] .uic_0edb307f_roundActivityIcon{opacity:0}.uic_0edb307f_roundToggle:hover .uic_0edb307f_roundChevron,.uic_0edb307f_roundToggle:focus-visible .uic_0edb307f_roundChevron,.uic_0edb307f_roundToggle[aria-expanded=true] .uic_0edb307f_roundChevron{opacity:1}.uic_0edb307f_roundTitle{flex:none;font-weight:500;font-size:inherit;line-height:inherit;color:inherit}.uic_0edb307f_roundEventsIndicators{flex:none;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;font-variant-numeric:tabular-nums}.uic_0edb307f_roundEventIndicator{display:inline;margin-right:6px;padding:0;border-radius:0;background:none;color:inherit;font-size:inherit;line-height:inherit;font-variant-numeric:tabular-nums;white-space:nowrap}.uic_0edb307f_roundEventIndicator:last-child{margin-right:0}.uic_0edb307f_roundSource{flex:1 1 0;display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:none;overflow:hidden;padding:0;border-radius:0;background:none;color:inherit;font-size:inherit;line-height:inherit;white-space:nowrap}.uic_0edb307f_triggerIcon{flex:none;display:inline-flex;align-items:center;color:var(--dsh-claude-status-running, currentColor);opacity:.85}.uic_0edb307f_roundTriggerText{display:inline-block;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}.uic_0edb307f_roundToggle:hover .uic_0edb307f_roundSource[data-marquee-overflow=true] .uic_0edb307f_roundTriggerText,.uic_0edb307f_roundToggle:focus-visible .uic_0edb307f_roundSource[data-marquee-overflow=true] .uic_0edb307f_roundTriggerText{max-width:none;overflow:visible;text-overflow:clip;animation:resident-marquee var(--resident-marquee-duration, 2s) linear .12s 1 forwards}@keyframes resident-marquee{0%{transform:translate(0)}to{transform:translate(var(--resident-marquee-distance, 0px))}}.uic_0edb307f_roundTime,.uic_0edb307f_roundStatus,.uic_0edb307f_roundDuration{flex:0 0 auto;color:inherit;font-size:inherit;line-height:inherit;font-variant-numeric:tabular-nums;white-space:nowrap}.uic_0edb307f_roundTime{flex-basis:40px;text-align:right}.uic_0edb307f_roundStatus{flex-basis:76px}.uic_0edb307f_roundDuration{flex-basis:44px;text-align:right}.uic_0edb307f_roundStatus[data-status=running]{color:var(--round-status-running)}.uic_0edb307f_roundStatus[data-status=waiting]{color:var(--round-status-awaiting)}.uic_0edb307f_roundStatus[data-status=interrupted]{color:var(--dsw-alias-state-error-primary, var(--round-mute))}.uic_0edb307f_statsRowClip{box-sizing:border-box;margin:0;overflow:visible}.uic_0edb307f_statsRowClip[hidden]{display:none}.uic_0edb307f_statsRow{box-sizing:border-box;display:flex;align-items:center;flex-wrap:wrap;gap:2px 8px;margin:0;padding:2px 0 4px;border-bottom:0;color:var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary, inherit));font-size:11px;line-height:18px;font-variant-numeric:tabular-nums}.uic_0edb307f_statsTitle{color:inherit;font-weight:400}.uic_0edb307f_statItem{flex:none}[data-resident-scroll=step]{max-height:min(400px,50vh);overflow-y:auto;overscroll-behavior-y:auto;scrollbar-gutter:stable;scrollbar-width:thin}.uic_0edb307f_roundBlock{display:flex;flex-direction:column;min-width:0;width:100%;box-sizing:border-box}.uic_0edb307f_roundEventsFrame{min-width:0;box-sizing:border-box}.uic_0edb307f_roundScrollBody{--resident-row-pad: 24px;box-sizing:border-box;max-height:min(400px,50vh);overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:auto;scrollbar-width:thin;margin:2px 0;padding:2px 0;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary, inherit)}.uic_0edb307f_roundScrollContent{display:flex;flex-direction:column;min-width:0}.uic_0edb307f_roundScrollContent>*,[data-resident-round-events-content]>*{box-sizing:border-box;width:100%;min-width:0;margin-left:0;margin-right:0;padding-left:0;padding-right:0}[data-resident-round-events-content] [data-resident-round-event-group]{box-sizing:border-box;width:100%;min-width:0;margin:0;padding-left:0;padding-right:0;border-left:0;border-right:0}[data-resident-round-events-content] [data-chat-flow-key]:not([data-resident-round-event-group]){box-sizing:border-box;width:100%;min-width:0;margin-left:0;margin-right:0;padding-left:var(--resident-row-pad, 24px);padding-right:0}.uic_0edb307f_roundScrollContent>:not([hidden]):not(:empty)~:not([hidden]):not(:empty){margin-top:4px;padding-top:0;border-top:0}.uic_0edb307f_roundScrollBody[data-scroll-up]{mask-image:linear-gradient(to bottom,transparent 0,#000 24px,#000 100%)}.uic_0edb307f_roundScrollBody[data-scroll-down]{mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 24px),transparent 100%)}.uic_0edb307f_roundScrollBody[data-scroll-up][data-scroll-down]{mask-image:linear-gradient(to bottom,transparent 0,#000 24px,#000 calc(100% - 24px),transparent 100%)}body[data-dsh-claude-process-column] .uic_0edb307f_roundScrollBody{--resident-row-pad: 12px;border:1px solid var(--dsw-alias-border-l1, transparent);border-radius:8px;background:transparent;padding:0;max-height:min(400px,50vh);scrollbar-gutter:auto}body[data-dsh-claude-process-column] .uic_0edb307f_roundScrollContent>:not([hidden]):not(:empty)~:not([hidden]):not(:empty){margin-top:0;padding-top:0;border-top:0}.uic_0edb307f_rollValue{display:inline-block;animation:resident-roll-in var(--dsh-claude-duration-roll, .16s) var(--dsh-claude-ease-roll, cubic-bezier(.4, 0, .2, 1)) both}@keyframes resident-roll-in{0%{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}[data-resident-round-event-group] [data-resident-round-events-body]{max-height:none;overflow:visible;scrollbar-gutter:auto}[data-resident-round-events-content] [data-resident-round-event-group] [data-step-process-body]{border:0!important;border-radius:0!important;padding:0!important;margin:0!important;max-height:none!important;overflow:visible!important;background:transparent!important;box-shadow:none!important}[data-resident-round-events-content] [data-resident-round-event-group] [data-step-process-content]>[data-chat-flow-key]{margin-top:0!important;padding-left:var(--resident-row-pad, 24px)!important;padding-right:0!important;border-top:0!important}[data-resident-round-events-content] [data-chat-flow-key]:not([data-resident-round-event-group]){border-top:0!important}@media(max-width:767px){.uic_0edb307f_member{padding-left:10px;margin-left:2px}.uic_0edb307f_preview,.uic_0edb307f_roundEventsIndicators{display:none}.uic_0edb307f_roundSource{flex:1 1 0;max-width:none}.uic_0edb307f_roundTime{flex-basis:34px}.uic_0edb307f_roundStatus{flex-basis:62px}.uic_0edb307f_roundDuration{flex-basis:36px}}body[data-dsh-claude-motion=reduced] .uic_0edb307f_chevron,body[data-dsh-claude-motion=reduced] .uic_0edb307f_entry,body[data-dsh-claude-motion=reduced] .uic_0edb307f_process,body[data-dsh-claude-motion=reduced] .uic_0edb307f_roundToggle,body[data-dsh-claude-motion=reduced] .uic_0edb307f_roundActivityIcon,body[data-dsh-claude-motion=reduced] .uic_0edb307f_roundChevron{transition:none!important;animation:none!important}body[data-dsh-claude-motion=reduced] .uic_0edb307f_process[data-resident-status=running] .uic_0edb307f_processLabel,body[data-dsh-claude-motion=reduced] .uic_0edb307f_roundStatus[data-status=running]{animation:none!important;background-image:none!important;color:var(--resident-status-running)!important;-webkit-text-fill-color:currentColor}body[data-dsh-claude-motion=reduced] .uic_0edb307f_waitGlyph,body[data-dsh-claude-motion=reduced] .uic_0edb307f_rollValue{animation:none!important}body[data-dsh-claude-motion=reduced] .uic_0edb307f_roundSource,body[data-dsh-claude-motion=reduced] .uic_0edb307f_roundTriggerText{max-width:none!important;overflow:visible!important;text-overflow:clip!important;white-space:normal!important;animation:none!important;overflow-wrap:anywhere}@media(prefers-reduced-motion:reduce){.uic_0edb307f_chevron,.uic_0edb307f_entry,.uic_0edb307f_process,.uic_0edb307f_roundToggle,.uic_0edb307f_roundActivityIcon,.uic_0edb307f_roundChevron{transition:none!important;animation:none!important}.uic_0edb307f_process[data-resident-status=running] .uic_0edb307f_processLabel,.uic_0edb307f_roundStatus[data-status=running]{animation:none!important;background-image:none!important;color:var(--resident-status-running)!important;-webkit-text-fill-color:currentColor}.uic_0edb307f_waitGlyph,.uic_0edb307f_rollValue{animation:none!important}.uic_0edb307f_roundSource,.uic_0edb307f_roundTriggerText{max-width:none!important;overflow:visible!important;text-overflow:clip!important;white-space:normal!important;animation:none!important;overflow-wrap:anywhere}}"},"src/client/chat/ResidentDrainNotice.module.css":{text:context=>".uic_0b64d000_notice{display:flex;align-items:center;gap:7px;box-sizing:border-box;min-width:0;max-width:100%;padding:2px 2px 6px;color:var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-secondary, inherit));font-size:12px;line-height:18px;font-variant-numeric:tabular-nums}.uic_0b64d000_dot{flex:none;width:5px;height:5px;border-radius:50%;background:var(--dsh-claude-status-awaiting, var(--dsw-alias-state-warn-primary, currentColor));animation:resident-drain-breathe 1.2s ease-in-out infinite}.uic_0b64d000_text{min-width:0;overflow-wrap:anywhere}@keyframes resident-drain-breathe{0%,to{opacity:.3}50%{opacity:1}}@media(prefers-reduced-motion:reduce){.uic_0b64d000_dot{animation:none;opacity:.8}}body[data-dsh-claude-motion=reduced] .uic_0b64d000_dot{animation:none;opacity:.8}@media(max-width:767px){.uic_0b64d000_notice{padding-inline:0}}"},"src/client/chat/ResidentSessionSwitch.module.css":{text:context=>".uic_14cad869_entry{display:inline-flex;align-items:center;gap:6px;min-width:0;flex:0 0 auto;padding:0;margin:0 6px 0 4px}.uic_14cad869_control{display:inline-flex;align-items:center;flex:none;line-height:0}.uic_14cad869_label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary, inherit);font-size:var(--dsh-content-font-size-secondary, 12px);line-height:18px}.uic_14cad869_error{color:var(--dsw-alias-state-error-primary, inherit);font-size:11px;line-height:16px;white-space:nowrap}@media(max-width:520px){.uic_14cad869_entry{margin:0 4px 0 0}.uic_14cad869_label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}@media(prefers-reduced-motion:reduce){.uic_14cad869_control{transition:none!important}}"},"src/client/chat/StatsPills.module.css":{text:context=>".uic_420d59bc_anchor{display:inline-flex;min-width:0;font-size:calc(var(--dsh-content-font-size-secondary, 13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary, 0px))}.uic_420d59bc_pill{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;max-width:100%;padding:1px 8px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-variant-numeric:tabular-nums;line-height:inherit;white-space:nowrap}.uic_420d59bc_pill svg{width:14px;height:14px;flex:none}button.pill{cursor:pointer}button.pill[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}@media(hover:hover){button.pill:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}.uic_420d59bc_label{min-width:0;overflow:hidden;text-overflow:ellipsis}.uic_420d59bc_sep{color:var(--dsw-alias-separator-primary);margin:0 6px}"},"src/client/chat/TurnNavigator.module.css":{text:context=>".uic_2b5afd56_slot{--dsh-chat-end-inset: initial;position:absolute;top:0;left:0;z-index:7;height:0;width:max(0px,calc((100% - var(--dsh-chat-content-width, 100%)) / 2));container-type:inline-size;pointer-events:none}.uic_2b5afd56_slot:is([data-conversation-scroll] *){position:sticky}.uic_2b5afd56_frame{--dsh-chat-content-width: initial;--dsh-composer-card-max-width: initial;--turn-rail-band: calc( var(--dsh-conversation-viewport-height, 100dvh) - var(--dsh-composer-height, 152px) );--turn-preview-height: 100px;position:absolute;top:calc(var(--turn-rail-band) / 2);left:12px;width:28px;max-height:min(max(0px,calc(var(--turn-rail-band) - 64px)),420px);contain:layout;cursor:pointer;pointer-events:auto;transform:translateY(-50%)}.uic_2b5afd56_scroller{--dsh-composer-height: initial;--dsh-conversation-viewport-height: initial;--turn-rail-band: initial;position:relative;max-height:inherit;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}.uic_2b5afd56_scroller::-webkit-scrollbar{display:none}.uic_2b5afd56_fadeTop{mask-image:linear-gradient(to bottom,transparent 0,#000 24px,#000 100%)}.uic_2b5afd56_fadeBottom{mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 24px),transparent 100%)}.uic_2b5afd56_fadeTop.fadeBottom{mask-image:linear-gradient(to bottom,transparent 0,#000 24px,#000 calc(100% - 24px),transparent 100%)}.uic_2b5afd56_marks{position:relative}.uic_2b5afd56_mark{position:absolute;top:0;right:0;left:0;height:10px;padding:0;border:0;border-radius:8px;background:transparent;cursor:pointer}.uic_2b5afd56_mark:before{position:absolute;top:50%;left:0;width:20px;height:2px;border-radius:2px;background:var(--dsw-alias-border-l4);content:\"\";transform:translateY(-50%) scaleX(.6);transform-origin:left center;transition:transform .14s ease,background-color .14s ease}.uic_2b5afd56_markUnloaded:before{transform:translateY(-50%) scaleX(.4);opacity:.6}.uic_2b5afd56_markPreview:before{transform:translateY(-50%) scaleX(.9);background:var(--dsw-alias-label-tertiary)}.uic_2b5afd56_markBusy:before{animation:dsh-turn-mark-busy 1s ease-in-out infinite}.uic_2b5afd56_markActive:before{transform:translateY(-50%) scaleX(1);background:var(--dsw-alias-label-primary)}.uic_2b5afd56_mark:focus-visible:before{transform:translateY(-50%) scaleX(1);background:var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary))}.uic_2b5afd56_mark:focus-visible{outline:none}.uic_2b5afd56_mark:focus-visible:after{position:absolute;inset:0 auto 0 0;width:20px;border-radius:inherit;outline:1px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-1px;content:\"\"}.uic_2b5afd56_preview{position:absolute;top:clamp(0px,calc(var(--turn-preview-center) - var(--turn-preview-height) / 2),calc(100% - var(--turn-preview-height)));left:calc(100% + 10px);box-sizing:border-box;width:300px;max-height:var(--turn-preview-height);overflow:hidden;padding:10px 12px;border:0;border-radius:var(--dsw-radius-lg);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel);pointer-events:none;animation:dsh-turn-preview-enter .12s ease-out;transition:top .14s cubic-bezier(.2,.8,.2,1)}.uic_2b5afd56_previewPrompt,.uic_2b5afd56_previewResponse{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical}.uic_2b5afd56_previewPrompt{font:var(--dsw-font-xs-strong-13);-webkit-line-clamp:1}.uic_2b5afd56_previewResponse{margin-top:4px;color:var(--dsw-alias-label-caption);font:var(--dsw-font-xxs-12);-webkit-line-clamp:3}@keyframes dsh-turn-preview-enter{0%{opacity:0;transform:translate(-4px)}to{opacity:1;transform:translate(0)}}@keyframes dsh-turn-mark-busy{0%,to{opacity:1}50%{opacity:.35}}@container (width < 48px){.uic_2b5afd56_frame{display:none}}@container (width < 74px){.uic_2b5afd56_frame:is([data-conversation-variant=main] *){display:none}}@media(prefers-reduced-motion:reduce){.uic_2b5afd56_frame,.uic_2b5afd56_scroller,.uic_2b5afd56_mark:before,.uic_2b5afd56_markBusy:before,.uic_2b5afd56_preview{transition:none;animation:none;scroll-behavior:auto}}"},"src/client/chat/TurnProcessNodeView.module.css":{text:context=>".uic_2dda1d43_root{box-sizing:border-box;display:flex;align-items:center;width:100%;min-width:0;height:calc(33px + var(--dsh-content-font-delta, 0px));padding:0 0 8px;border:none;border-bottom:.5px solid var(--dsw-alias-border-l2);background:none;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:var(--dsh-content-font-size, 14px);cursor:pointer;text-align:left;-webkit-user-select:none;user-select:none;transition:color .1s ease}.uic_2dda1d43_root:disabled{cursor:default}@media(hover:hover){.uic_2dda1d43_root:hover:not(:disabled){color:var(--dsw-alias-label-secondary)}}.uic_2dda1d43_chevron{flex:none;width:14px;height:14px;margin-left:4px;color:inherit;transition:transform .1s ease}.uic_2dda1d43_root[data-open] .uic_2dda1d43_chevron{transform:rotate(180deg)}.uic_2dda1d43_label{min-width:0;overflow:hidden;font-size:inherit;line-height:calc(24px + var(--dsh-content-font-delta, 0px));text-overflow:ellipsis;white-space:nowrap}.uic_2dda1d43_durationNumber{font-family:var(--ds-font-family-code);font-variant-numeric:tabular-nums}@media(prefers-reduced-motion:reduce){.uic_2dda1d43_root,.uic_2dda1d43_chevron{transition:none}}"},"src/client/chat/TurnTailNodeView.module.css":{text:context=>".uic_76ab278d_root{display:flex;flex-direction:column;gap:16px;-webkit-user-select:none;user-select:none}.uic_76ab278d_root:has(>[data-slot]>[data-slot-item] [data-turn-card]):not(:has(>[data-slot]>[data-slot-item]>:not([data-turn-card],[data-action-card]),>[data-slot]>[data-slot-item]>[data-action-card]>:not([data-turn-card]))){gap:10px;--turn-card-offset: 0px;--turn-actions-offset: 10px}.uic_76ab278d_root>[data-slot]>[data-slot-item]:not(:empty)~[data-slot-item]>[data-turn-card]:not([data-plan-artifacts],[data-after-changes]){margin-top:var(--turn-card-offset, 4px)}.uic_76ab278d_actions{margin-top:var(--turn-actions-offset, 4px);margin-left:-6px}"},"src/client/chat/TurnTriggerNodeView.module.css":{text:context=>".uic_78bd8b90_root{min-width:0;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-xl);background:var(--dsw-alias-turn-trigger-bg, var(--dsw-alias-markdown-code-block));transition:background-color .1s ease}@media(hover:hover){.uic_78bd8b90_root:hover{background:var(--dsw-alias-turn-trigger-bg-hover, var(--dsw-alias-interactive-bg-hover))}}.uic_78bd8b90_header{display:flex;align-items:center;gap:10px;width:100%;padding:12px 16px;border:0;background:none;color:var(--dsw-alias-label-tertiary);transition:color .1s ease;font:inherit;text-align:left;cursor:pointer;-webkit-user-select:none;user-select:none}@media(hover:hover){.uic_78bd8b90_header:hover{color:var(--dsw-alias-label-secondary)}}.uic_78bd8b90_icon{display:inline-flex;flex:none;color:inherit}.uic_78bd8b90_continuation{display:flex;align-items:center;gap:6px;min-width:0;padding:2px 0;color:var(--dsw-alias-label-tertiary);font-size:var(--dsh-content-font-size-secondary, 13px);line-height:calc(20px + var(--dsh-content-font-delta-secondary, 0px));overflow-wrap:anywhere;-webkit-user-select:none;user-select:none}.uic_78bd8b90_title{flex:1;min-width:0;overflow-wrap:anywhere;font-size:var(--dsh-content-font-size, 14px)}.uic_78bd8b90_time{flex:none;margin-left:auto;color:inherit;font:var(--dsw-font-xxs-12)}.uic_78bd8b90_chevron,.uic_78bd8b90_openChevron{flex:none;color:inherit}.uic_78bd8b90_openChevron{transform:rotate(180deg)}.uic_78bd8b90_body{padding:0 16px 12px 40px}.uic_78bd8b90_explanation{margin:8px 0;color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xxs-12)}.uic_78bd8b90_content{max-height:240px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:var(--dsw-font-xxs-12)}@media(prefers-reduced-motion:reduce){.uic_78bd8b90_root,.uic_78bd8b90_header{transition:none}}"},"src/client/chat/TurnUsagePanel.module.css":{text:context=>".uic_8ff8731b_root{display:inline-flex;min-width:0}.uic_8ff8731b_root+.uic_8ff8731b_root{margin-left:-6px}.uic_8ff8731b_trigger{display:inline-flex;align-items:center;gap:4px;min-width:0;height:calc(28px + var(--dsh-content-font-delta, 0px));padding:6px 8px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);font-size:calc(var(--dsh-content-font-size-secondary, 13px) - 1px);font-variant-numeric:tabular-nums;line-height:calc(24px + var(--dsh-content-font-delta, 0px));white-space:nowrap;cursor:pointer}.uic_8ff8731b_label{min-width:0;overflow:hidden;text-overflow:ellipsis}.uic_8ff8731b_trigger svg{width:calc(15px + var(--dsh-content-font-delta, 0px));height:calc(15px + var(--dsh-content-font-delta, 0px));flex:none}.uic_8ff8731b_trigger[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}@media(hover:hover){.uic_8ff8731b_trigger:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}}@media(max-width:480px){.uic_8ff8731b_trigger{justify-content:center;width:calc(28px + var(--dsh-content-font-delta, 0px));padding:6px}.uic_8ff8731b_trigger .uic_8ff8731b_label{display:none}.uic_8ff8731b_root+.uic_8ff8731b_root{margin-left:0}}"},"src/client/chat/accessibility.module.css":{text:context=>".uic_9cc6cb5a_visuallyHidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;-webkit-user-select:none;user-select:none}"},"src/client/chat/plugin-row-guard.module.css":{text:context=>"[data-plugin-row=\"include:turn-resident-timeline\"] button[role=switch],[data-plugin-row=\"include:turn-resident-timeline\"] [role=switch],[data-plugin-row$=\":turn-resident-timeline\"] button[role=switch],[data-plugin-row$=\":turn-resident-timeline\"] [role=switch],[data-plugin-row=turn-resident-timeline] button[role=switch],[data-plugin-row=turn-resident-timeline] [role=switch]{display:none!important;visibility:hidden!important;pointer-events:none!important}"},"src/client/chat/stat-dialog.module.css":{text:context=>".uic_ab51daef_panel{position:fixed;z-index:1100;box-sizing:border-box;width:max-content;min-width:min(300px,calc(100vw - 24px));max-width:min(440px,calc(100vw - 24px));padding:16px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color: var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:default;max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top, 12px)));overflow-x:hidden;overflow-y:auto;--dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);position-area:none;top:max(12px,var(--dsh-frame-overlay-top, 12px));bottom:calc(anchor(top) + 8px);left:anchor(left);right:12px;position-try-fallbacks:--dsh-stat-window,--dsh-stat-opposite,--dsh-stat-wide-opposite,--dsh-stat-tall,--dsh-stat-viewport;align-self:end;justify-self:start;height:fit-content;min-height:0;margin:0}.uic_ab51daef_title{display:flex;justify-content:space-between;gap:16px;margin-bottom:8px;color:var(--dsw-alias-label-primary);font-weight:500}.uic_ab51daef_titleRule{margin-bottom:10px;border-top:.5px solid var(--dsw-alias-border-l2)}.uic_ab51daef_titleValue{font-variant-numeric:tabular-nums}.uic_ab51daef_titleLabel{display:inline-flex;align-items:center;gap:6px;min-width:0}.uic_ab51daef_titleLabel svg{width:14px;height:14px;flex:none}.uic_ab51daef_details{display:grid;grid-template-columns:minmax(76px,auto) minmax(0,1fr);gap:6px 16px;margin:0;color:var(--dsw-alias-label-tertiary)}.uic_ab51daef_details dt,.uic_ab51daef_details dd{min-width:0;margin:0}.uic_ab51daef_details dd{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;text-align:right}.uic_ab51daef_details .uic_ab51daef_route{overflow-wrap:anywhere}.uic_ab51daef_reasoning{color:var(--dsw-alias-label-tertiary);white-space:nowrap}@position-try --dsh-stat-window{position-area:none;top:max(12px,var(--dsh-frame-overlay-top, 12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;margin:0;align-self:safe end;justify-self:safe end}@position-try --dsh-stat-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;align-self:start}@position-try --dsh-stat-wide-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;left:12px;right:12px;align-self:start;justify-self:safe end}@position-try --dsh-stat-tall{position-area:none;top:max(12px,var(--dsh-frame-overlay-top, 12px));bottom:12px;left:anchor(left);right:12px;margin:0;align-self:safe start;justify-self:start}@position-try --dsh-stat-viewport{position-area:none;inset:max(12px,var(--dsh-frame-overlay-top, 12px)) 12px 12px;margin:0;align-self:safe start;justify-self:safe end}"},"src/client/settings/PreferenceRow.module.css":{text:context=>".uic_4f514a19_row{display:flex;align-items:center;gap:8px;padding:16px 0;border-bottom:.5px solid var(--dsw-alias-border-l2)}.uic_4f514a19_rowText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:48px}@media(max-width:767px){html:not([data-windows-titlebar]):not([data-platform=darwin]) .uic_4f514a19_rowText{padding-right:16px}}.uic_4f514a19_title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}.uic_4f514a19_desc{font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary)}.uic_4f514a19_selector{display:inline-flex;align-items:center;gap:12px;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer}@media(hover:hover){.uic_4f514a19_selector:hover{background:var(--dsw-alias-interactive-bg-hover)}}.uic_4f514a19_chevron{flex:none}"},"src/client/settings/ResidentSettings.module.css":{text:context=>".uic_6c920ba3_page{display:flex;flex-direction:column;gap:10px;min-width:0;font-size:13px;color:var(--dsw-alias-label-primary)}.uic_6c920ba3_head{display:flex;flex-direction:column;gap:4px;min-width:0}.uic_6c920ba3_title{margin:0;font-size:14px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary)}.uic_6c920ba3_description{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}.uic_6c920ba3_rows{display:flex;flex-direction:column;min-width:0}.uic_6c920ba3_row{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;min-width:0;padding:12px 0;border-top:.5px solid var(--dsw-alias-border-l2)}.uic_6c920ba3_row:last-child{border-bottom:.5px solid var(--dsw-alias-border-l2)}.uic_6c920ba3_text{display:flex;flex-direction:column;gap:4px;min-width:0}.uic_6c920ba3_label{font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary)}.uic_6c920ba3_desc{margin:0;max-width:62ch;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.uic_6c920ba3_control{display:inline-flex;flex:none;align-items:center;margin-top:1px}.uic_6c920ba3_note{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-tertiary)}.uic_6c920ba3_saved{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary)}.uic_6c920ba3_error{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-state-error-primary)}.uic_6c920ba3_groups{display:flex;flex-direction:column;gap:10px;min-width:0}.uic_6c920ba3_group{min-width:0;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-l1)}.uic_6c920ba3_groupHead{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-width:0;padding:11px 14px;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit}.uic_6c920ba3_groupHead:hover{background:var(--dsw-alias-interactive-bg-hover)}.uic_6c920ba3_groupHead:focus-visible{outline:2px solid var(--dsw-alias-state-focus-ring, var(--dsw-alias-border-l2));outline-offset:-2px}.uic_6c920ba3_groupTitles{display:flex;flex-direction:column;gap:3px;min-width:0}.uic_6c920ba3_groupTitle{font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary)}.uic_6c920ba3_groupDesc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.uic_6c920ba3_groupChevron{flex:none;font-size:12px;line-height:20px;color:var(--dsw-alias-label-tertiary)}.uic_6c920ba3_groupBody{padding:0 14px}.uic_6c920ba3_groupBody .uic_6c920ba3_row:first-child{border-top-color:var(--dsw-alias-border-l2)}.uic_6c920ba3_groupBody .uic_6c920ba3_row:last-child{border-bottom:0}.uic_6c920ba3_alwaysOnBadge{flex:none;margin-top:1px;padding:2px 8px;border-radius:999px;background:var(--dsw-alias-bg-l2);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:17px;white-space:nowrap}"}}})});
