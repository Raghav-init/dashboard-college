/**
 * College Dashboard — Per-user Gmail Sync (Google Apps Script)
 *
 * Open-source template: each user installs this in the EXACT Gmail account
 * whose emails they want to sync (usually your college Gmail account).
 * Note: Your College Dashboard login can be any Google account — only this
 * Apps Script must be created and run inside the target Gmail mailbox.
 *
 * Set these two Script Properties (Project Settings -> Script properties):
 *   DASHBOARD_URL  = https://your-instance.onrender.com
 *   SYNC_TOKEN     = <personal token generated on /settings>
 *
 * Then add a Time-driven trigger for syncNewEmails (Every hour, or every 30 min).
 * Fetches mail newer than 20 days without the "DashboardSynced" label (read OR unread),
 * in small batches of 10 so requests stay fast and avoid AI rate limits.
 *
 * IMPORTANT: Messages are labeled "DashboardSynced" ONLY after the server
 * confirms each id in acknowledged_ids. Unprocessed emails stay unlabeled
 * and are automatically retried on the next run (never lost).
 */

const SYNC_LABEL_NAME = "DashboardSynced";
const MAX_MESSAGES_PER_RUN = 10;
const SEARCH_QUERY = "newer_than:20d -label:" + SYNC_LABEL_NAME;

function getOrCreateLabel_(name) {
  let label = GmailApp.getUserLabelByName(name);
  if (!label) {
    label = GmailApp.createLabel(name);
  }
  return label;
}

function isSensitiveClientSide_(subject, body) {
  const text = (subject + " " + body).toLowerCase();
  return /\b(otp|one[- ]time password|verification code|password reset|reset your password|2fa code|login code)\b/.test(
    text
  );
}

function buildGmailUrl_(msgId, accountEmail) {
  if (accountEmail) {
    return (
      "https://mail.google.com/mail/?authuser=" +
      encodeURIComponent(accountEmail) +
      "#all/" +
      msgId
    );
  }
  return "https://mail.google.com/mail/u/0/#all/" + msgId;
}

function syncNewEmails() {
  const props = PropertiesService.getScriptProperties();
  const dashboardUrl = (props.getProperty("DASHBOARD_URL") || "").replace(/\/+$/, "");
  const syncToken = (props.getProperty("SYNC_TOKEN") || "").trim();

  if (!dashboardUrl || !syncToken) {
    throw new Error(
      "Set DASHBOARD_URL and SYNC_TOKEN in Project Settings -> Script properties."
    );
  }

  // Used only for ?authuser=<email> so Gmail links open this exact mailbox on every device.
  const accountEmail = (
    Session.getActiveUser().getEmail() ||
    Session.getEffectiveUser().getEmail() ||
    ""
  ).trim();

  const label = getOrCreateLabel_(SYNC_LABEL_NAME);
  const threads = GmailApp.search(SEARCH_QUERY, 0, MAX_MESSAGES_PER_RUN);
  if (threads.length === 0) {
    console.log("No new mail to sync.");
    return;
  }

  const payloadEmails = [];
  const messageById = {};

  for (let i = 0; i < threads.length; i++) {
    const thread = threads[i];
    const messages = thread.getMessages();
    const latest = messages[messages.length - 1];
    const msgId = latest.getId();
    const subject = (latest.getSubject() || "(No subject)").slice(0, 480);
    const plainBody = (latest.getPlainBody() || "").slice(0, 6000);

    // Client-side pre-check so OTP/password emails never even leave Gmail
    if (isSensitiveClientSide_(subject, plainBody)) {
      thread.addLabel(label);
      continue;
    }

    payloadEmails.push({
      gmail_message_id: msgId,
      subject: subject,
      sender: (latest.getFrom() || "").slice(0, 280),
      body: plainBody,
      received_at: latest.getDate().toISOString(),
      gmail_url: buildGmailUrl_(msgId, accountEmail),
    });
    messageById[msgId] = thread;
  }

  if (payloadEmails.length === 0) {
    console.log("All checked messages were skipped as sensitive (OTP/password).");
    return;
  }

  const response = UrlFetchApp.fetch(dashboardUrl + "/api/mails/sync", {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Bearer " + syncToken,
    },
    payload: JSON.stringify({ emails: payloadEmails }),
    followRedirects: false,
    muteHttpExceptions: true,
  });

  const code = response.getResponseCode();
  const bodyText = response.getContentText() || "";
  if (code < 200 || code >= 300) {
    console.error(
      "Sync failed with HTTP " +
        code +
        ". Messages were NOT labeled and will retry automatically."
    );
    return;
  }

  let result;
  try {
    result = JSON.parse(bodyText || "{}");
  } catch (err) {
    console.error(
      "Expected JSON from /api/mails/sync but received HTML/text. Confirm DASHBOARD_URL and deploy status."
    );
    return;
  }

  const acknowledged = result.acknowledged_ids || [];
  for (let j = 0; j < acknowledged.length; j++) {
    const thread = messageById[acknowledged[j]];
    if (thread) {
      thread.addLabel(label);
    }
  }

  console.log(
    "Synced batch: sorted=" +
      (result.sorted || 0) +
      ", hidden=" +
      (result.hidden || 0) +
      ", waiting=" +
      (result.waiting || 0) +
      ", deferred_retry=" +
      (result.deferred || 0) +
      ", skipped_sensitive=" +
      (result.skipped_sensitive || 0) +
      ", cleanup_hidden=" +
      (result.cleanup_hidden || 0) +
      ", cleanup_deleted=" +
      (result.cleanup_deleted || 0)
  );
}
