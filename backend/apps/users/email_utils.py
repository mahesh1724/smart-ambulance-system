from django.conf import settings
from django.core.mail import send_mail
import threading


def send_staff_credentials_email(user, raw_password):
    """
    Sends staff credentials in background.
    User creation will not fail even if email is slow or fails.
    """

    if not user or not user.email or not raw_password:
        print("EMAIL SKIPPED: missing user/email/password")
        return False

    subject = "Smart Ambulance System Login Credentials"

    full_name = (
        getattr(user, "full_name", "")
        or getattr(user, "employee_code", "")
        or "Staff"
    )

    employee_code = getattr(user, "employee_code", "") or "-"
    role = getattr(user, "role", "") or "staff"
    recipient_email = user.email

    message = f"""
Hello {full_name},

Your Smart Ambulance System account has been created successfully.

Login Details:

Employee ID: {employee_code}
Password: {raw_password}
Role: {role}

Login URL:
{settings.FRONTEND_LOGIN_URL}

You can login using your Employee ID and password.

Please keep these credentials safe.

Regards,
Smart Ambulance System
"""

    def send_email_task():
        try:
            print("EMAIL BACKGROUND STARTED")
            print("TO:", recipient_email)
            print("FROM:", settings.DEFAULT_FROM_EMAIL)

            result = send_mail(
                subject,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [recipient_email],
                fail_silently=False,
            )

            print("EMAIL SEND RESULT:", result)

        except Exception as e:
            print("EMAIL FAILED BUT USER CREATION CONTINUED:", str(e))

    thread = threading.Thread(target=send_email_task)
    thread.daemon = True
    thread.start()

    return True