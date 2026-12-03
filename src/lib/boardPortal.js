import { base44 } from "@/api/base44Client";

// Where a board-only member belongs. Everything else in the app is closed to them.
export const BOARD_HOME = "/board";

// After a sign-in, send board members straight to the board portal and everyone
// else wherever they were headed.
export async function redirectAfterSignIn(fallback = "/") {
  try {
    const me = await base44.auth.me();
    window.location.assign(me?.board_only ? BOARD_HOME : fallback);
  } catch {
    window.location.assign(fallback);
  }
}