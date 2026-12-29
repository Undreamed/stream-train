// Puts the version from the manifest on GitHub as a release: npm run release. Stops if anything is unfinished or private.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { FOLDER, UUID, at } from "./folder.js";

const run = (program, ...args) => execFileSync(program, args, { cwd: at("."), encoding: "utf8" }).trim(), stop = (text) => { console.error(text); process.exit(1); };
const tag = `v${JSON.parse(readFileSync(at(`${FOLDER}/manifest.json`), "utf8")).Version.split(".").slice(0, 3).join(".")}`;
if (run("git", "status", "--porcelain")) stop("Commit your changes first");
if (run("git", "tag", "--list", tag)) stop(`${tag} exists already. Raise the version in the manifest`);
const mails = [...new Set(run("git", "log", "--format=%ae%n%ce").split("\n"))].filter((mail) => !mail.endsWith("noreply.github.com"));
if (mails.length) stop(`Commits show a private address: ${mails.join(", ")}`);
const files = run("git", "ls-files").split("\n").filter((file) => !/\.(png|webp)$/.test(file)), names = [homedir(), homedir().replaceAll("\\", "/"), userInfo().username].map((one) => one.toLowerCase());
const leaks = files.filter((file) => { const text = readFileSync(at(file), "utf8").toLowerCase(); return names.some((name) => text.includes(name)); });
if (leaks.length) stop(`Your user name or home folder is in ${leaks.join(", ")}`);
execFileSync(process.execPath, [at("tools/build.js")], { stdio: "inherit" });
run("git", "push", "origin", "HEAD");
console.log(run("gh", "release", "create", tag, at(`dist/${UUID}.streamDeckPlugin`), "--target", run("git", "rev-parse", "HEAD"), "--title", tag.slice(1), "--notes", "Download the `.streamDeckPlugin` file below and double-click it."));
