export interface ShellInfo {
  cmd: string;
  args: string[];
  setPs1: boolean;
}

export function resolveShell(override?: string): ShellInfo {
  if (process.platform !== "win32") {
    const cmd = override ?? process.env.SHELL ?? "/bin/bash";
    return { cmd, args: ["--login"], setPs1: true };
  }
  return { cmd: override ?? "cmd.exe", args: [], setPs1: false };
}

export function buildEnv(extra?: Record<string, string>, setPs1 = false): Record<string, string> {
  const env: Record<string, string> = {
    ...(Object.fromEntries(
      Object.entries(process.env).filter(([, v]) => v !== undefined)
    ) as Record<string, string>),
    TERM: "xterm-256color",
    COLORTERM: "truecolor",
  };
  if (setPs1) env.PS1 = "\\n\\[\\e[32;1m\\]\\w\\[\\e[0m\\]$ ";
  if (extra) Object.assign(env, extra);
  return env;
}
