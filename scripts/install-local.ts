import { chmod, copyFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const installDirectory = resolve(
  process.env.SRJ_VIDEO_INSTALL_DIR ?? join(homedir(), ".local", "bin"),
);
const sourcePath = resolve("dist", "srj-video");
const targetPath = join(installDirectory, "srj-video");

await mkdir(installDirectory, { recursive: true });
await copyFile(sourcePath, targetPath);
await chmod(targetPath, 0o755);

console.log(`Installed ${targetPath}`);
