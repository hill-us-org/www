/** Canonical path for a route, without `.html` or a trailing slash. */
export function pagePath(pathname: string): string {
  let path = pathname;
  path = path.replace(/\/index\.html$/, "/");
  path = path.replace(/\.html$/, "");
  path = path.replace(/\/index$/, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}
