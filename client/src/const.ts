export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Start the Manus OAuth login. Call this from an event handler or effect at the
// moment you want to navigate, e.g. `onClick={() => startLogin()}`.
//
// The server owns the nonce, state, and canonical public callback origin. This
// prevents browser code from creating a redirect_uri from an internal runtime
// hostname or from overwriting the one-time state cookie during a render.
export const startLogin = () => {
  window.location.assign(`/api/oauth/login?origin=${encodeURIComponent(window.location.origin)}`);
};
