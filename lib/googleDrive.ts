/**
 * Google Drive API utility
 * Uses OAuth2 (refresh token) to grant/revoke viewer-only (no download) access
 * and automatically clone folders into fresh batches when capacity is reached.
 * Operates as the Drive owner (sangappaa92@gmail.com) via their OAuth2 credentials.
 *
 * Required env vars:
 *   GOOGLE_CLIENT_ID
 *   GOOGLE_CLIENT_SECRET
 *   GOOGLE_REFRESH_TOKEN
 */

import { google, drive_v3 } from 'googleapis';

const FOLDER_MIME = 'application/vnd.google-apps.folder';

function getDriveClient(): drive_v3.Drive {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REFRESH_TOKEN env vars.');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  return google.drive({ version: 'v3', auth: oauth2Client });
}

/**
 * Grant VIEW-ONLY access (no download, no copy).
 * Note: Google Drive API only supports copyRequiresWriterPermission on individual files
 * (which is enforced during folder cloning), not on folder MIME types.
 * Returns the permission ID on success.
 */
export async function grantDriveAccess(
  folderId: string,
  studentGoogleEmail: string
): Promise<string> {
  const drive = getDriveClient();

  // Grant reader (viewer) permission
  const res = await drive.permissions.create({
    fileId: folderId,
    sendNotificationEmail: true,
    requestBody: {
      type: 'user',
      role: 'reader', // view-only
      emailAddress: studentGoogleEmail,
    },
    fields: 'id',
  });

  const permissionId = res.data.id;
  if (!permissionId) throw new Error('Drive API returned no permission ID.');
  return permissionId;
}

/** Revoke a previously granted permission. */
export async function revokeDriveAccess(
  folderId: string,
  permissionId: string
): Promise<void> {
  const drive = getDriveClient();
  await drive.permissions.delete({ fileId: folderId, permissionId });
}

/**
 * Check whether a permission already exists (idempotency guard).
 * Paginates across all permissions (handles >100 buyers per folder).
 */
export async function permissionExists(
  folderId: string,
  studentGoogleEmail: string
): Promise<{ exists: boolean; permissionId: string }> {
  const drive = getDriveClient();
  const targetEmail = studentGoogleEmail.trim().toLowerCase();
  let pageToken: string | undefined;

  do {
    const res = await drive.permissions.list({
      fileId: folderId,
      pageSize: 100,
      pageToken,
      fields: 'nextPageToken,permissions(id,emailAddress,role)',
    });

    const match = (res.data.permissions ?? []).find(
      (p) => p.emailAddress?.toLowerCase() === targetEmail
    );
    if (match?.id) return { exists: true, permissionId: match.id };

    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return { exists: false, permissionId: '' };
}

/**
 * Copy all files and subfolders from sourceFolderId into destinationFolderId,
 * preserving view-only download restriction on every copied item.
 */
async function copyFolderContents(
  drive: drive_v3.Drive,
  sourceFolderId: string,
  destinationFolderId: string
): Promise<void> {
  let pageToken: string | undefined;

  do {
    const listRes = await drive.files.list({
      q: `'${sourceFolderId}' in parents and trashed = false`,
      pageSize: 100,
      pageToken,
      fields: 'nextPageToken,files(id,name,mimeType)',
    });

    const files = (listRes.data.files ?? []).filter((f) => f.id && f.name);
    const subfolders = files.filter((f) => f.mimeType === FOLDER_MIME);
    const regularFiles = files.filter(
      (f) => f.mimeType !== FOLDER_MIME && f.mimeType !== 'application/vnd.google-apps.shortcut'
    );

    // Copy regular files in parallel batches of 8 for fast serverless execution
    const CONCURRENCY = 8;
    for (let i = 0; i < regularFiles.length; i += CONCURRENCY) {
      const batch = regularFiles.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map((file) =>
          drive.files.copy({
            fileId: file.id!,
            requestBody: {
              name: file.name!,
              parents: [destinationFolderId],
              copyRequiresWriterPermission: true,
            },
            fields: 'id',
          })
        )
      );
    }

    for (const folder of subfolders) {
      const subRes = await drive.files.create({
        requestBody: {
          name: folder.name!,
          mimeType: FOLDER_MIME,
          parents: [destinationFolderId],
        },
        fields: 'id',
      });
      if (subRes.data.id) {
        await copyFolderContents(drive, folder.id!, subRes.data.id);
      }
    }

    pageToken = listRes.data.nextPageToken ?? undefined;
  } while (pageToken);
}

/**
 * Create a clean duplicate batch folder in Google Drive containing copies
 * of all files/subfolders from sourceFolderId (with no existing buyer permissions).
 */
export async function cloneDriveFolder(
  sourceFolderId: string,
  newFolderName: string
): Promise<string> {
  const drive = getDriveClient();

  // Place the clone next to the source folder if it has a parent
  const srcMeta = await drive.files.get({
    fileId: sourceFolderId,
    fields: 'id,name,parents',
  });

  const newFolderRes = await drive.files.create({
    requestBody: {
      name: newFolderName,
      mimeType: FOLDER_MIME,
      parents: srcMeta.data.parents?.length ? srcMeta.data.parents : undefined,
    },
    fields: 'id',
  });

  const newFolderId = newFolderRes.data.id;
  if (!newFolderId) {
    throw new Error('Failed to create backup Drive folder.');
  }

  await copyFolderContents(drive, sourceFolderId, newFolderId);
  return newFolderId;
}

/** Count total permissions currently on a Drive folder (including manual shares). */
export async function countDrivePermissions(folderId: string): Promise<number> {
  const drive = getDriveClient();
  let count = 0;
  let pageToken: string | undefined;

  do {
    const res = await drive.permissions.list({
      fileId: folderId,
      pageSize: 100,
      pageToken,
      fields: 'nextPageToken,permissions(id)',
    });
    count += (res.data.permissions ?? []).length;
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return count;
}

/** Detect Google Drive sharing quota / per-folder capacity errors. */
export function isFolderCapacityError(err: unknown): boolean {
  const e = err as {
    message?: string;
    cause?: { message?: string };
    response?: { data?: unknown };
    errors?: Array<{ message?: string; reason?: string }>;
  } | null;

  const combined = [
    String(err),
    e?.message ?? '',
    e?.cause?.message ?? '',
    JSON.stringify(e?.response?.data ?? ''),
    JSON.stringify(e?.errors ?? ''),
  ]
    .join(' ')
    .toLowerCase();

  return (
    combined.includes('individual recipients') ||
    combined.includes('that many') ||
    combined.includes('google groups') ||
    combined.includes('sharing quota') ||
    combined.includes('share limit') ||
    combined.includes('too many') ||
    combined.includes('cannot share with') ||
    combined.includes('teamdrive') ||
    (combined.includes('permission') && combined.includes('limit'))
  );
}

/** Detect permanent invalid/non-Google email errors from Google Drive so retries don't loop unnecessarily. */
export function isPermanentEmailError(err: unknown): boolean {
  const e = err as {
    message?: string;
    response?: { data?: unknown };
  } | null;
  const combined = [
    String(err),
    e?.message ?? '',
    JSON.stringify(e?.response?.data ?? ''),
  ]
    .join(' ')
    .toLowerCase();

  return (
    combined.includes('invalid email') ||
    combined.includes('no google account') ||
    combined.includes('do not have a google account') ||
    combined.includes('not a valid email') ||
    combined.includes('cannot share with a non-google')
  );
}

/** Build a human-visible Drive folder URL from its ID. */
export function driveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${folderId}`;
}
