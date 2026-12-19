export const useInputFocusRing = () => {
  // DERIVED FROM THEME TOKENS: follows light, dark and custom themes.
  return {
    activeBorderColor: 'color-mix(in srgb, var(--brand) 55%, var(--bg-base))',
    inactiveBorderColor: 'var(--border-base)',
    activeShadow: '0px 2px 20px color-mix(in srgb, var(--brand) 45%, transparent)',
  };
};
