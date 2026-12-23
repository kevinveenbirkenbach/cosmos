import {existsSync, readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

export const LIMIT = 65535;

export const clean = (text) => text.replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, "");

export const title = (lines) => {
  const count = (result) => lines.filter((entry) => entry.startsWith(`${result} `)).length;
  return `${count("pass")} passed, ${count("fail")} failed, ${count("skip")} skipped`;
};

export const clip = (lines, limit) => {
  const text = lines.join("\n");
  if (text.length <= limit) {
    return text;
  }
  const room = limit - `\n${lines.length} more lines dropped`.length;
  let kept = 0;
  let size = -1;
  while (size + 1 + lines[kept].length <= room) {
    size += 1 + lines[kept].length;
    kept += 1;
  }
  return [...lines.slice(0, kept), `${lines.length - kept} more lines dropped`].join("\n");
};

const required = (env, key) => {
  if (!env[key]) {
    throw new Error(`${key} is not set; test-list.yml passes it to the posting step`);
  }
  return env[key];
};

const named = (entry) => {
  const cut = entry.indexOf("=");
  if (cut < 1 || cut === entry.length - 1) {
    throw new Error(`LIST_FILES holds "${entry}"; test-list.yml writes every line as <check run>=<file>`);
  }
  return {name: entry.slice(0, cut), file: entry.slice(cut + 1)};
};

const send = async (env, request, {name, file}) => {
  const lines = clean(readFileSync(file, "utf8")).split("\n").filter((entry) => entry !== "");
  const heading = title(lines);
  const response = await request(`https://api.github.com/repos/${required(env, "GITHUB_REPOSITORY")}/check-runs`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${required(env, "GITHUB_TOKEN")}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      name,
      head_sha: required(env, "HEAD_SHA"),
      status: "completed",
      conclusion: "neutral",
      output: {title: heading, summary: heading, text: clip(lines, LIMIT)},
    }),
  });
  if (!response.ok) {
    throw new Error(`check run request failed: ${response.status} ${await response.text()}`);
  }
};

export const post = async (env, request) => {
  const conclusion = required(env, "CONCLUSION");
  const lists = required(env, "LIST_FILES").split("\n").filter((entry) => entry !== "").map(named);
  if (conclusion === "cancelled") {
    return {posted: [], missing: []};
  }
  const posted = lists.filter(({file}) => existsSync(file));
  for (const list of posted) {
    await send(env, request, list);
  }
  return {posted, missing: lists.filter((list) => !posted.includes(list))};
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {missing} = await post(process.env, fetch);
  missing.forEach(({name, file}) => console.log(`::warning::${name} is not posted, because ${file} does not exist; its part of CI ended without a list`));
}
