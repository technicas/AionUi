/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 单目标 CDP 转发层的纯协议逻辑（不含 Electron / socket 依赖，便于单测）。
 *
 * 为什么需要这一层：Chromium 的 remote-debugging-port 是「整个应用级」的，没有
 * per-target ACL，开一个口子等于把主窗口（连着 preload 桥）一起暴露给本机任意进程。
 * 我们改成只对侧边浏览器那一个 webContents 暴露，但 chrome-devtools-mcp 用的是
 * puppeteer 的 browserURL 连接方式，它上来就把对面当成「一整个浏览器」，先发
 * Target.setDiscoverTargets / setAutoAttach，再靠 Target.attachToTarget 拿 sessionId。
 * Electron 的 webContents.debugger 只能服务单个页面，答不上这些命令。
 *
 * 所以这里把自己伪装成「只有一个标签页的浏览器」：Target.* 由我们本地应答，其余命令
 * 透传给 debugger。Electron 的 debugger 收发两端都支持 sessionId（electron.d.ts
 * sendCommand(method, params, sessionId) 与 'message' 事件的 sessionId 参数），
 * 所以 puppeteer 要的 flatten 模式能对上。
 *
 * Pure protocol logic for the single-target CDP bridge (no Electron or socket
 * dependency, so it can be unit-tested).
 *
 * Why this layer exists: Chromium's remote-debugging-port is application-wide with no
 * per-target ACL, so opening it exposes the main window — and its preload bridge — to
 * any local process. We narrow it to just the browser webview, but chrome-devtools-mcp
 * connects via puppeteer's browserURL, which treats the endpoint as a whole browser: it
 * sends Target.setDiscoverTargets / setAutoAttach up front and obtains a sessionId via
 * Target.attachToTarget. Electron's webContents.debugger serves a single page and cannot
 * answer those.
 *
 * So we present ourselves as a browser that happens to have exactly one tab: Target.*
 * is answered locally, everything else is forwarded to the debugger. Electron's debugger
 * supports sessionId in both directions, so puppeteer's flatten mode lines up.
 */

/** 伪造的稳定 id：只有一个目标，不需要真的分配。/ Fixed ids — there is only ever one target. */
export const SINGLE_TARGET_ID = 'aionui-browser-target';
export const SINGLE_SESSION_ID = 'aionui-browser-session';
export const SINGLE_BROWSER_CONTEXT_ID = 'aionui-browser-context';

export type TargetInfo = {
  targetId: string;
  type: 'page';
  title: string;
  url: string;
  attached: boolean;
  canAccessOpener: boolean;
  browserContextId: string;
};

export type CdpRequest = {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  sessionId?: string;
};

/** 本地应答 / 透传给 debugger / 明确拒绝。 */
export type CdpDecision =
  | { kind: 'reply'; payload: Record<string, unknown> }
  | {
      kind: 'reply-and-emit';
      payload: Record<string, unknown>;
      /**
       * true 表示先发 emit 事件、再发 reply；缺省是 reply 先行。
       *
       * 只有浏览器级 Target.setAutoAttach 需要倒序：Chromium 在命令处理过程中就把
       * attachedToTarget 发给对端，回包在其后（target_handler.cc 的
       * SetAutoAttachInternal → AutoAttach → Session::Attach → frontend_->AttachedToTarget，
       * sendSuccess 回调最后才执行）。puppeteer 的 TargetManager.initialize() 一收到回包就
       * resolve，于是回包先行会让 puppeteer.connect() 在页面进入 attachedTargets 之前返回，
       * chrome-devtools-mcp 紧接着拍的 pages 快照就是空的（上游 #4344）。
       *
       * true emits the events before the reply. Only the browser-level Target.setAutoAttach
       * needs this inversion: Chromium dispatches attachedToTarget while handling the command
       * (SetAutoAttachInternal → AutoAttach → Session::Attach → frontend_->AttachedToTarget)
       * and only then invokes the success callback. puppeteer's TargetManager.initialize()
       * resolves on the reply, so reply-first returns from puppeteer.connect() before the page
       * is attached and chrome-devtools-mcp snapshots zero pages (upstream #4344).
       */
      emitBeforeReply?: boolean;
      emit: Array<{ method: string; params: Record<string, unknown> }>;
    }
  | { kind: 'forward' }
  | { kind: 'error'; message: string };

