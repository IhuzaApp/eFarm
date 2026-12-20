import "server-only";
import { after } from "next/server";
import { formatMoney } from "@/lib/utils";
import { asBackend } from "@/server/hasura";
import { appUrl, sendMail, type Mail } from "@/server/mailer";

/**
 * Every email eFarm sends about what happens on an account. Each function looks up who to write to,
 * never throws, and runs after the answer has gone back to the person, so a slow mail service cannot slow a page down.
 * Emails say what happened and point to the site. Secrets (such as the code a buyer gives the seller) are never put in an email.
 */

const defer = (job: () => Promise<unknown>): void => {
  const safe = () => job().catch((error) => console.error("An email could not be prepared", error instanceof Error ? error.message : error));
  try {
    after(safe);
  } catch {
    // Outside a request (a script, for instance) the job simply runs now.
    void safe();
  }
};

const first = (name: string | null | undefined): string => (name ?? "").trim().split(/\s+/)[0] || "there";
const when = (iso: string): string => new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Kigali" }).format(new Date(iso));
const link = (path: string): string => `${appUrl()}${path}`;

interface Person {
  email: string;
  full_name: string | null;
}

const userById = async (id: string): Promise<Person | undefined> => {
  const data = await asBackend<{ users_by_pk: Person | null }>(`query($id: uuid!) { users_by_pk(id: $id) { email full_name } }`, { id });
  return data.users_by_pk ?? undefined;
};

const mailPerson = (p: Person | undefined | null, build: (name: string) => Omit<Mail, "to">): Promise<boolean> =>
  p ? sendMail({ to: p.email, ...build(first(p.full_name)) }) : Promise.resolve(false);

/* ---------- Accounts ---------- */

export const sendPasswordResetEmail = (to: string, resetLink: string): Promise<boolean> =>
  sendMail({
    to,
    subject: "Reset your eFarm password",
    paragraphs: ["We got a request to reset the password of your eFarm account.", "The link works once and for 1 hour."],
    action: { label: "Choose a new password", href: resetLink },
    footnote: "If you did not ask for this, you can ignore this email. Your password stays the same.",
  });

export const sendVerificationCode = (to: string, name: string, code: string): Promise<boolean> =>
  sendMail({
    to,
    subject: `${code} is your eFarm confirmation code`,
    paragraphs: [`Hello ${first(name)},`, "Enter this code on eFarm to confirm your email address. It works for 15 minutes."],
    code,
    footnote: "eFarm staff never ask for this code. If you did not create an account, ignore this email.",
  });

export const notifyWelcome = (userId: string, role: "buyer" | "seller" | "vet"): void =>
  defer(async () =>
    mailPerson(await userById(userId), (name) => ({
      subject: "Welcome to eFarm",
      paragraphs:
        role === "vet"
          ? [`Hello ${name},`, "Your email is confirmed. Our team is now checking your ID, selfie and veterinary certificate. We email you as soon as you are approved, and then you can sign in."]
          : role === "seller"
            ? [`Hello ${name},`, "Your email is confirmed and your account is ready. Our team is checking your ID and selfie. Your listings go live once you are verified."]
            : [`Hello ${name},`, "Your email is confirmed and your account is ready. Browse animals, keep their records and book a vet."],
      action: role === "vet" ? undefined : { label: "Open eFarm", href: link("/dashboard") },
    })),
  );

export const notifyAccountDecision = (userId: string, kind: "vet" | "seller", approved: boolean): void =>
  defer(async () =>
    mailPerson(await userById(userId), (name) => ({
      subject: approved ? (kind === "vet" ? "You are approved on eFarm" : "Your seller account is verified") : kind === "vet" ? "About your eFarm veterinarian application" : "About your eFarm seller verification",
      paragraphs: approved
        ? [`Hello ${name},`, kind === "vet" ? "Good news: we checked your documents and approved you. You can sign in, list your services and receive bookings." : "Good news: we checked your documents and verified you. Your listings can now go live."]
        : [`Hello ${name},`, "We could not approve you from the documents we received. You can contact support, and send clearer photos if that was the problem."],
      action: approved ? { label: "Sign in", href: link("/login") } : undefined,
    })),
  );

