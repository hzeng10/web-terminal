#!/usr/bin/env node
import { parseArgs } from "util";
import { startTerminalServer } from "./index.js";

const { values } = parseArgs({
  options: {
    port: { type: "string", short: "p", default: "3001" },
    workspace: { type: "string", short: "w", default: process.cwd() },
    shell: { type: "string", short: "s" },
    origin: { type: "string", short: "o", multiple: true },
    help: { type: "boolean", short: "h" },
  },
  allowPositionals: false,
});

if (values.help) {
  console.log(`
Usage: web-terminal-server [options]

Options:
  -p, --port <number>      Port to listen on (default: 3001)
  -w, --workspace <path>   Initial working directory for shells (default: cwd)
  -s, --shell <path>       Shell executable path (default: $SHELL or bash)
  -o, --origin <url>       Allowed origin; repeat for multiple (default: all origins)
  -h, --help               Show this help
`);
  process.exit(0);
}

await startTerminalServer({
  port: parseInt(values.port!, 10),
  workspace: values.workspace,
  shell: values.shell,
  allowedOrigins: values.origin?.length ? values.origin : "*",
});
