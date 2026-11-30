import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function spawnDetached(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });

    child.once('error', (err) => reject(err));
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

async function findTuxGuitarBinary(): Promise<string | null> {
  const envPath = process.env.TUXGUITAR_PATH?.trim();
  if (envPath && (await fileExists(envPath))) {
    return envPath;
  }

  const candidates: string[] = [];

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA ?? '';
    const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';

    candidates.push(
      path.join(programFiles, 'tuxguitar', 'tuxguitar.exe'),
      path.join(programFiles, 'TuxGuitar', 'tuxguitar.exe'),
      path.join(programFilesX86, 'tuxguitar', 'tuxguitar.exe'),
      path.join(programFilesX86, 'TuxGuitar', 'tuxguitar.exe')
    );
    if (localAppData) {
      candidates.push(
        path.join(localAppData, 'Programs', 'tuxguitar', 'tuxguitar.exe'),
        path.join(localAppData, 'Programs', 'TuxGuitar', 'tuxguitar.exe')
      );
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/TuxGuitar.app/Contents/MacOS/TuxGuitar');
  } else {
    candidates.push('/usr/bin/tuxguitar', '/usr/local/bin/tuxguitar', '/snap/bin/tuxguitar');
  }

  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Opens a local Guitar Pro tab file in TuxGuitar (or the OS default application as fallback).
 */
export async function openInTuxGuitar(
  filePath: string
): Promise<{ openedWith: 'tuxguitar' | 'system-default' }> {
  const binaryPath = await findTuxGuitarBinary();
  if (binaryPath) {
    await spawnDetached(binaryPath, [filePath]);
    return { openedWith: 'tuxguitar' };
  }

  // Try PATH command `tuxguitar` on POSIX/Windows before falling back to OS default handler
  try {
    await spawnDetached('tuxguitar', [filePath]);
    return { openedWith: 'tuxguitar' };
  } catch {
    // Not in PATH; fall back to OS default handler
  }

  if (process.platform === 'win32') {
    await spawnDetached('powershell', [
      '-NoProfile',
      '-Command',
      'Start-Process -FilePath $args[0]',
      '--',
      filePath,
    ]);
    return { openedWith: 'system-default' };
  }

  if (process.platform === 'darwin') {
    try {
      await spawnDetached('open', ['-a', 'TuxGuitar', filePath]);
      return { openedWith: 'tuxguitar' };
    } catch {
      await spawnDetached('open', [filePath]);
      return { openedWith: 'system-default' };
    }
  }

  await spawnDetached('xdg-open', [filePath]);
  return { openedWith: 'system-default' };
}

/**
 * Opens a local folder in the operating system's file explorer.
 */
export async function openFolderInOS(dirPath: string): Promise<void> {
  if (process.platform === 'win32') {
    await spawnDetached('explorer.exe', [dirPath]);
    return;
  }

  if (process.platform === 'darwin') {
    await spawnDetached('open', [dirPath]);
    return;
  }

  await spawnDetached('xdg-open', [dirPath]);
}
