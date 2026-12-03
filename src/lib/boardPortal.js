import { base44 } from "@/api/base44Client";

// Where a board-only member belongs. Everything else in the app is closed to them.
export const BOARD_HOME = "/board";

const TAB_KEY = "boardPortalTab";

// A board member who arrives through their portal link stays inside the board
// portal in that browser tab — no staff home page, no other portals. Opening the
// app in a fresh tab, or signing out, returns normal access.
export function markBoardPortalTab() {
  try { sessionStorage.setItem(TAB_KEY, "1"); } catch { /* private mode */ }
}

export function isBoardPortalTab() {
  try { return sessionStorage.getItem(TAB_KEY) === "1"; } catch { return false; }
}

export function clearBoardPortalTab() {
  try { sessionStorage.removeItem(TAB_KEY); } catch { /* private mode */ }
}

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