import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import skillMarkdown from "../skill/SKILL.md" with { type: "text" };

export { skillMarkdown };

export type InstallSkillOptions = {
  skillsDirectory?: string;
  force?: boolean;
};

export type InstallSkillResult = {
  path: string;
  status: "installed" | "unchanged";
};

export const getDefaultSkillsDirectory = (): string => {
  const trimmedCodexHome = process.env.CODEX_HOME?.trim();
  const codexHome = trimmedCodexHome
    ? resolve(trimmedCodexHome)
    : join(homedir(), ".codex");
  return join(codexHome, "skills");
};

export const installSkill = async (
  options: InstallSkillOptions = {},
): Promise<InstallSkillResult> => {
  const skillsDirectory = resolve(
    options.skillsDirectory ?? getDefaultSkillsDirectory(),
  );
  const skillDirectory = join(skillsDirectory, "srj-video");
  const skillPath = join(skillDirectory, "SKILL.md");

  let existing: string | undefined;
  try {
    existing = await readFile(skillPath, "utf8");
  } catch (error) {
    if (!isMissingFileError(error)) throw error;
  }

  if (existing === skillMarkdown) {
    return { path: skillPath, status: "unchanged" };
  }
  if (existing !== undefined && !options.force) {
    throw new Error(
      `A different skill already exists at "${skillPath}". Use --force to replace it.`,
    );
  }

  await mkdir(skillDirectory, { recursive: true });
  await writeFile(skillPath, skillMarkdown, "utf8");
  return { path: skillPath, status: "installed" };
};

const isMissingFileError = (error: unknown): boolean =>
  error instanceof Error && "code" in error && error.code === "ENOENT";