/* ---------- Orders ---------- */

interface OrderMailRow {
  order_number: string;
  quantity: number;
  total_amount: string | number;
  reserved_at: string | null;
  listing: { title: string } | null;
  buyer: Person | null;
  seller: { name: string; user: Person | null } | null;
}

const orderFor = async (where: Record<string, unknown>): Promise<OrderMailRow | undefined> => {
  const data = await asBackend<{ orders: OrderMailRow[] }>(
    `query($w: orders_bool_exp!) { orders(where: $w, limit: 1) { order_number quantity total_amount reserved_at listing { title } buyer { email full_name } seller { name user { email full_name } } } }`,
    { w: where },
  );
  return data.orders[0];
};

const orderLine = (o: OrderMailRow): string => `${o.listing?.title ?? "Animal"}${o.quantity > 1 ? ` (${o.quantity})` : ""}, order ${o.order_number}, ${formatMoney(Number(o.total_amount))}`;

export const notifyOrderRequested = (orderNumber: string): void =>
  defer(async () => {
    const o = await orderFor({ order_number: { _eq: orderNumber } });
    if (!o) return;
    await mailPerson(o.buyer, (name) => ({
      subject: `We received your request ${o.order_number}`,
      paragraphs: [`Hello ${name},`, `Your request is with the seller: ${orderLine(o)}.`, "Nothing has been charged. When the seller reserves it for you, we email you and you can pay from My orders."],
      action: { label: "View my orders", href: link("/dashboard/orders") },
    }));
    await mailPerson(o.seller?.user, (name) => ({
      subject: `New request ${o.order_number}`,
      paragraphs: [`Hello ${name},`, `A buyer asked for: ${orderLine(o)}.`, "Reserve it for them or decline from your orders."],
      action: { label: "Review the request", href: link("/seller/farm/orders") },
    }));
  });

export const notifyOrderDecision = (orderNumber: string, decision: "reserve" | "decline", payHours: number): void =>
  defer(async () => {
    const o = await orderFor({ order_number: { _eq: orderNumber } });
    if (!o) return;
    await mailPerson(o.buyer, (name) =>
      decision === "reserve"
        ? {
            subject: `Reserved for you: ${o.order_number}, pay now`,
            paragraphs: [`Hello ${name},`, `${o.seller?.name ?? "The seller"} reserved it for you: ${orderLine(o)}.`, `Pay within ${payHours} hours, or the reservation is released and the animal goes back on sale.`],
            action: { label: "Pay now", href: link("/dashboard/orders") },
          }
        : {
            subject: `Your request ${o.order_number} was declined`,
            paragraphs: [`Hello ${name},`, `The seller could not take this request: ${orderLine(o)}. Nothing was charged.`],
            action: { label: "Browse other animals", href: link("/marketplace") },
          },
    );
  });

export const notifyOrdersExpired = (orderIds: string[]): void =>
  defer(async () => {
    for (const id of orderIds) {
      const o = await orderFor({ id: { _eq: id } });
      if (!o) continue;
      await mailPerson(o.buyer, (name) => ({
        subject: `Reservation ${o.order_number} expired`,
        paragraphs: [`Hello ${name},`, `It was not paid in time, so the reservation was released: ${orderLine(o)}. Nothing was charged.`],
        action: { label: "Request it again", href: link("/marketplace") },
      }));
      await mailPerson(o.seller?.user, (name) => ({
        subject: `Reservation ${o.order_number} expired`,
        paragraphs: [`Hello ${name},`, `The buyer did not pay in time, so it is available again: ${orderLine(o)}.`],
      }));
    }
  });

export const notifyOrderCancelled = (orderNumber: string): void =>
  defer(async () => {
    const o = await orderFor({ order_number: { _eq: orderNumber } });
    if (!o) return;
    await mailPerson(o.buyer, (name) => ({ subject: `Order ${o.order_number} cancelled`, paragraphs: [`Hello ${name},`, `You cancelled ${orderLine(o)}. If you had paid, the refund is on its way, minus any cancellation fee shown when you paid.`] }));
    await mailPerson(o.seller?.user, (name) => ({ subject: `Order ${o.order_number} cancelled`, paragraphs: [`Hello ${name},`, `The buyer cancelled ${orderLine(o)}. It is available again.`] }));
  });

