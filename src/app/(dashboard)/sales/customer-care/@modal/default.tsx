/**
 * Default state for the `@modal` parallel slot — required by Next.js
 * for any non-intercepted navigation (refresh, deep link, hard nav).
 * Without it, the slot 404s on these requests.
 *
 * Renders nothing: when no intercept matches, the slot is empty.
 */

export default function ModalDefault() {
  return null;
}
