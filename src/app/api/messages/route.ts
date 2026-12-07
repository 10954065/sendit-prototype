import { after } from "next/server";
import { clientIp, ok, parseJson, route } from "@/server/api";
import { getViewer } from "@/server/auth/viewer";
import { sendMessage } from "@/server/services/messages";
import { moderateDeliveredMessage } from "@/server/services/moderation-pipeline";
import { sendMessageSchema } from "@/lib/validation";
import { DEVICE_COOKIE, validDeviceId } from "@/lib/device";

/** Public endpoint: guests and signed-in users send anonymous messages here. */
export const POST = route(async (req) => {
  const input = await parseJson(req, sendMessageSchema);
  const viewer = await getViewer();
  const result = await sendMessage({
    username: input.username,
    body: input.body,
    clientNonce: input.clientNonce,
    composeToken: input.composeToken,
    honeypot: input.website,
    consent: input.consent,
    revealConsentConfirmed: input.revealConsentConfirmed,
    ref: input.ref,
    promptCode: input.prompt,
    ip: clientIp(req),
    deviceId: validDeviceId(req.cookies.get(DEVICE_COOKIE)?.value),
    senderUserId: viewer?.profile ? viewer.user.id : null,
    senderSuspended: viewer?.profile?.status === "suspended",
  });
  const deliveredId = result.messageId;
  if (!result.duplicate && deliveredId) after(() => moderateDeliveredMessage(deliveredId, input.body));
  // Deliberately returns nothing about the recipient or sender.
  return ok({ delivered: true }, { status: result.duplicate ? 200 : 201 });
});