/* ---------- Payments ---------- */

export const notifyPaymentReceived = (target: { orderId?: string | null; bookingId?: string | null }, amount: number): void =>
  defer(async () => {
    if (target.orderId) {
      const o = await orderFor({ id: { _eq: target.orderId } });
      if (!o) return;
      await mailPerson(o.buyer, (name) => ({
        subject: `Payment received for ${o.order_number}`,
        paragraphs: [`Hello ${name},`, `We received ${formatMoney(amount)} for ${orderLine(o)}.`, "Your money is held safely. Find your confirmation code in My orders and give it to the seller only when you have received your animal."],
        action: { label: "View my orders", href: link("/dashboard/orders") },
      }));
      await mailPerson(o.seller?.user, (name) => ({
        subject: `Paid: ${o.order_number}`,
        paragraphs: [`Hello ${name},`, `The buyer paid for ${orderLine(o)}. The money is held by eFarm.`, "Hand over the animal. When the buyer gives you their confirmation code, enter it and the money goes to your wallet, minus our fee."],
        action: { label: "Open orders", href: link("/seller/farm/orders") },
      }));
    } else if (target.bookingId) {
      const b = await bookingFor({ id: { _eq: target.bookingId } });
      if (!b) return;
      await mailPerson(b.customer, (name) => ({
        subject: `Booking ${b.booking_number} sent to the vet`,
        paragraphs: [`Hello ${name},`, `We received ${formatMoney(amount)} for ${b.service_name} with ${b.vet?.full_name ?? "the vet"} on ${when(b.scheduled_start)}.`, "The vet confirms the visit. Your fee is held until the visit is done."],
        action: { label: "View my bookings", href: link("/vets/bookings") },
      }));
      await mailPerson(b.vet, (name) => ({
        subject: `New booking ${b.booking_number}`,
        paragraphs: [`Hello ${name},`, `A customer booked ${b.service_name} for ${when(b.scheduled_start)}, and paid.`, "Confirm or decline it from your bookings."],
        action: { label: "Open bookings", href: link("/vet") },
      }));
    }
  });

/* ---------- Vet bookings ---------- */

interface BookingMailRow {
  booking_number: string;
  service_name: string;
  scheduled_start: string;
  customer: Person | null;
  vet: Person | null;
}

const bookingFor = async (where: Record<string, unknown>): Promise<BookingMailRow | undefined> => {
  const data = await asBackend<{ vet_bookings: BookingMailRow[] }>(
    `query($w: vet_bookings_bool_exp!) { vet_bookings(where: $w, limit: 1) { booking_number service_name scheduled_start customer { email full_name } vet { email full_name } } }`,
    { w: where },
  );
  return data.vet_bookings[0];
};

export const notifyBookingDecision = (number: string, decision: "confirm" | "decline"): void =>
  defer(async () => {
    const b = await bookingFor({ booking_number: { _eq: number } });
    if (!b) return;
    await mailPerson(b.customer, (name) =>
      decision === "confirm"
        ? { subject: `Visit confirmed: ${b.booking_number}`, paragraphs: [`Hello ${name},`, `${b.vet?.full_name ?? "The vet"} confirmed ${b.service_name} for ${when(b.scheduled_start)}.`, "After the visit, give the vet your confirmation code from My vet bookings."], action: { label: "View my bookings", href: link("/vets/bookings") } }
        : { subject: `Visit declined: ${b.booking_number}`, paragraphs: [`Hello ${name},`, `${b.vet?.full_name ?? "The vet"} could not take ${b.service_name} on ${when(b.scheduled_start)}. Your payment is being returned in full.`], action: { label: "Find another vet", href: link("/vets") } },
    );
  });

