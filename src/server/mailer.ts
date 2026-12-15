import "server-only";

/**
 * Sends the password reset link. No email service is connected yet, so nothing is sent.
 * In development the link is printed to the server console so the flow can be tried.
 * In production nothing is printed and the request is only logged as unsent. Connect a provider here
 * (set APP_URL too) and return after it has accepted the message.
 */
export const sendPasswordResetEmail = async (to: string, link: string): Promise<void> => {
  if (process.env.NODE_ENV !== "production") {
    console.info(`[dev only] Password reset link for ${to}: ${link}`);
    return;
  }
  console.warn("A password reset was requested but no email provider is configured, so no email was sent.");
};

/** The public address of the site, used to build links in emails. Never taken from the request. */
export const appUrl = (): string => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
