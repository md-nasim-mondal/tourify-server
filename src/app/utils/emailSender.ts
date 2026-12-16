import axios from "axios";
import envVars from "../../config/env";

const emailSender = async (
  email: string,
  html: string,
  subject = "Tourify - Account Security & Verification"
) => {
  if (envVars.NODE_ENV === "test" || !envVars.brevo.API_KEY) {
    return true;
  }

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

  return true;
};

export default emailSender;
