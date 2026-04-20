import fs from "fs/promises";

export async function cleanup(workDir: string): Promise<void> {
  try {
    await fs.rm(workDir, { recursive: true, force: true });
  } catch (err) {
    console.warn("[cleanup] Failed to remove", workDir, err);
  }
}
