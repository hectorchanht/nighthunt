// Shared by every source-reading test: the shipped play/ files as text.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const play = join(root, "play");
/** One file under play/ as text. */
export const playSrc = (name) => readFileSync(join(play, name), "utf8");
/** How many times sub occurs in s. */
export const count = (s, sub) => s.split(sub).length - 1;