/** 一条连接上按发送顺序排列的出站帧。/ Outbound frames in send order for one connection. */
export type OutboundFrame =
  | { kind: 'reply'; payload: Record<string, unknown> }
  | { kind: 'event'; method: string; params: Record<string, unknown> };

export const buildTargetInfo = (title: string, url: string): TargetInfo => ({
  targetId: SINGLE_TARGET_ID,
  type: 'page',
  title,
  url,
  attached: true,
  canAccessOpener: false,
  browserContextId: SINGLE_BROWSER_CONTEXT_ID,
});

/**
 * /json/version 的响应。puppeteer 的 getWSEndpoint() 只读 webSocketDebuggerUrl，
 * 但 Browser.version() 会用到 Browser 字段，一并给全避免后续报错。
 *
 * puppeteer's getWSEndpoint() only reads webSocketDebuggerUrl, but Browser.version()
 * surfaces the Browser field, so provide both.
 */
export const buildVersionPayload = (wsUrl: string, chromeVersion: string) => ({
  Browser: `Chrome/${chromeVersion}`,
  'Protocol-Version': '1.3',
  'User-Agent': `AionUi in-app browser (Chrome/${chromeVersion})`,
  'V8-Version': process.versions.v8 ?? '',
  'WebKit-Version': '',
  webSocketDebuggerUrl: wsUrl,
});

/** /json/list 的响应：永远只有那一个页面。/ Always exactly one page. */
export const buildListPayload = (wsUrl: string, title: string, url: string) => [
  {
    description: '',
    devtoolsFrontendUrl: '',
    id: SINGLE_TARGET_ID,
    title,
    type: 'page',
    url,
    webSocketDebuggerUrl: wsUrl,
  },
];

/**
 * 决定一条入站命令怎么处理。
 *
 * 关键取舍：Target.createTarget 明确报错而不是静默忽略。这个命令的语义是「新开一个
 * 标签页」，我们做不到，但如果假装成功、返回那个唯一的 targetId，Agent 会以为自己开了
 * 新页面，实际上在原页面上继续操作 —— 那种错法比直接失败更难查。宁可让它拿到一个
 * 说明清楚的错误。
 *
 * Deliberate choice: Target.createTarget errors out rather than silently no-oping.
 * It means "open a new tab", which we cannot do; pretending it succeeded and handing
 * back the one existing targetId would leave the agent believing it had a fresh page
 * while it kept driving the old one — a failure far harder to diagnose than an explicit
 * error.
 */
