import { builtFiles, readWranglerConfig } from "./helpers/dist";
import { describe, expect, it } from "vitest";

const host = "proxy.wxx9248.top";
const zone = "wxx9248.top";
const indexSuffix = "index.html";

// The URL path Cloudflare serves a built file at.
const servedPath = (file: string): string => {
  if (file === indexSuffix) {
    return "/";
  }
  if (file.endsWith(`/${indexSuffix}`)) {
    return `/${file.slice(0, -indexSuffix.length)}`;
  }
  return `/${file}`;
};

/*
 * Mirrors Workers Routes: the host is dropped, a trailing * matches any
 * suffix, anything else matches the whole path (no query strings involved).
 */
const routeCovers = (pattern: string, path: string): boolean => {
  const withoutHost = pattern.slice(pattern.indexOf("/"));
  return withoutHost.endsWith("*")
    ? path.startsWith(withoutHost.slice(0, -1))
    : path === withoutHost;
};

describe("routeCovers", () => {
  it("matches the root route only at the root", () => {
    expect(routeCovers(`${host}/`, "/")).toBe(true);
    expect(routeCovers(`${host}/`, "/x")).toBe(false);
  });

  it("matches a trailing * as a prefix", () => {
    expect(routeCovers(`${host}/a*`, "/a")).toBe(true);
    expect(routeCovers(`${host}/a*`, "/ab/")).toBe(true);
    expect(routeCovers(`${host}/a*`, "/b")).toBe(false);
  });
});

describe("servedPath", () => {
  it("maps built files to the URLs they are served at", () => {
    expect(servedPath("index.html")).toBe("/");
    expect(servedPath("a/index.html")).toBe("/a/");
    expect(servedPath("_astro/x.js")).toBe("/_astro/x.js");
  });
});

describe("wrangler.jsonc", () => {
  const config = readWranglerConfig();
  const routes = config.routes ?? [];
  const covered = (path: string): boolean =>
    routes.some(({ pattern }) => routeCovers(pattern, path));

  it("is the Worker named proxy", () => {
    expect(config.name).toBe("proxy");
  });

  it("routes exactly proxy.wxx9248.top/ in the wxx9248.top zone", () => {
    // Cloudflare's key, not ours to rename
    // eslint-disable-next-line camelcase
    expect(routes).toEqual([{ pattern: `${host}/`, zone_name: zone }]);
  });

  it("covers every built file", () => {
    expect(
      builtFiles()
        .map(servedPath)
        .filter((path) => !covered(path))
    ).toEqual([]);
  });

  it("leaves every other path to the origin", () => {
    const paths = [
      "/x",
      "/sub/abc",
      "/index.html",
      "/favicon.ico",
      "/robots.txt"
    ];
    expect(paths.filter(covered)).toEqual([]);
  });

  it("keeps static asset requests free: no Worker code, no cache", () => {
    expect(config).not.toHaveProperty("main");
    expect(config).not.toHaveProperty("cache");
    expect(config.assets).not.toHaveProperty("run_worker_first");
    expect(config.assets).not.toHaveProperty("not_found_handling");
    expect(config.assets?.directory).toBe("./dist");
  });
});
