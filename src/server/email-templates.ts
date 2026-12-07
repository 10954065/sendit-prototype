import "server-only";
import { APP_NAME } from "@/lib/constants";
import type { EmailMessage } from "./email";
import { appUrl } from "./env";

/**
 * The emails Lowkie sends. Each returns the content; email.ts wraps it in the shared
 * branded layout. Keep copy short: most people read these on a phone, half-asleep.
 * There is no inbox behind these emails, so never ask people to reply.
 */
type Template = Omit<EmailMessage, "to">;

/** Sign-up: confirm the email address. */
export function verifyEmailTemplate(url: string): Template {
  return {
    subject: `Confirm your email for ${APP_NAME}`,
    kicker: "Almost in",
    preheader: "One tap and your account is ready.",
    heading: "Confirm your email 👀",
    body: "One tap and you're in. Confirming your email keeps your account safe and lets you reset your password if you ever forget it.",
    actionLabel: "Confirm my email",
    actionUrl: url,
    note: "This link works for 24 hours. Didn't sign up for Lowkie? Ignore this email and nothing will happen.",
  };
}

/** After the email is confirmed. */
export function welcomeTemplate(): Template {
  return {
    subject: `You're in. Welcome to ${APP_NAME} 🤫`,
    kicker: "You're in",
    preheader: "Grab your link and post it to your story.",
    heading: "Welcome to Lowkie",
    body: [
      "Your email is confirmed. Here's how it works:",
      "1. Pick your username and grab your link.\n2. Post it to your Snapchat, Instagram or WhatsApp story.\n3. Friends send you anonymous messages. You answer the best ones out loud.",
      "Heads up: messages disappear 48 hours after they arrive unless you reply, so check in often.",
    ].join("\n\n"),
    actionLabel: "Open Lowkie",
    actionUrl: `${appUrl()}/home`,
    note: "Senders stay anonymous. Never share anything that could identify you or someone else.",
  };
}

/** Forgot password. */
export function resetPasswordTemplate(url: string): Template {
  return {
    subject: `Reset your ${APP_NAME} password`,
    kicker: "Password reset",
    preheader: "Choose a new password. The link expires in 1 hour.",
    heading: "Reset your password",
    body: "Someone (hopefully you) asked to reset the password for your Lowkie account. Tap the button to choose a new one.",
    actionLabel: "Choose a new password",
    actionUrl: url,
    note: "This link expires in 1 hour and works once. Didn't ask for this? Ignore this email. Your password stays the same.",
  };
}

/** After a password reset or a change from Settings. */
export function passwordChangedTemplate(): Template {
  return {
    subject: `Your ${APP_NAME} password was changed`,
    kicker: "Security notice",
    preheader: "If this wasn't you, reset your password now.",
    heading: "Your password was changed",
    body: "The password for your Lowkie account was just changed, and you were signed out on your other devices.\n\nIf this was you, you're all set. Nothing else to do.",
    actionLabel: "This wasn't me",
    actionUrl: `${appUrl()}/forgot-password`,
    note: "Didn't change it? Tap the button to reset your password right away. That signs out everyone else.",
  };
}