export const decideCdpCommand = (req: CdpRequest, getTargetInfo: () => TargetInfo): CdpDecision => {
  const method = req.method ?? '';

  switch (method) {
    /**
     * discover:true 时 Chromium 会立刻补发已存在目标的 targetCreated。puppeteer 靠
     * 这个事件建立 Target 对象，不补发它就一直等在 initialize() 里。
     *
     * With discover:true Chromium backfills targetCreated for existing targets.
     * puppeteer builds its Target objects from that event and would otherwise hang
     * inside initialize().
     */
    case 'Target.setDiscoverTargets': {
      const discover = req.params?.discover === true;
      if (!discover) return { kind: 'reply', payload: {} };
      return {
        kind: 'reply-and-emit',
        payload: {},
        emit: [{ method: 'Target.targetCreated', params: { targetInfo: getTargetInfo() } }],
      };
    }

    case 'Target.setAutoAttach': {
      /**
       * 只有「浏览器级」的 setAutoAttach 才补发 attachedToTarget。
       *
       * 实测踩到的死循环：puppeteer 收到 attachedToTarget 后会为新 session 再发一次
       * setAutoAttach（递归附加子目标），如果我们对每一次都补发，就会
       * setAutoAttach → attachedToTarget → setAutoAttach … 无限循环，
       * 连接永远初始化不完。带 sessionId 的那次代表「在页面会话里问子目标」，
       * 我们没有子目标（没有 iframe/worker 需要暴露），直接应答空即可。
       *
       * Only the browser-level setAutoAttach backfills attachedToTarget. Testing hit an
       * infinite loop: on receiving attachedToTarget puppeteer issues another setAutoAttach
       * on the new session (to recurse into sub-targets), so backfilling on every call
       * produced setAutoAttach → attachedToTarget → setAutoAttach … forever and the
       * connection never finished initialising. The call carrying a sessionId means "list
       * sub-targets within the page session"; we expose none, so an empty ack is correct.
       */
      const isBrowserLevel = req.sessionId === undefined || req.sessionId === '';
      if (!isBrowserLevel) return { kind: 'reply', payload: {} };

      /**
       * 必须主动补发 attachedToTarget，否则 puppeteer 认不出这个页面。
       *
       * puppeteer 的 TargetManager.getAvailableTargets() 返回的是
       * #attachedTargetsByTargetId —— 只有「已附加」的目标才算数，而「已附加」只由
       * attachedToTarget 事件建立。targetCreated 只进 discovered 列表，
       * 所以只发 targetCreated 会让 browser.pages() 返回 0。
       *
       * filter 里的 {type:'page', exclude:true} 看着像「别自动附加页面」，但那管的是
       * 运行中新开的页面；对连接时就已存在的页面，真实 Chrome 会在 setAutoAttach 时
       * 直接补发 attachedToTarget。我们那个常驻页面属于后者。
       *
       * We must proactively emit attachedToTarget or puppeteer never recognises the page:
       * getAvailableTargets() returns #attachedTargetsByTargetId, and only the
       * attachedToTarget event establishes attachment. targetCreated merely populates the
       * discovered list, so emitting it alone leaves browser.pages() at 0.
       *
       * The {type:'page', exclude:true} filter looks like "do not auto-attach pages", but
       * that governs pages opened later; for pages already present at connect time real
       * Chrome backfills attachedToTarget during setAutoAttach. Our persistent page is that
       * case.
       */
      return {
        kind: 'reply-and-emit',
        payload: {},
        // 先发事件再回包；理由见 CdpDecision.emitBeforeReply。/ Emit first; see above.
        emitBeforeReply: true,
        emit: [
          {
            method: 'Target.attachedToTarget',
            params: { sessionId: SINGLE_SESSION_ID, targetInfo: getTargetInfo(), waitingForDebugger: false },
          },
        ],
      };
    }

    case 'Target.getTargets':
      return { kind: 'reply', payload: { targetInfos: [getTargetInfo()] } };

    case 'Target.getTargetInfo':
      return { kind: 'reply', payload: { targetInfo: getTargetInfo() } };

    case 'Target.getBrowserContexts':
      return { kind: 'reply', payload: { browserContextIds: [SINGLE_BROWSER_CONTEXT_ID] } };

    /**
     * 只允许附加到我们唯一的目标；其它 id 直接报错，避免把请求转给一个不存在的会话。
     * attachedToTarget 事件带 sessionId，flatten 模式下 puppeteer 依赖它路由后续命令。
     *
     * Only our single target may be attached; any other id errors out instead of being
     * routed to a session that does not exist. The attachedToTarget event carries the
     * sessionId that puppeteer uses to route later commands in flatten mode.
     */
    case 'Target.attachToTarget': {
      const requested = req.params?.targetId;
      if (typeof requested === 'string' && requested !== SINGLE_TARGET_ID) {
        return { kind: 'error', message: `No such target id: ${requested}` };
      }
      return {
        kind: 'reply-and-emit',
        payload: { sessionId: SINGLE_SESSION_ID },
        emit: [
          {
            method: 'Target.attachedToTarget',
            params: { sessionId: SINGLE_SESSION_ID, targetInfo: getTargetInfo(), waitingForDebugger: false },
          },
        ],
      };
    }

    case 'Target.detachFromTarget':
    case 'Target.closeTarget':
      // 关掉侧边浏览器不该由 Agent 决定，静默应答即可。
      // Closing the in-app browser is not the agent's call; acknowledge and do nothing.
      return { kind: 'reply', payload: {} };

    case 'Target.createTarget':
      return {
        kind: 'error',
        message: 'AionUi in-app browser exposes a single fixed tab; Target.createTarget is not supported.',
      };

    case 'Target.createBrowserContext':
    case 'Target.disposeBrowserContext':
      return { kind: 'error', message: 'AionUi in-app browser does not support multiple browser contexts.' };

    /**
     * Browser.close 会关掉整个应用 —— 绝不能让 Agent 触发。
     * Browser.close would terminate the whole app; never let the agent reach it.
     */
    case 'Browser.close':
      return { kind: 'error', message: 'Browser.close is not permitted against the AionUi in-app browser.' };

    default:
      return { kind: 'forward' };
  }
};

