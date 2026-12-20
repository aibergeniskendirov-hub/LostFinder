import nodemailer from "nodemailer";
import { GMAIL_USER, GMAIL_APP_PASSWORD, CLIENT_ORIGIN } from "../config/index.js";

let transporter = null;

function getTransporter() {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
    });
  }
  return transporter;
}

const TYPE_LABEL = { lost: "потеряно", found: "найдено" };

/**
 * Письмо владельцу объявления о том, что нашлось вероятное совпадение.
 * Если GMAIL_USER/GMAIL_APP_PASSWORD не настроены (например, в тестах/CI),
 * ничего не отправляет и просто пишет предупреждение в консоль -- отсутствие
 * учётных данных не должно ломать создание объявлений.
 *
 * @returns {Promise<boolean>} true, если письмо было отправлено
 */
export async function sendMatchNotification({ to, ownListing, matchedListing, score }) {
  const client = getTransporter();
  if (!client) {
    console.warn(
      `[notifications] GMAIL_USER/GMAIL_APP_PASSWORD не настроены -- письмо для ${to} не отправлено (объявление #${ownListing.id}).`
    );
    return false;
  }

  const listingUrl = `${CLIENT_ORIGIN}/listings/${matchedListing.id}`;
  const matchPercent = Math.round(score * 100);

  const text =
    `Здравствуйте!\n\n` +
    `По вашему объявлению «${ownListing.title}» (${TYPE_LABEL[ownListing.type]}) ` +
    `LostFinder нашёл вероятное совпадение:\n\n` +
    `«${matchedListing.title}» (${TYPE_LABEL[matchedListing.type]}), ` +
    `совпадение по оценке ИИ: ${matchPercent}%\n` +
    `Посмотреть объявление: ${listingUrl}\n\n` +
    `Это автоматическая рекомендация, она не подтверждает, что вещь действительно ваша -- ` +
    `свяжитесь с автором объявления и проверьте детали лично перед передачей вещи.\n\n` +
    `-- LostFinder`;

  await client.sendMail({
    from: `LostFinder <${GMAIL_USER}>`,
    to,
    subject: `LostFinder: похоже, нашлось совпадение для «${ownListing.title}»`,
    text,
  });
  return true;
}
