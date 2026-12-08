import nodemailer from "nodemailer";
import { env, isProduction } from "../config/env.js";

/** Envía un correo por SMTP. Sin `SMTP_URL`: en desarrollo imprime el contenido; en producción solo avisa. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  if (!env.SMTP_URL) {
    console.warn(isProduction ? `[mail] SMTP_URL sin definir: no se envió "${subject}"` : `[mail] (sin SMTP) para ${to}: ${subject}\n${text}`);
    return;
  }
  await nodemailer.createTransport(env.SMTP_URL).sendMail({ from: env.MAIL_FROM, to, subject, text });
}