/**
 * 把本地应答决定展开成按发送顺序排列的出站帧，并在此维护「同一 sessionId 只宣布一次
 * attachedToTarget」的约束。纯函数，便于单测钉住顺序（cdpBridge 在单测环境里拉不起来）。
 *
 * 顺序规则：默认 reply 先行；只有声明了 emitBeforeReply 的决定（浏览器级 setAutoAttach）
 * 先发事件再回包，理由见 CdpDecision 上的注释。
 *
 * Expands a local decision into ordered outbound frames and enforces the
 * "announce attachedToTarget at most once per sessionId" constraint here. Pure, so tests can
 * pin the ordering (cdpBridge cannot load under the unit-test environment). Reply-first by
 * default; emitBeforeReply inverts it for the browser-level setAutoAttach only.
 */
export const buildOutboundFrames = (
  decision: Extract<CdpDecision, { kind: 'reply' | 'reply-and-emit' }>,
  announcedSessions: Set<string>
): OutboundFrame[] => {
  const reply: OutboundFrame = { kind: 'reply', payload: decision.payload };
  if (decision.kind === 'reply') return [reply];

  const events: OutboundFrame[] = [];
  for (const evt of decision.emit) {
    /**
     * 同一个 sessionId 只宣布一次 attachedToTarget —— 重复宣布会让 puppeteer 换掉
     * 会话对象，把调用方手里的 handle 变成孤儿。
     *
     * puppeteer 的 Connection.onMessage 收到 attachedToTarget 时无条件
     * `new CdpCDPSession(...)` 再 `#sessions.set(sessionId, session)`（cdp/Connection.js）。
     * 它不检查这个 sessionId 是否已经存在，于是第二次宣布会用一个全新对象覆盖旧的，
     * 而新对象带着一份空的 CallbackRegistry。
     *
     * 这正是致命之处：setAutoAttach 已经宣布过一次，attachToTarget 再宣布一次，
     * 调用方（TargetManager / 任何持有 CDPSession 的代码）手上那个 handle 就指向了被
     * 换掉的旧对象。它 send() 出去的命令 id 登记在旧 registry 里，回包却按 sessionId
     * 被路由到新对象的 registry —— 那里查无此 id，resolve/reject 静默 return，
     * Promise 永不 settle，最后以 protocolTimeout 的形式浮现。
     *
     * 真实 Chrome 不会重复宣布已附加的会话，所以这是本伪装层特有的问题。
     *
     * Announce attachedToTarget at most once per sessionId: re-announcing makes puppeteer
     * swap out the session object and orphans handles the caller already holds.
     *
     * On attachedToTarget, puppeteer's Connection.onMessage unconditionally constructs a
     * new CdpCDPSession and does `#sessions.set(sessionId, session)` — it never checks
     * whether that sessionId already exists, so a second announcement replaces the old
     * object with a fresh one carrying an EMPTY CallbackRegistry.
     *
     * That is the fatal part: setAutoAttach already announced once, so announcing again on
     * attachToTarget leaves the caller holding the replaced object. Commands it sends
     * register their id in the old registry, while replies are routed by sessionId into the
     * new object's registry, which has no such id — resolve/reject silently returns and the
     * promise never settles, surfacing later as a protocolTimeout.
     *
     * Real Chrome does not re-announce an already-attached session, so this is specific to
     * this emulation layer.
     */
    if (evt.method === 'Target.attachedToTarget') {
      const announcedId = (evt.params as { sessionId?: string }).sessionId;
      if (typeof announcedId === 'string') {
        if (announcedSessions.has(announcedId)) continue;
        announcedSessions.add(announcedId);
      }
    }
    events.push({ kind: 'event', method: evt.method, params: evt.params });
  }

  return decision.emitBeforeReply ? [...events, reply] : [reply, ...events];
};

/**
 * 判断入站 sessionId 是否可接受。
 *
 * 空 sessionId = 浏览器级命令；我们那个固定 session = 页面级。其余一律拒绝，
 * 而不是当成浏览器级放过去 —— 静默放行会让错路由的命令看起来「成功」。
 *
 * An empty sessionId means a browser-level command; our fixed session means page level.
 * Anything else is rejected rather than quietly treated as browser-level, since letting
 * it through would make a misrouted command look like it succeeded.
 */
export const isAcceptableSessionId = (sessionId: string | undefined): boolean =>
  sessionId === undefined || sessionId === '' || sessionId === SINGLE_SESSION_ID;

/** 常量时间比较，避免用字符串比较泄漏 token 前缀信息。/ Constant-time compare so token prefixes do not leak. */
export const tokensMatch = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};
