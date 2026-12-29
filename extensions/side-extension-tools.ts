import { realpath } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  DefaultPackageManager,
  DefaultResourceLoader,
  SettingsManager,
  type ResourceLoader,
} from "@earendil-works/pi-coding-agent";

export { readSideExtensionSources, readSideProviderExtensionSources, readSideWorkspaceMode } from "./side-config";

async function canonicalPath(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    return resolve(path);
  }
}

/** Drops every tool a provider extension registers, at load time or later. */
class DiscardedToolMap<K, V> extends Map<K, V> {
  override set(): this {
    return this;
  }
}

/**
 * Resolve the allowlist before running any extension factories. Remote packages
 * have a Side-owned install root so Pi's factory cache cannot reuse the parent's
 * module globals. Local sources already loaded by the parent are rejected.
 */
export async function loadSideExtensionResources(options: {
  cwd: string;
  agentDir: string;
  sources: string[];
  /** Loaded for their model providers and lifecycle only; their tools are never registered. */
  providerSources?: string[];
  parentExtensionPaths: string[];
}): Promise<ResourceLoader> {
  const agentDir = join(options.agentDir, "side");
  const settingsManager = SettingsManager.inMemory();
  const packages = new DefaultPackageManager({ cwd: options.cwd, agentDir, settingsManager });
  const resolveSources = async (sources: readonly string[]) => {
    const selected = new Set<string>();
    for (const source of sources) {
      const resolved = await packages.resolveExtensionSources([source], { temporary: true });
      const paths = resolved.extensions.filter((resource) => resource.enabled).map((resource) => resource.path);
      if (paths.length === 0) throw new Error(`Side source ${source} did not resolve to any extensions.`);
      for (const path of paths) selected.add(path);
    }
    return selected;
  };
  const toolPaths = await resolveSources(options.sources);
  const providerPaths = await resolveSources(options.providerSources ?? []);
  const paths = [...new Set([...toolPaths, ...providerPaths])];
  const parentPaths = new Set(await Promise.all(options.parentExtensionPaths.map(canonicalPath)));
  for (const path of paths) {
    if (parentPaths.has(await canonicalPath(path))) {
      throw new Error(
        `Side cannot reload the parent's extension ${path}: Pi can share its module state. Use an npm: or git: source for a separate Side install.`,
      );
    }
  }
  const loader = new DefaultResourceLoader({
    cwd: options.cwd,
    agentDir,
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
    additionalExtensionPaths: paths,
  });
  await loader.reload();
  // An extension listed in both lists keeps its tools.
  const toolExtensionPaths = new Set(await Promise.all([...toolPaths].map(canonicalPath)));
  const providerOnlyPaths = new Set(
    (await Promise.all([...providerPaths].map(canonicalPath))).filter((path) => !toolExtensionPaths.has(path)),
  );
  for (const extension of loader.getExtensions().extensions) {
    if (providerOnlyPaths.has(await canonicalPath(extension.path))) {
      extension.tools = new DiscardedToolMap();
    }
  }
  return loader;
}
