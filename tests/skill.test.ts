import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installSkill, skillMarkdown } from "../src/skill";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

const createTemporaryDirectory = async (): Promise<string> => {
  const directory = await mkdtemp(join(tmpdir(), "srj-video-skill-"));
  temporaryDirectories.push(directory);
  return directory;
};

describe("installSkill", () => {
  test("installs the bundled skill and is idempotent", async () => {
    const skillsDirectory = await createTemporaryDirectory();
    const first = await installSkill({ skillsDirectory });
    const second = await installSkill({ skillsDirectory });

    expect(first.status).toBe("installed");
    expect(second.status).toBe("unchanged");
    expect(await readFile(first.path, "utf8")).toBe(skillMarkdown);
  });

  test("requires force before replacing different content", async () => {
    const skillsDirectory = await createTemporaryDirectory();
    const installed = await installSkill({ skillsDirectory });
    await writeFile(installed.path, "custom skill", "utf8");

    expect(installSkill({ skillsDirectory })).rejects.toThrow("--force");
    const replaced = await installSkill({ skillsDirectory, force: true });

    expect(replaced.status).toBe("installed");
    expect(await readFile(replaced.path, "utf8")).toBe(skillMarkdown);
  });
});