export const notifyBookingCancelled = (number: string): void =>
  defer(async () => {
    const b = await bookingFor({ booking_number: { _eq: number } });
    if (!b) return;
    await mailPerson(b.customer, (name) => ({ subject: `Booking ${b.booking_number} cancelled`, paragraphs: [`Hello ${name},`, `You cancelled ${b.service_name} on ${when(b.scheduled_start)}. If you had paid, the refund is on its way, minus any cancellation fee shown when you paid.`] }));
    await mailPerson(b.vet, (name) => ({ subject: `Booking ${b.booking_number} cancelled`, paragraphs: [`Hello ${name},`, `The customer cancelled ${b.service_name} on ${when(b.scheduled_start)}.`] }));
  });

/* ---------- Animals ---------- */

export const notifyAnimalReview = (publicId: string, status: "verified" | "rejected"): void =>
  defer(async () => {
    const data = await asBackend<{ animals: { name: string | null; public_id: string; owner_user: Person | null; owner_seller: { user: Person | null } | null }[] }>(
      `query($p: String!) { animals(where: { public_id: { _eq: $p } }, limit: 1) { name public_id owner_user { email full_name } owner_seller { user { email full_name } } } }`,
      { p: publicId },
    );
    const a = data.animals[0];
    if (!a) return;
    await mailPerson(a.owner_user ?? a.owner_seller?.user, (name) =>
      status === "verified"
        ? { subject: `Approved for sale: ${a.name ?? a.public_id}`, paragraphs: [`Hello ${name},`, `${a.name ?? a.public_id} (${a.public_id}) passed our check and is now on the marketplace.`], action: { label: "View my animals", href: link("/seller/animals") } }
        : { subject: `Not approved: ${a.name ?? a.public_id}`, paragraphs: [`Hello ${name},`, `We could not approve ${a.name ?? a.public_id} (${a.public_id}) for sale. Check the details and the documents, then offer it for sale again.`], action: { label: "View my animals", href: link("/seller/animals") } },
    );
  });

/* ---------- Money out ---------- */

export const notifyPayoutDetailsChanged = (userId: string): void =>
  defer(async () =>
    mailPerson(await userById(userId), (name) => ({
      subject: "Your eFarm payout details were changed",
      paragraphs: [`Hello ${name},`, "The place where eFarm sends your money was just changed in your account.", "If this was you, nothing more to do. If it was not, reset your password now and contact support."],
      action: { label: "Reset my password", href: link("/forgot-password") },
    })),
  );

export const notifyPayout = (payoutId: string, event: "requested" | "paid" | "failed" | "rejected"): void =>
  defer(async () => {
    const data = await asBackend<{ payouts_by_pk: { amount: string | number; fee: string | number; method: string; seller: { user: Person | null } | null; vet: Person | null } | null }>(
      `query($id: uuid!) { payouts_by_pk(id: $id) { amount fee method seller { user { email full_name } } vet { email full_name } } }`,
      { id: payoutId },
    );
    const p = data.payouts_by_pk;
    if (!p) return;
    const amount = formatMoney(Number(p.amount));
    const how = p.method === "bank" ? "to your bank account" : "to your mobile money number";
    const copy = {
      requested: { subject: `Payout of ${amount} requested`, line: `We received your request to be paid ${amount} ${how}. Our team reviews payouts, and we email you when it is sent.` },
      paid: { subject: `Payout of ${amount} sent`, line: `${amount} was sent ${how}${Number(p.fee) > 0 ? `, minus the payout fee of ${formatMoney(Number(p.fee))}` : ""}. Bank transfers can take a day or two to show.` },
      failed: { subject: `Payout of ${amount} did not go through`, line: `The ${amount} payout could not be sent. Your money is still in your wallet. Check your payout details in Settings, then try again.` },
      rejected: { subject: `Payout of ${amount} was not approved`, line: `Our team did not approve this payout, and the money is still in your wallet. Contact support if you need to know why.` },
    }[event];
    await mailPerson(p.seller?.user ?? p.vet, (name) => ({ subject: copy.subject, paragraphs: [`Hello ${name},`, copy.line], action: { label: "Open my wallet", href: link(p.seller ? "/seller/wallet" : "/vet/wallet") } }));
  });
