from django.conf import settings
from django.core.mail import send_mail


def send_staff_credentials_email(user, raw_password):
    """
    Sends login credentials only to the created staff user's own email.
    Works for single create and bulk create.
    """

    if not user or not user.email or not raw_password:
        return False

    subject = "Smart Ambulance System Login Credentials"

    full_name = getattr(user, "full_name", "") or getattr(user, "username", "")
    username = getattr(user, "username", "")
    employee_code = getattr(user, "employee_code", "") or "-"
    role = getattr(user, "role", "") or "staff"

    message = f"""
Hello {full_name},

Your Smart Ambulance System account has been created successfully.

Login Details:

Employee ID: {employee_code}
Username: {username}
Password: {raw_password}
Role: {role}

Login URL:
{settings.FRONTEND_LOGIN_URL}

You can login using either your Employee ID or Username.

After login please don't change your password.

Please keep these credentials safe.



Regards,
Smart Ambulance System
"""

    send_mail(
        subject,
        message,
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
        fail_silently=False,
    )

    return True