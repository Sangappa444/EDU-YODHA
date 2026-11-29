/**
 * Google Drive API utility
 * Uses OAuth2 (refresh token) to grant/revoke viewer-only (no download) access.
 * Operates as the Drive owner (sangappaa92@gmail.com) via their OAuth2 credentials.
 *
 * Required env vars:
 *   GOOGLE_CLIENT_ID
 *   GOOGLE_CLIENT_SECRET
 *   GOOGLE_REFRESH_TOKEN
 */

import { google } from 'googleapis';

function getDriveClient() {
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
