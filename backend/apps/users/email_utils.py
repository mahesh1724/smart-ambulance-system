from django.conf import settings
from django.core.mail import send_mail
import threading
import logging

logger = logging.getLogger(__name__)


def send_staff_credentials_email(user, raw_password):
    """
    Sends login credentials only to the created staff user's own email.
    Works for single create and bulk create.

    Email is sent in background thread, so user creation response is faster.
    """

    if not user or not user.email or not raw_password:
        return False

    subject = "Smart Ambulance System Login Credentials"

    full_name = (
        getattr(user, "full_name", "")
        or getattr(user, "employee_code", "")
        or "Staff"
    )
    employee_code = getattr(user, "employee_code", "") or "-"
    role = getattr(user, "role", "") or "staff"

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

After login please don't change your password.

Please keep these credentials safe.

Regards,
Smart Ambulance System
"""

    def send_email_task():
        try:
            send_mail(
                subject,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=False,
            )
        except Exception as e:
            logger.error(f"Failed to send credentials email to {user.email}: {e}")

    thread = threading.Thread(target=send_email_task)
    thread.daemon = True
    thread.start()

    return True