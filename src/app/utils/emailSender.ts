import axios from "axios";
import envVars from "../../config/env";

let devWarningLogged = false;

const emailSender = async (
  email: string,
  html: string,
  subject = "Tourify - Account Security & Verification"
) => {
  if (envVars.NODE_ENV === "test" || !envVars.brevo.API_KEY) {
    return true;
  }

  try {
    await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: {
          name: "Tourify Support",
          email: envVars.brevo.FROM,
        },
        to: [{ email }],
        subject,
        htmlContent: html,
      },
      {
        headers: {
          "api-key": envVars.brevo.API_KEY,
          "content-type": "application/json",
          accept: "application/json",
        },
        timeout: 10000,
      }
    );
  } catch (err) {
    if (envVars.NODE_ENV === "development") {
      if (!devWarningLogged) {
        devWarningLogged = true;
        process.stderr.write(
          `[DEV emailSender] Brevo delivery skipped: ${
            err instanceof Error ? err.message : "unknown error"
          }\n`
        );
      }
      return true;
    }
    throw err;
  }

  return true;
};

export default emailSender;
