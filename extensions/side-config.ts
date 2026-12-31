import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";

export const SIDE_BUILTIN_TOOL_NAMES = ["read", "bash", "edit", "write", "grep", "find", "ls", "powershell"] as const;

const LayoutMode = z.enum(["window", "full"]);
const BuiltinToolName = z.enum(SIDE_BUILTIN_TOOL_NAMES);
const WorkspaceSchema = z.enum(["local", "ssh"], { message: '"workspace" must be "local" or "ssh".' });
const SourceListSchema = z.array(z.string().trim().min(1));
const ToolsSchema = z.array(BuiltinToolName);
const ShortcutValue = z.union([z.string(), z.array(z.string())]);

const OverlaySchema = z.union([
  LayoutMode.transform((mode) => ({ width: mode, height: mode })),
  z.object({ width: LayoutMode.optional(), height: LayoutMode.optional() }).strict(),
]);

const ShortcutsSchema = z
  .object({
    toggle: ShortcutValue.optional(),
    width: ShortcutValue.optional(),
    height: ShortcutValue.optional(),
    quit: ShortcutValue.optional(),
  })
  .strict();

// Validate top-level shape + allowed keys here; each reader validates only the key(s) it consumes
// so an unrelated invalid field cannot break another setting.
const RawConfigSchema = z
  .object({
    extensions: z.unknown().optional(),
    providerExtensions: z.unknown().optional(),
    tools: z.unknown().optional(),
    workspace: z.unknown().optional(),
    overlay: z.unknown().optional(),
    shortcuts: z.unknown().optional(),
  })
  .strict();

export type SideBuiltinToolName = z.infer<typeof BuiltinToolName>;
export type SideOverlayLayoutMode = z.infer<typeof LayoutMode>;
export type SideShortcutRaw = string | readonly string[];
type SideOverlayConfig = { width: SideOverlayLayoutMode; height: SideOverlayLayoutMode };
type SideShortcutsConfig = Partial<Record<"toggle" | "width" | "height" | "quit", SideShortcutRaw>>;
type SideSourceList = "extensions" | "providerExtensions";
type RawSideConfig = z.infer<typeof RawConfigSchema>;

/** Resolve local paths relative to the config that owns them, not process.cwd(). */
function resolveSource(source: string, configPath: string): string {
  if (source.startsWith("npm:") || source.startsWith("git:")) return source;
  if (source.startsWith("~/")) return join(homedir(), source.slice(2));
  return resolve(dirname(configPath), source);
}

function parseRawConfig(text: string, path: string): RawSideConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`Invalid Side config ${path}: expected JSON.`);
  }
  const parsed = RawConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid Side config ${path}: ${parsed.error.issues[0]?.message ?? "invalid config"}`);
  }
  return parsed.data;
}

function parseField<T>(schema: z.ZodType<T>, value: unknown, path: string, fallbackMessage?: string): T | undefined {
  if (value === undefined) return undefined;
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid Side config ${path}: ${fallbackMessage ?? parsed.error.issues[0]?.message ?? "invalid value"}`);
  }
  return parsed.data;
}

async function readRawConfig(path: string): Promise<RawSideConfig | undefined> {
  try {
    return parseRawConfig(await readFile(path, "utf8"), path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    if (error instanceof Error && error.message.startsWith("Invalid Side config ")) throw error;
    throw new Error(`Cannot read Side config ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Project lists replace global lists, including an explicit empty list. */
async function readSourceList(
  list: SideSourceList,
  options: { cwd: string; agentDir: string; projectTrusted: boolean },
): Promise<string[]> {
  const globalPath = join(options.agentDir, "sidechat.json");
  const projectPath = join(options.cwd, ".pi", "sidechat.json");
  const readOne = async (path: string) => {
    const raw = await readRawConfig(path);
    const items = parseField(SourceListSchema, raw?.[list], path, `"${list}" must be an array of nonempty source strings.`);
    return items ? [...new Set(items.map((source) => resolveSource(source, path)))] : undefined;
  };
  const globalList = await readOne(globalPath);
  const projectList = options.projectTrusted ? await readOne(projectPath) : undefined;
  return projectList ?? globalList ?? [];
}

export async function readSideExtensionSources(options: {
  cwd: string;
  agentDir: string;
  projectTrusted: boolean;
}): Promise<string[]> {
  return readSourceList("extensions", options);
}

/**
 * Extensions whose model provider must be registered in the child itself. Providers
 * such as pi-cursor-sdk only serve requests from a session where their extension is bound.
 */
export async function readSideProviderExtensionSources(options: {
  cwd: string;
  agentDir: string;
  projectTrusted: boolean;
}): Promise<string[]> {
  return readSourceList("providerExtensions", options);
}

/** Project lists replace global lists, including an explicit empty list. */
export async function readSideTools(options: {
  cwd: string;
  agentDir: string;
  projectTrusted: boolean;
}): Promise<SideBuiltinToolName[] | undefined> {
  const readOne = async (path: string) => {
    const raw = await readRawConfig(path);
    const items = parseField(
      ToolsSchema,
      raw?.tools,
      path,
      `"tools" must be an array of built-in tool names (${SIDE_BUILTIN_TOOL_NAMES.join(", ")}).`,
    );
    return items ? [...new Set(items)] : undefined;
  };
  const globalTools = await readOne(join(options.agentDir, "sidechat.json"));
  const projectTools = options.projectTrusted ? await readOne(join(options.cwd, ".pi", "sidechat.json")) : undefined;
  return projectTools ?? globalTools;
}

/** Workspace selection is independent of extension tool loading, including ask mode. */
export async function readSideWorkspaceMode(options: {
  cwd: string;
  agentDir: string;
  projectTrusted: boolean;
}): Promise<"local" | "ssh"> {
  const readOne = async (path: string) => parseField(WorkspaceSchema, (await readRawConfig(path))?.workspace, path);
  const globalMode = await readOne(join(options.agentDir, "sidechat.json"));
  const projectMode = options.projectTrusted ? await readOne(join(options.cwd, ".pi", "sidechat.json")) : undefined;
  return projectMode ?? globalMode ?? "local";
}

export async function readSideOverlayConfig(options: {
  cwd: string;
  agentDir: string;
  projectTrusted: boolean;
}): Promise<SideOverlayConfig> {
  const readOne = async (path: string) => {
    try {
      return parseField(OverlaySchema, (await readRawConfig(path))?.overlay, path);
    } catch (error) {
      console.warn(`pi-sidechat: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  };
  const globalOverlay = await readOne(join(options.agentDir, "sidechat.json"));
  const projectOverlay = options.projectTrusted ? await readOne(join(options.cwd, ".pi", "sidechat.json")) : undefined;
  return {
    width: projectOverlay?.width ?? globalOverlay?.width ?? "window",
    height: projectOverlay?.height ?? globalOverlay?.height ?? "window",
  };
}

export function readGlobalSideShortcutsSync(agentDir: string): SideShortcutsConfig {
  const path = join(agentDir, "sidechat.json");
  try {
    const raw = parseRawConfig(readFileSync(path, "utf8"), path);
    return parseField(ShortcutsSchema, raw.shortcuts, path) ?? {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn(`pi-sidechat: ${error instanceof Error ? error.message : String(error)}`);
    }
    return {};
  }
}
