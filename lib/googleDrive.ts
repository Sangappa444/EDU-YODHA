/**
 * Google Drive API utility
 * Uses a Service Account to grant/revoke viewer-only (no download) access.
 *
 * Required env vars:
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL
 *   GOOGLE_PRIVATE_KEY  (with \n as newlines)
 *   GOOGLE_DRIVE_OWNER_EMAIL  (owner of the Drive folders, for domain-wide delegation)
 */

import { google } from 'googleapis';

function getDriveClient() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;

  if (!email || !rawKey) {
    throw new Error('Missing GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY env vars.');
  }

  const privateKey = rawKey.replace(/\\n/g, '\n');

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: email,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/drive'],
    // Uncomment for domain-wide delegation (Google Workspace):
    // clientOptions: { subject: process.env.GOOGLE_DRIVE_OWNER_EMAIL },
  });

  return google.drive({ version: 'v3', auth });
}

/**
 * Restrict the folder so viewers CANNOT download, print, or copy.
 * Call this once per folder (safe to call multiple times — idempotent).
 */
async function restrictFolderDownload(folderId: string): Promise<void> {
  const drive = getDriveClient();
  try {
    await drive.files.update({
      fileId: folderId,
      requestBody: {
        copyRequiresWriterPermission: true, // blocks download/copy for viewers
      },
      fields: 'id,copyRequiresWriterPermission',
    });
  } catch (err) {
    // Non-fatal — log but don't block the permission grant
    console.warn('[Drive] Could not set copyRequiresWriterPermission:', err);
  }
}

/**
 * Grant VIEW-ONLY access (no download, no copy).
 * Returns the permission ID on success.
 */
export async function grantDriveAccess(
  folderId: string,
  studentGoogleEmail: string
): Promise<string> {
  const drive = getDriveClient();

  // 1. Enforce view-only restriction on the folder first
  await restrictFolderDownload(folderId);

  // 2. Grant reader (viewer) permission
  const res = await drive.permissions.create({
    fileId: folderId,
    sendNotificationEmail: true,
    requestBody: {
      type: 'user',
      role: 'reader',       // view-only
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

/** Check whether a permission already exists (idempotency guard). */
export async function permissionExists(
  folderId: string,
  studentGoogleEmail: string
): Promise<{ exists: boolean; permissionId: string }> {
  const drive = getDriveClient();
  const res = await drive.permissions.list({
    fileId: folderId,
    fields: 'permissions(id,emailAddress,role)',
  });

  const match = (res.data.permissions ?? []).find(
    (p) => p.emailAddress?.toLowerCase() === studentGoogleEmail.toLowerCase()
  );

  if (match?.id) return { exists: true, permissionId: match.id };
  return { exists: false, permissionId: '' };
}

/** Build a human-visible Drive folder URL from its ID. */
export function driveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${folderId}`;
}
