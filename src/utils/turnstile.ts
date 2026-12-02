export const TURNSTILE_ENABLED =
  String(import.meta.env.VITE_ENABLE_TURNSTILE ?? 'true').toLowerCase() !== 'false';
