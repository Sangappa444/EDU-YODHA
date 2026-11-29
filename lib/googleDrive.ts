/**
 * Google Drive API utility
 * Uses a Service Account (or OAuth2) to grant/revoke viewer access to Drive folders.
 *
 * IMPORTANT – The service account must have DOMAIN-WIDE DELEGATION if the Drive
 * folders are owned by a Google Workspace account, OR the owner must have shared
 * the folders with the service account first.
 *
 * Required env vars:
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL  – e.g. eduyodha-drive@project.iam.gserviceaccount.com
 *   GOOGLE_PRIVATE_KEY            – The private key from the service account JSON (with \n as newlines)
 *   GOOGLE_DRIVE_OWNER_EMAIL      – The Gmail/Workspace account that OWNS the Drive folders
 *                                   (used as impersonation subject when domain-wide delegation is ON)
 */

import { google } from 'googleapis';

function getDriveClient() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;

  if (!email || !rawKey) {
    throw new Error('Missing GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY env vars.');
  }

  // Replace literal \n from env var storage with real newlines
  const privateKey = rawKey.replace(/\\n/g, '\n');

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: email,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/drive'],
    // If using domain-wide delegation, uncomment:
    // clientOptions: { subject: process.env.GOOGLE_DRIVE_OWNER_EMAIL },
  });

  return google.drive({ version: 'v3', auth });
}

/** Grant Viewer access. Returns the permission ID on success. */
export async function grantDriveAccess(
  folderId: string,
  studentGoogleEmail: string
): Promise<string> {
  const drive = getDriveClient();

  const res = await drive.permissions.create({
    fileId: folderId,
    sendNotificationEmail: true,
    requestBody: {
      type: 'user',
      role: 'reader',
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
