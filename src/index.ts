#!/usr/bin/env node
import chalk from "chalk";
import { Command } from "commander";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { parse } from "yaml";

const CONFIG_PATH = path.join(
  os.homedir(),
  ".config",
  "loadenvs",
  "variables.yaml",
);

type EnvMap = Record<string, string | number | boolean | null>;

function readYamlEnv(filePath: string): EnvMap {
  if (!fs.existsSync(filePath)) {
    throw new Error(`No such file: ${filePath}`);
  }
  const content = fs.readFileSync(filePath, "utf8");
  const data = parse(content);
  if (!data || typeof data !== "object") {
    throw new Error("YAML content is not a valid object. Expected: key: value");
  }
  return data as EnvMap;
}

function formatAsTable(envs: EnvMap): string {
  const entries = Object.entries(envs);
  if (entries.length === 0) return chalk.dim("(no variables)");
  const keyWidth = Math.max(...entries.map(([k]) => k.length));
  return entries
    .map(([k, v]) => `${chalk.green(k.padEnd(keyWidth))}  ${String(v ?? "")}`)
    .join("\n");
}

function formatAsDotenv(envs: EnvMap): string {
  return Object.entries(envs)
    .map(([k, v]) => `${k}=${escapeDotenvValue(v)}`)
    .join("\n");
}

function escapeDotenvValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Quote if contains spaces or special chars
  if (/[^A-Za-z0-9_\-./]/.test(s)) {
    // escape existing quotes and backslashes
    const esc = s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `"${esc}"`;
  }
  return s;
}

function formatAsExport(envs: EnvMap): string {
  return Object.entries(envs)
    .map(([k, v]) => `export ${k}=${escapeDotenvValue(v)}`)
    .join("\n");
}

function formatAsJson(envs: EnvMap): string {
  return JSON.stringify(envs, null, 2);
}

function run() {
  const program = new Command();
  program
    .name("loadenvvars")
    .description(
      "Lists environment variables from ~/.config/loadenvs/variables.yaml",
    )
    .option("-f, --file <path>", "Alternative YAML path", CONFIG_PATH)
    .option(
      "--format <mode>",
      "Output format: table|dotenv|export|json",
      "table",
    )
    .option("--only <key...>", "Filter by specific keys (space separated)")
    .option("--keys", "Only show variable names", false)
    .showHelpAfterError();

  program.parse(process.argv);
  const opts = program.opts<{
    file: string;
    format: "table" | "dotenv" | "export" | "json";
    only?: string[];
    keys?: boolean;
  }>();

  let envs: EnvMap;
  try {
    envs = readYamlEnv(opts.file);
  } catch (err: any) {
    console.error(chalk.red(`Error: ${err.message}`));
    process.exit(1);
    return;
  }

  // Filter
  if (opts.only && opts.only.length > 0) {
    envs = Object.fromEntries(
      Object.entries(envs).filter(([k]) => opts.only!.includes(k)),
    );
  }

  if (opts.keys) {
    const keys = Object.keys(envs);
    process.stdout.write(keys.join("\n") + "\n");
    return;
  }

  let output = "";
  switch (opts.format) {
    case "dotenv":
      output = formatAsDotenv(envs);
      break;
    case "export":
      output = formatAsExport(envs);
      break;
    case "json":
      output = formatAsJson(envs);
      break;
    case "table":
    default:
      output = formatAsTable(envs);
  }

  process.stdout.write(output + "\n");
}

run();
