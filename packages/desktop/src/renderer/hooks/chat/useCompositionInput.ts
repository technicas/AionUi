import { useRef, useState } from 'react';
import { useChatSendKey } from './useChatSendKey';

// Touch-first devices (phones, tablets) have no practical Shift+Enter on the
// on-screen keyboard, so Enter must insert a newline there; the send button sends.
// Viewport width is deliberately not used: narrow desktop windows keep Enter-to-send.
const isTouchPrimaryInput = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: none) and (pointer: coarse)').matches;

/**
 * 共享的输入法合成事件处理hook
 * 消除SendBox组件和GUID页面中的IME处理重复代码
 */
export const useCompositionInput = () => {
  const isComposing = useRef(false);
  const [isComposingState, setIsComposingState] = useState(false);
  // 发送键配置（上游 #3668）：默认 enter 保持现状；ctrlEnter 需配合 Ctrl/Cmd。
  // Configurable send key (upstream #3668); `enter` keeps the previous behaviour.
  const [sendKey] = useChatSendKey();

  const compositionHandlers = {
    onCompositionStartCapture: () => {
      isComposing.current = true;
      setIsComposingState(true);
    },
    onCompositionEndCapture: () => {
      isComposing.current = false;
      setIsComposingState(false);
    },
  };

  const createKeyDownHandler = (onEnterPress: () => void, onKeyDownIntercept?: (e: React.KeyboardEvent) => boolean) => {
    return (e: React.KeyboardEvent) => {
      // Safari can dispatch compositionend before the keydown that confirms
      // the IME candidate, so the ref may already be false at this point.
      if (isComposing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
      if (onKeyDownIntercept?.(e)) return;
      if (e.key !== 'Enter') return;
      /**
       * 触摸设备先于配置判断：软键盘没有可靠的 Shift/Ctrl，Enter 一律换行、按钮发送。
       * 斜杠命令等拦截已在上面执行，所以菜单里的 Enter 接受逻辑不受影响。
       *
       * Touch-first wins over the setting: the on-screen keyboard has no reliable
       * Shift/Ctrl, so Enter always inserts a newline and the send button sends. Menu
       * intercepts ran above, so slash-command Enter acceptance is unaffected.
       */
      if (isTouchPrimaryInput()) return;
      const shouldSend = sendKey === 'ctrlEnter' ? !e.shiftKey && Boolean(e.ctrlKey || e.metaKey) : !e.shiftKey;
      if (!shouldSend) return;
      e.preventDefault();
      onEnterPress();
    };
  };

  return {
    isComposing,
    isComposingState,
    compositionHandlers,
    createKeyDownHandler,
  };
};
