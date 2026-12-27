// ============================================================================
// HISTORY API SPA ROUTER (Clean deep links + legacy #story-* redirect)
// ============================================================================

export function parseRoute(pathname = window.location.pathname, hash = window.location.hash) {
  // Support legacy #story-1 / #story-easter-1 links gracefully
  if (hash && /^#story-/i.test(hash)) {
    const token = decodeURIComponent(hash.slice(7));
    return { name: "legacy-story", token };
  }

  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/" || clean === "/index.html") {
    return { name: "lessons", section: null };
  }

  if (clean === "/schedule") return { name: "schedule" };

  const lessonsMatch = clean.match(/^\/lessons(?:\/([^/]+))?$/i);
  if (lessonsMatch) {
    return {
      name: "lessons",
      section: lessonsMatch[1] ? decodeURIComponent(lessonsMatch[1]).toLowerCase() : null,
    };
  }

  const lessonMatch = clean.match(/^\/lesson\/([^/]+)(?:\/([^/]+))?$/i);
  if (lessonMatch) {
    return {
      name: "lesson",
      id: decodeURIComponent(lessonMatch[1]),
      section: lessonMatch[2] ? decodeURIComponent(lessonMatch[2]).toLowerCase() : "overview",
    };
  }

  if (clean === "/videos") return { name: "videos" };
  if (clean === "/printables") return { name: "printables" };
  if (clean === "/supplies") return { name: "supplies" };
  if (clean === "/guide") return { name: "guide" };

  return { name: "home" };
}

let routeListener = null;

export function onRouteChange(fn) {
  routeListener = fn;
  window.addEventListener("popstate", () => {
    if (routeListener) routeListener(parseRoute());
  });
}

export function navigate(path, { replace = false, scrollTop = true } = {}) {
  const target = path.startsWith("/") ? path : `/${path}`;
  if (window.location.pathname !== target || window.location.hash) {
    if (replace) {
      window.history.replaceState({}, "", target);
    } else {
      window.history.pushState({}, "", target);
    }
  }
  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (routeListener) routeListener(parseRoute());
}
